"""La sección /escuchar/: lo publicado es lo que sale de la biblioteca, y no lleva textos de editores modernos."""
import html, importlib.util, pathlib, re

RAIZ = pathlib.Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location("escuchar_libros", RAIZ / "tools" / "escuchar_libros.py")
M = importlib.util.module_from_spec(spec); spec.loader.exec_module(M)


def test_las_paginas_son_las_que_salen_de_la_biblioteca():
    for ruta, texto in M.todo().items():
        assert (RAIZ / ruta).read_text(encoding="utf-8") == texto, ruta


def test_no_falta_ni_sobra_ninguna_pagina():
    hay = {str(p.relative_to(RAIZ)) for p in (RAIZ / "escuchar").rglob("index.html")}
    assert hay == set(M.todo())


def test_no_entran_editores_modernos_ni_traducciones_sin_traductor():
    ids = {x["id"] for x, _ in M.obras()}
    assert not ids & set(M.FUERA) and len(ids) == 61
    for p in (RAIZ / "escuchar").rglob("index.html"):
        t = html.unescape(re.sub(r"<[^>]+>", " ", p.read_text(encoding="utf-8")))
        for palabra in ("Chantal López", "David Poole", "T. H. Bell", "edición cibernética", "edición virtual", "Nota de los editores"):
            assert palabra not in t, (p, palabra)
