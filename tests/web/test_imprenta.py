"""La Imprenta en el navegador: lectura, búsqueda, descargas, PDF, hemeroteca y cartuchos.

Todas las pruebas corren con lo externo bloqueado (como Brave en modo estricto) y en pantalla de móvil.
"""
import io, os, zipfile

import pytest

from .conftest import RAIZ, sync_api

LIBRO = (452, 33516)   # obra con varios capítulos
OTRO = (1, 1)


def esperar_parrafos(pg, minimo=3, timeout=30000):
    pg.wait_for_function(f"document.querySelectorAll('#ltxt .frag').length>={minimo}", timeout=timeout)
    return pg.locator("#ltxt .frag").count()


def abrir(pg, obra):
    pg.evaluate(f"abrirLector({obra[0]},{obra[1]},'t2')")
    return esperar_parrafos(pg)


def buscar(pg, q):
    pg.click("text=I. Consultor")
    pg.fill("#q", q)
    pg.click("#btn-buscar-main")
    pg.wait_for_function("document.querySelectorAll('#res .cita').length>0 || /sin resultados|no se encontr|0 citas/i.test(document.querySelector('#res').innerText)", timeout=40000)
    return pg.locator("#res .cita").count()


def activar_hemeroteca(pg):
    pg.click("text=VI. Ajustes")
    pg.select_option("#sel-cart", "rss_feed.sqlite (Hemeroteca RSS Local)")
    pg.wait_for_timeout(1500)


def test_indice_y_lectura(imprenta):
    imprenta.click("text=II. Índice")
    imprenta.wait_for_function("document.querySelectorAll('#cat > div').length>0", timeout=30000)
    imprenta.locator("#cat > div").first.locator("button:has-text('Leer')").click()
    antes = esperar_parrafos(imprenta)
    imprenta.mouse.wheel(0, 8000)
    imprenta.wait_for_timeout(2500)
    assert imprenta.locator("#ltxt .frag").count() >= antes
    assert imprenta.locator("#ltit").inner_text().strip()


def test_busqueda_y_leer_desde_cita(imprenta):
    assert buscar(imprenta, "apoyo mutuo") > 0
    imprenta.locator("#res .cita").first.locator("button:has-text('Leer obra entera')").click()
    esperar_parrafos(imprenta)


@pytest.mark.parametrize("antiguo", [False, True], ids=["moderno", "sin_DecompressionStream"])
def test_bloque_1_segun_navegador(contexto, base_url, antiguo):
    pg = contexto.new_page()
    pedidos, errores = [], []
    pg.on("request", lambda r: pedidos.append(r.url) if "/assets/db/" in r.url and "sqlite" in r.url else None)
    pg.on("pageerror", lambda e: errores.append(str(e)))
    if antiguo:
        pg.add_init_script("delete window.DecompressionStream;")
    pg.goto(base_url + "/imprenta/")
    pg.wait_for_function("typeof abrirLector==='function'")
    abrir(pg, OTRO)
    bloque1 = [u for u in pedidos if "bloque_001" in u]
    assert bloque1, pedidos
    assert all(u.split("?")[0].endswith(".sqlite" if antiguo else ".sqlite.gz") for u in bloque1)
    assert not errores


def _descargar(contexto, pg, fmt):
    pg.click(f"#vis button:has-text('{fmt}')")
    pg.wait_for_selector("#adb-dl-bar button.btn", timeout=60000)
    with contexto.expect_page() as pestaña:
        pg.click("#adb-dl-bar button.btn")
    pop = pestaña.value
    with pop.expect_download(timeout=30000) as d:
        pass
    # la pestaña de descarga confirma y no se sale de la pantalla del móvil, aunque el nombre sea largo
    pop.wait_for_function("document.getElementById('m').innerText.includes('Descarga lanzada')", timeout=10000)
    assert pop.evaluate("document.documentElement.scrollWidth<=window.innerWidth+1"), "la pestaña de descarga se sale por la derecha"
    return d.value.suggested_filename, open(d.value.path(), "rb").read()


def _epub_valido(data):
    z = zipfile.ZipFile(io.BytesIO(data))
    nombres = z.namelist()
    assert nombres[0] == "mimetype" and z.read("mimetype") == b"application/epub+zip"
    assert z.getinfo("mimetype").compress_type == zipfile.ZIP_STORED
    assert "META-INF/container.xml" in nombres and z.testzip() is None
    assert any(n.endswith("nav.xhtml") for n in nombres) and any(n.endswith(".ncx") for n in nombres)
    for n in nombres:
        if n.endswith(".xhtml"):
            x = z.read(n).decode("utf-8")
            assert 'xmlns="http://www.w3.org/1999/xhtml"' in x, n
            assert "sha256" not in x.lower(), n
    return nombres


def test_descargas_seguidas_sin_recargar(contexto, imprenta):
    """EPUB, luego MD, luego EPUB de otra obra: Brave/Chrome no deben bloquear la segunda descarga."""
    abrir(imprenta, LIBRO)
    nombre, data = _descargar(contexto, imprenta, "EPUB")
    assert nombre.endswith(".epub")
    _epub_valido(data)
    nombre, data = _descargar(contexto, imprenta, "MD")
    assert nombre.endswith(".md") and data.startswith(b"#")
    imprenta.click("text=← Volver")
    abrir(imprenta, OTRO)
    nombre, data = _descargar(contexto, imprenta, "EPUB")
    _epub_valido(data)


def test_pdf_es_un_libro_limpio(imprenta):
    imprenta.evaluate("window.__impresiones=0; window.print=()=>{window.__impresiones++;};")
    abrir(imprenta, LIBRO)
    imprenta.click("#vis button:has-text('PDF')")
    imprenta.wait_for_function("window.__impresiones>0", timeout=60000)
    imprenta.emulate_media(media="print")
    # Al pasar a papel, el navegador tarda a veces un instante en aplicar el estilo recién añadido: se le espera. Si no llega, falla igual.
    mira = "Array.from(document.body.children).filter(e=>getComputedStyle(e).display!=='none').map(e=>e.id||e.tagName)"
    try:
        imprenta.wait_for_function(f"JSON.stringify({mira})==='[\"adb-print\"]'", timeout=10000)
    except sync_api.TimeoutError:
        pytest.fail(f"en papel se ve {imprenta.evaluate(mira)}")
    texto = imprenta.inner_text("#adb-print")
    assert len(texto) > 2000 and "sha256" not in texto.lower() and "SHA-256:" not in texto
    imprenta.emulate_media(media="screen")
    assert imprenta.evaluate("getComputedStyle(document.getElementById('adb-print')).display") == "none"


def test_hemeroteca_sin_proxies(contexto, imprenta):
    """La hemeroteca llega del servidor (JSON) aunque todo lo externo esté bloqueado; se ordena y se busca."""
    activar_hemeroteca(imprenta)
    imprenta.click("text=II. Índice")
    imprenta.click("#abc button:has-text('Todas')")
    imprenta.wait_for_function("document.querySelectorAll('#cat > div').length>=5", timeout=30000)
    assert imprenta.is_visible("#ord-rss")
    imprenta.select_option("#ord-rss", "medio")
    imprenta.wait_for_timeout(800)
    medios = [t.split("\n")[0].strip().lower() for t in imprenta.locator("#cat > div").all_inner_texts()]
    assert medios == sorted(medios), medios
    assert buscar(imprenta, "inquilinas") >= 1
    imprenta.locator("#res .cita").first.locator("button:has-text('Leer obra entera')").click()
    # ficha de la noticia (Medio, Noticia, Fecha…) encabezando la lectura
    imprenta.wait_for_function("/Medio/.test(document.querySelector('#ltxt').innerText) && /Fecha/.test(document.querySelector('#ltxt').innerText)", timeout=20000)


def test_importar_cartucho(imprenta):
    gz = os.path.join(RAIZ, "assets", "db", "bloques_adb", "bloque_002.sqlite.gz")
    imprenta.click("text=VI. Ajustes")
    imprenta.set_input_files("#inp-cart-web", gz)
    imprenta.wait_for_function("document.querySelector('#sel-cart').value.includes('bloque_002')", timeout=60000)
    assert buscar(imprenta, "tolstoy OR anarchy") > 0
