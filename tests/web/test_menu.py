"""El menú plegable de la cabecera, en un móvil. Se monta solo con la plantilla y el estilo de la web."""
import pathlib, re

import pytest

pytest.importorskip("playwright.sync_api")
from playwright.sync_api import sync_playwright
import os

RAIZ = pathlib.Path(__file__).resolve().parents[2]


@pytest.fixture()
def pagina(tmp_path):
    cab = (RAIZ / "_includes" / "cabecera.html").read_text(encoding="utf-8")
    cab = re.sub(r"\{% if page\.url (?:contains|==) '([^']+)' %\}(.*?)\{% endif %\}", lambda m: m[2] if m[1] == "/prensa/" else "", cab)
    cab = re.sub(r"\{\{ '([^']+)' \| relative_url \}\}", r"\1", cab)
    css = (RAIZ / "assets" / "css" / "estilo.css").read_text(encoding="utf-8")
    f = tmp_path / "p.html"
    f.write_text(f"<!doctype html><html lang='es'><head><meta charset='utf-8'><meta name='viewport' content='width=device-width'><style>{css}</style></head><body>{cab}<main><p>Texto</p></main></body></html>", encoding="utf-8")
    return f.as_uri()


def abre(p, url, ancho, js=True):
    b = p.chromium.launch(executable_path=os.environ.get("CHROME") or None)
    g = b.new_context(viewport={"width": ancho, "height": 800}, java_script_enabled=js).new_page()
    g.goto(url)
    return b, g


def test_en_movil_se_pliega_y_se_maneja_con_teclado(pagina):
    with sync_playwright() as p:
        for ancho in (320, 390, 768):
            b, g = abre(p, pagina, ancho)
            boton = g.get_by_role("button", name="Menú")
            assert boton.get_attribute("aria-expanded") == "false" and not g.get_by_role("navigation").is_visible()
            boton.focus(); g.keyboard.press("Enter")
            assert boton.get_attribute("aria-expanded") == "true" and g.get_by_role("navigation").is_visible()
            enlaces = g.get_by_role("navigation").get_by_role("link")
            assert enlaces.count() == 11 and all(enlaces.nth(i).bounding_box()["height"] >= 48 for i in range(11))
            assert g.locator("nav [aria-current=page]").count() == 1
            g.keyboard.press("Tab"); assert g.evaluate("document.activeElement.textContent") == "Escuchar"
            g.keyboard.press("Escape")
            assert boton.get_attribute("aria-expanded") == "false" and g.evaluate("document.activeElement.id") == "boton-menu"
            assert g.evaluate("document.documentElement.scrollWidth") <= ancho
            b.close()


def test_en_ordenador_y_sin_javascript_se_ve_entero(pagina):
    with sync_playwright() as p:
        for ancho, js in ((1280, True), (390, False)):
            b, g = abre(p, pagina, ancho, js)
            assert not g.locator("#boton-menu").is_visible() and g.get_by_role("navigation").is_visible()
            b.close()
