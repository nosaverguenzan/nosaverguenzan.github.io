"""La biblioteca de La Imprenta: sin textos de editores modernos, con cada huella en su sitio y con las lindes de cada obra bien puestas."""
import gzip, hashlib, json, pathlib, sqlite3

import pytest

DB = pathlib.Path(__file__).resolve().parents[2] / "assets" / "db"
BLOQUES = sorted((DB / "bloques_adb").glob("*.gz"))


def test_el_bloque_1_suelto_es_el_mismo_que_el_comprimido():
    assert (DB / "bloque_001.sqlite").read_bytes() == gzip.decompress(BLOQUES[0].read_bytes())


@pytest.fixture(scope="module")
def bases(tmp_path_factory):
    d, B = tmp_path_factory.mktemp("bloques"), []
    for g in BLOQUES:
        p = d / g.stem; p.write_bytes(gzip.decompress(g.read_bytes())); B.append((p, sqlite3.connect(p)))
    yield B
    for _, c in B: c.close()


def test_no_queda_rastro_de_los_textos_retirados(bases):
    """Se mira el archivo entero, no solo lo que contesta la base: lo borrado puede seguir escrito en páginas libres."""
    for p, _ in bases:
        b = p.read_bytes()
        for t in ("Nota de Chantal López", "cuarta edición cibernética del libro", "que nos recuerda a la pareja formada por Durruti y Ascaso",
                  "Acabo de enterarme que nuestro valiente y viejo camarada", "Al ir capturando y diseñando la presente edición virtual",
                  "Frank Harris was an objectionable little man", "began to secretly plan a radical new direction", "by Robert P. Helms, Philadelphia",
                  "Creo que no puedo abrir mi ponencia más apropiadamente"):
            assert t.encode("utf-8") not in b, (p.name, t)


def test_cada_parrafo_coincide_con_su_huella(bases):
    for p, c in bases:
        for k, t, h in c.execute("select id, contenido, sha256_fragmento from corpus_doctrinal"):
            assert hashlib.sha256(t.encode("utf-8")).hexdigest() == h, (p.name, k)


def test_cada_obra_empieza_donde_dice_el_catalogo(bases):
    ini = {}
    for _, c in bases:
        for o, a in c.execute("select obra_id_real, min(id) from corpus_doctrinal group by obra_id_real"): ini[o] = min(a, ini.get(o, a))
    C = json.loads((DB / "catalogo_global.json").read_text(encoding="utf-8"))
    assert len(C) == 739 and {x["id"]: x["inicio"] for x in C} == ini
