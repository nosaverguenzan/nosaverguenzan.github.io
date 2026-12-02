"""Lector booleano de los cerebros (sinstitucion/consultar.py)."""
import pytest

import consultar as C


@pytest.mark.parametrize("consulta,texto,esperado", [
    ("vivienda AND renta*", "La vivienda y las rentas del suelo", True),
    ("vivienda AND renta*", "La vivienda pública", False),
    ("vivienda OR housing", "Housing is a right", True),
    ("propiedad NOT herencia", "La propiedad es un robo", True),
    ("propiedad NOT herencia", "La propiedad y la herencia", False),
    ("propiedad -herencia", "La propiedad y la herencia", False),
    ('"apoyo mutuo"', "El apoyo mutuo entre vecinas", True),
    ('"apoyo mutuo"', "El apoyo de un vecino mutuo", False),
    ("(cárcel OR prisión) AND castigo*", "La cárcel no es castigo justo", True),
    ("NEAR(propiedad robo, 3)", "la propiedad es un robo", True),
    ("NEAR(propiedad robo, 3)", "la propiedad, según dicen muchos autores antiguos, es un robo", False),
])
def test_booleanos(consulta, texto, esperado):
    assert C.coincide(consulta, texto) is esperado


def test_conceptos_y_consultas_desde_el_contexto():
    texto = "Todos los españoles tienen derecho a disfrutar de una vivienda digna. Los poderes públicos impedirán la especulación del suelo."
    cs = C.conceptos_del_contexto(texto)
    assert cs and cs[0] == "vivienda"
    qs, cs2 = C.consultas_desde_contexto(texto)
    assert qs and cs2 == cs[:4]
    assert all(C._parsear(q) for q in qs)  # todas se pueden evaluar


def test_universalidad_degrada_localismo_arenga_y_cifras():
    universal, _ = C.universalidad("All men are by nature free; no authority can bind the conscience of another.")
    arenga, m1 = C.universalidad("Comrades! Down with the bosses! Long live the revolution!")
    local, m2 = C.universalidad("In Chicago 40 per cent of the 12,000 workers earned 3 dollars.")
    discurso, m3 = C.universalidad("My conception of the strike", obra="Speeches at the Founding Convention of the Industrial Workers of the World")
    assert universal >= 1.0
    assert arenga < C.UMBRAL_UNIVERSAL and any(m.startswith("arenga") for m in m1)
    assert local < C.UMBRAL_UNIVERSAL and any(m.startswith("localismo") for m in m2)
    assert discurso < 1.0 and "discurso" in m3
    # Lo español no cuenta como localismo
    es, m4 = C.universalidad("En España y en Madrid el alquiler es renta del propietario sobre el trabajo de todos.")
    assert not any(m.startswith("localismo") for m in m4)


def test_buscar_aplica_filtro_y_limites(cerebro_prueba):
    citas, total = C.buscar("rent* OR landlord* OR dwelling*", cerebro_prueba, n=6)
    autores = [c["autor"] for c in citas]
    assert "Pierre-Joseph Proudhon" in autores
    assert "Lizzie M. Swank Holmes" not in autores  # Chicago, dólares, cifras
    assert "Agitador" not in autores               # arenga
    sin, _ = C.buscar("rent* OR landlord* OR dwelling*", cerebro_prueba, n=6, universal=False)
    assert {"Lizzie M. Swank Holmes", "Agitador"} & {c["autor"] for c in sin}
    for c in citas:
        assert len(c["sha256"]) == 64 and c["obra"] and c["folio"]


def test_citas_para_precepto_y_registro(cerebro_prueba, tmp_path, monkeypatch):
    monkeypatch.setattr(C, "CITAS_CSV", str(tmp_path / "citas.csv"))
    texto = "Todos los españoles tienen derecho a disfrutar de una vivienda digna y adecuada."
    citas, consulta, conceptos = C.citas_para_precepto("ART_47", texto=texto, reclamaciones="alquiler y propiedad", cerebro=cerebro_prueba)
    assert "vivienda" in conceptos and citas
    C.anotar("ART_47", citas[:1])
    # en otro precepto no se repite la cita ya usada
    otras, _, _ = C.citas_para_precepto("ART_33", texto=texto, reclamaciones="alquiler y propiedad", cerebro=cerebro_prueba)
    assert citas[0]["sha256"] not in {c["sha256"] for c in otras}
    bloque = C.formatear_para_prompt(citas, consulta)
    assert "realidad española" in bloque and citas[0]["autor"] in bloque


def test_hemeroteca_solo_actualidad_contrastada(hemeroteca_prueba):
    medios = [a[0]["medio"] for a in hemeroteca_prueba.articulos()]
    assert "Freedom News" not in medios  # solo prensa en castellano
    nots, total = C.buscar_noticias("alquiler* OR desahuci* OR vivienda*", hemeroteca_prueba)
    assert len(nots) == 1  # un solo hecho, contado por dos medios
    assert {nots[0]["medio"]} | {c["medio"] for c in nots[0]["contrastada_con"]} == {"El Salto", "Todo por Hacer"}
    assert nots[0]["enlace"] and nots[0]["fecha"] and len(nots[0]["sha256"]) == 64
    todas, _ = C.buscar_noticias("alquiler* OR desahuci* OR vivienda*", hemeroteca_prueba, solo_contrastadas=False)
    medios_todas = {n["medio"] for n in todas}
    assert "Briega" in medios_todas                                  # un solo medio: solo si se pide
    assert not {"Rebelión", "Kaosenlared"} & medios_todas            # otro país / arenga: nunca
    assert "dos medios" in C.formatear_noticias_para_prompt(nots)


def test_legislacion_sin_cartucho(monkeypatch):
    monkeypatch.delenv("CEREBRO_LEGAL", raising=False)
    assert C.legislacion_para_precepto(["vivienda"]) == ([], "")
