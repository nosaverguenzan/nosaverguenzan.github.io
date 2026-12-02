"""Pruebas de navegador de La Imprenta (Playwright + Chromium).

- En GitHub Actions (pruebas.yml) se prueban sobre el sitio construido por Jekyll: BASE_URL=http://127.0.0.1:8765
- En local, sin BASE_URL, se monta un sitio mínimo (imprenta/ + assets/) y se sirve en un puerto libre.
- Todo lo externo se bloquea, como Brave con los escudos en modo estricto: la web debe funcionar sola.
- La hemeroteca RSS se sirve desde un JSON de prueba generado al vuelo (fechas recientes).
- CHROME=/ruta/a/chrome usa un navegador instalado en vez del Chromium de Playwright.
"""
import functools, http.server, json, os, re, shutil, socket, tempfile, threading, time

import pytest

sync_api = pytest.importorskip("playwright.sync_api", reason="instala playwright para las pruebas de navegador")

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))


def _sitio_minimo(dest):
    """Lo mínimo que haría Jekyll con La Imprenta: quitar el front matter y resolver relative_url."""
    os.makedirs(os.path.join(dest, "imprenta"))
    for nombre in ("index.html", "descarga.html"):
        src = open(os.path.join(RAIZ, "imprenta", nombre), encoding="utf-8").read()
        if src.startswith("---"):
            src = re.sub(r"^---.*?---\n", "", src, flags=re.S)
            src = re.sub(r"\{\{\s*'([^']+)'\s*\|\s*relative_url\s*\}\}", r"\1", src)
            src = "<!doctype html><html><head><meta charset='utf-8'></head><body>" + src + "</body></html>"
        open(os.path.join(dest, "imprenta", nombre), "w", encoding="utf-8").write(src)
    os.symlink(os.path.join(RAIZ, "assets"), os.path.join(dest, "assets"))


class _Silencioso(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


@pytest.fixture(scope="session")
def base_url():
    if os.environ.get("BASE_URL"):
        yield os.environ["BASE_URL"].rstrip("/")
        return
    tmp = tempfile.mkdtemp(prefix="sitio_")
    _sitio_minimo(tmp)
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        puerto = s.getsockname()[1]
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", puerto), functools.partial(_Silencioso, directory=tmp))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    yield f"http://127.0.0.1:{puerto}"
    srv.shutdown()
    shutil.rmtree(tmp, ignore_errors=True)


def hemeroteca_prueba():
    ahora = int(time.time() * 1000)
    datos = [
        ("Alasbarricadas", "Huelga general en el metal", "La asamblea de trabajadores convocó una huelga general indefinida en el sector del metal."),
        ("El Salto Diario", "Vivienda y sindicatos de inquilinas", "El sindicato de inquilinas denuncia desahucios y pide apoyo mutuo entre vecinas."),
        ("CNT", "Comunicado sobre la reforma laboral", "La confederación rechaza la reforma laboral y llama a la autogestión."),
        ("Briega", "Asambleas de barrio contra la especulación", "Las asambleas vecinales se organizan contra la especulación inmobiliaria."),
        ("Todo por Hacer", "Okupación y derecho a la ciudad", "Crónica de la okupación de un edificio vacío en el centro."),
    ]
    arts = [{"ts": ahora - i * 3600 * 1000, "medio": m, "autor": "Redacción", "titulo": t, "link": f"https://ejemplo.org/{i}",
             "texto": x, "fullTxt": (x + " ") * 4, "txtv": 2, "sha256": f"{i:02d}" * 32} for i, (m, t, x) in enumerate(datos)]
    return {"generado": time.strftime("%Y-%m-%dT%H:%M:%S+00:00", time.gmtime()), "dias": 30, "txt_version": 2, "total": len(arts), "articulos": arts}


@pytest.fixture(scope="session")
def navegador():
    with sync_api.sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.environ.get("CHROME") or None, args=["--no-sandbox"])
        yield b
        b.close()


@pytest.fixture
def contexto(navegador, base_url):
    """Contexto móvil, con descargas, y con todo lo externo bloqueado (Brave en modo estricto)."""
    ctx = navegador.new_context(accept_downloads=True, viewport={"width": 390, "height": 820}, is_mobile=True, has_touch=True)
    externas = []
    hem = json.dumps(hemeroteca_prueba())
    estado = json.dumps({"generado": "", "fuentes": []})

    def ruta(r):
        u = r.request.url
        if u.startswith(base_url + "/assets/rss/hemeroteca.json"):
            return r.fulfill(body=hem, headers={"Content-Type": "application/json"})
        if u.startswith(base_url + "/assets/rss/estado_fuentes.json"):
            return r.fulfill(body=estado, headers={"Content-Type": "application/json"})
        if u.startswith(base_url) or u.startswith("about:") or u.startswith("blob:") or u.startswith("data:"):
            return r.continue_()
        externas.append(u)
        return r.abort()

    ctx.route("**/*", ruta)
    ctx.externas = externas
    yield ctx
    ctx.close()


@pytest.fixture
def imprenta(contexto, base_url):
    """La Imprenta abierta y lista; falla la prueba si hay errores de JavaScript."""
    pg = contexto.new_page()
    errores = []
    pg.on("pageerror", lambda e: errores.append(str(e)))
    pg.on("dialog", lambda d: (errores.append("ALERTA: " + d.message), d.dismiss()))
    pg.goto(base_url + "/imprenta/")
    pg.wait_for_function("typeof abrirLector==='function'")
    pg.errores = errores
    yield pg
    assert not errores, f"errores en la página: {errores}"
