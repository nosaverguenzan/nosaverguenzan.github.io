from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from engine.build_site import construir_sitio
from engine.generator import _llamar_llm
from engine.normalizer import calcular_sha256, normalizar_tipografia
from engine.schemas import FichaDoctrinal, MetadatosBOE, SeccionesGoldStandard

META = MetadatosBOE(
    fecha="2026-05-20",
    boe_id="BOE-A-1978-31229",
    rango="Constitucion Espanola",
    titulo_norma="Constitucion Espanola (BOE-A-2026-10881)",
    url_oficial="https://" + "www.boe.es/buscar/act.php?id=BOE-A-1978-31229",
    estado_vigencia="En vigor",
    sha256_xml=calcular_sha256("BOE-A-1978-31229"),
)


def _buscar_clave(data: dict, prefijo: str) -> str:
    fuentes = [data] + ([data["secciones"]] if isinstance(data.get("secciones"), dict) else [])
    for d in fuentes:
        for k, v in d.items():
            if k.lower().startswith(prefijo):
                return normalizar_tipografia(v)
    return "Sin datos en esta seccion."


def _generar_uno(n: int):
    dest = Path("constitucion/data/constitucion") / f"art_{str(n).zfill(3)}.json"
    if dest.exists():
        print(f"Art. {n} ya existe, saltando.", flush=True)
        return
    print(f"Generando Art. {n}...", flush=True)
    prompt = (
        f"Audita el articulo {n} de la Constitucion Espanola de 1978 bajo el Gold Standard. "
        "Devuelve JSON plano con las claves exactas: titulo_encabezado, subtitulo_pregunta, "
        "cita_literal_bloque, i_texto_literal_y_eficacia, ii_contradicciones_organicas, "
        "iii_jurispridencia_control, iv_indicadores_empiricos, v_marco_teorico_critico, "
        "vi_reclamaciones_minimos."
    )
    data = _llamar_llm(prompt)
    sec = SeccionesGoldStandard(
        i_texto_literal_y_eficacia=_buscar_clave(data, "i_"),
        ii_contradicciones_organicas=_buscar_clave(data, "ii_"),
        iii_jurispridencia_control=_buscar_clave(data, "iii_"),
        iv_indicadores_empiricos=_buscar_clave(data, "iv_"),
        v_marco_teorico_critico=_buscar_clave(data, "v_"),
        vi_reclamaciones_minimos=_buscar_clave(data, "vi_"),
    )
    ficha = FichaDoctrinal(
        id=f"art_{str(n).zfill(3)}",
        tipo_fuente="constitucion",
        numero_articulo=str(n),
        titulo_encabezado=normalizar_tipografia(data.get("titulo_encabezado", f"Articulo {n} CE")),
        subtitulo_pregunta=normalizar_tipografia(data.get("subtitulo_pregunta", f"Analisis critico del articulo {n} CE")),
        cita_literal_bloque=normalizar_tipografia(data.get("cita_literal_bloque", f"Articulo {n} de la Constitucion Espanola de 1978.")),
        ultima_interpretacion=META,
        historial_boe=[META],
        secciones=sec,
    )
    dest.write_text(ficha.to_json(), encoding="utf-8")
    print(f"Art. {n} guardado OK.", flush=True)


def generar_lote(desde: int = 1, hasta: int = 10):
    with ThreadPoolExecutor(max_workers=5) as ex:
        list(ex.map(_generar_uno, range(desde, hasta + 1)))
    construir_sitio()
