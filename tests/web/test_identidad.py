"""Regresiones de la interfaz. BASE_URL apunta al sitio compilado con Jekyll."""
import os
import xml.etree.ElementTree as ET

import pytest

sitio = pytest.mark.skipif(not os.environ.get("BASE_URL"), reason="Necesita Jekyll, el sitio mínimo solo contiene La Imprenta")


@sitio
def test_portada_y_herramientas_comparten_navegacion(contexto, base_url):
    pg = contexto.new_page()
    for ruta in ("/", "/enmienda/texto/", "/constitucion/", "/escuchar/", "/imprenta/", "/verificacion/"):
        pg.goto(base_url + ruta)
        assert pg.locator("main h1").count() == 1
        assert pg.locator('#menu [aria-current="page"]').count() == 1
        for ancho in (320, 360, 1280):
            pg.set_viewport_size({"width": ancho, "height": 800})
            assert pg.evaluate("document.documentElement.scrollWidth <= innerWidth"), (ruta, ancho)
        assert pg.locator(".marca").is_visible()
    assert not contexto.externas


@sitio
def test_foco_y_destino_de_enlaces(contexto, base_url):
    pg = contexto.new_page()
    pg.goto(base_url + "/")
    enlace = pg.locator('.portada-heroe a[href*="#firmar"]')
    normal = enlace.evaluate("e => getComputedStyle(e).color")
    pg.keyboard.press("Tab")
    enlace.focus()
    assert enlace.evaluate("e => e.matches(':focus-visible') && getComputedStyle(e).outlineStyle !== 'none'")
    assert enlace.evaluate("e => getComputedStyle(e).color") != normal
    pg.keyboard.press("Enter")
    pg.wait_for_url("**/sumarse/#firmar")
    assert pg.locator("#firmar").is_visible()


@sitio
def test_escuchar_busca_sin_tildes_y_marca_un_solo_parrafo(contexto, base_url):
    pg = contexto.new_page()
    pg.add_init_script("""Object.defineProperty(window, 'speechSynthesis',
                           {value: {cancel(){}, getVoices(){return []}, speak(){}}});
                          window.SpeechSynthesisUtterance = class {};""")
    pg.goto(base_url + "/escuchar/")
    pg.locator("#filtro").fill("contra la ignoráncia")
    assert pg.locator(".autor li:visible").count() == 1
    pg.locator(".autor li:visible a").click()
    pg.locator("#alante").click()
    assert pg.locator(".obra .suena").count() == 1
    pg.locator("#atras").click()
    assert pg.locator(".obra .suena").count() == 1
    pg.locator("#oir").click()
    assert pg.locator("#oir").inner_text() == "Parar"
    pg.locator("#oir").click()
    assert pg.locator("#oir").inner_text() == "Seguir"


def test_imprenta_sin_sql_inicial_y_exportacion_opml(imprenta):
    pg = imprenta
    rutas = pg.evaluate("performance.getEntriesByType('resource').map(e => new URL(e.name).pathname)")
    assert not {"/assets/db/catalogo_global.json", "/assets/js/sql-wasm.js"}.intersection(rutas)
    pg.locator("#btn-t5").click()
    pg.locator("#t5 summary").click()
    nombre = "Prensa & Cultura"
    url = "https://ejemplo.org/prueba?tema=a&fuente=b"
    xml = b'<opml><body><outline text="Prensa &amp; Cultura" xmlUrl="https://ejemplo.org/prueba?tema=a&amp;fuente=b"/></body></opml>'
    pg.locator("#imp-xml").set_input_files({"name": "prueba.opml", "mimeType": "text/xml", "buffer": xml})
    pg.locator("#lista-feeds").get_by_text(nombre, exact=False).first.wait_for()
    with pg.expect_download() as archivo:
        pg.locator("#exportar-opml").click()
    datos = ET.parse(archivo.value.path())
    assert any(o.get("text") == nombre and o.get("xmlUrl") == url for o in datos.iter("outline"))


@sitio
def test_emblema_y_rotulacion_locales(contexto, base_url):
    pg = contexto.new_page()
    for ruta in ("/", "/imprenta/", "/constitucion/", "/escuchar/"):
        pg.goto(base_url + ruta)
        imagen = pg.locator(".marca img")
        assert imagen.evaluate("e => e.complete && e.naturalWidth > 0")
        assert imagen.get_attribute("src") == "/assets/img/emblema-15m.svg"
        assert pg.locator('link[rel="icon"]').get_attribute("href") == imagen.get_attribute("src")
        pg.evaluate("document.fonts.ready.then(() => true)")
        peticiones = pg.evaluate("performance.getEntriesByType('resource').map(e => new URL(e.name).pathname)")
        assert ("/assets/fonts/rotulo.woff2" in peticiones) == (ruta == "/")
        if ruta == "/":
            assert pg.evaluate("""document.fonts.check('900 32px "Rotulo Plaza"', 'AVERGÜENZAN')""")
            for ancho in (320, 360, 768, 1024, 1280):
                pg.set_viewport_size({"width": ancho, "height": 800})
                assert pg.locator("#titular span").evaluate("""e => {
                    const rango = document.createRange();
                    rango.selectNodeContents(e);
                    return rango.getClientRects().length === 1;
                }"""), ancho
    assert not contexto.externas
