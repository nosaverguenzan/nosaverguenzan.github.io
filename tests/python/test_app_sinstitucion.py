"""Servidor de La Sinstitución con el prompt v2, sin llamar a ningún modelo real (LLM simulado)."""
import json, os, re, shutil, sqlite3, threading, urllib.error, urllib.request
from http.server import ThreadingHTTPServer

import pytest

from .conftest import RAIZ, crear_cerebro, crear_hemeroteca

pytest.importorskip("requests")


@pytest.fixture
def servidor(tmp_path, monkeypatch):
    cwd = os.getcwd()
    monkeypatch.setenv("CEREBRO_FILOSOFICO", crear_cerebro(str(tmp_path / "cerebro.sqlite")))
    monkeypatch.setenv("HEMEROTECA", crear_hemeroteca(str(tmp_path / "hemeroteca.json")))
    monkeypatch.delenv("CEREBRO_LEGAL", raising=False)
    for k in ("GROQ_API_KEY", "OPENROUTER_API_KEY", "GEMINI_API_KEY"):
        monkeypatch.delenv(k, raising=False)
    import app, consultar
    os.chdir(cwd)  # app.py cambia de carpeta al importarse
    db = str(tmp_path / "sinstitucion.db")
    shutil.copy(os.path.join(RAIZ, "sinstitucion", "sinstitucion.db"), db)
    monkeypatch.setattr(app, "DB_PATH", db)
    monkeypatch.setattr(app, "_cerebro", None)
    monkeypatch.setattr(app, "_hemeroteca", None)
    monkeypatch.setattr(app, "_pausados", {})
    monkeypatch.setattr(consultar, "CITAS_CSV", str(tmp_path / "citas_usadas.csv"))
    llamadas = []

    class Resp:
        def __init__(self, d):
            self.d = d

        def raise_for_status(self):
            pass

        def json(self):
            return self.d

    def post(url, headers=None, json=None, timeout=None):
        usuario = json["messages"][1]["content"]
        llamadas.append({"url": url, "sistema": json["messages"][0]["content"], "usuario": usuario})
        if "Redacta ahora SOLO el encabezado" in usuario:
            out = "<h3>ARTÍCULO 47: LA VIVIENDA COMO MERCANCÍA</h3><h4>I. El texto</h4><blockquote>Todos los españoles…</blockquote>"
        else:
            cita = re.search(r"\[1\] «(.+?)» —", usuario)
            out = "## IV. Datos empíricos\n> " + (cita.group(1) if cita else "sin cita") + "\n**STC 1/2020**\n_______"
        return Resp({"choices": [{"message": {"content": out}}]})

    monkeypatch.setattr(app.requests, "post", post)
    srv = ThreadingHTTPServer(("127.0.0.1", 0), app.SinstitucionHandler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{srv.server_address[1]}"

    def get(ruta):
        try:
            with urllib.request.urlopen(base + ruta, timeout=60) as r:
                return r.status, json.loads(r.read())
        except urllib.error.HTTPError as e:
            return e.code, json.loads(e.read())

    yield app, get, llamadas, db, tmp_path
    srv.shutdown()


def test_estructura_ce():
    import app
    assert app.ubicacion("ART_14")["abre_capitulo"] is True
    assert app.ubicacion("ART_20")["abre_capitulo"] is False
    assert "SECCIÓN 1.ª" in app.ubicacion("ART_20")["encabezado"]
    assert app.ubicacion("ART_56")["abre_capitulo"] is True       # título sin capítulos
    assert app.ubicacion("ART_57")["abre_capitulo"] is False
    assert app.ubicacion("PREAMBULO")["encabezado"] == "PREÁMBULO"
    assert app.PROMPT_V2.startswith("EL PROMPT DE SINSTITUCIÓN")


def test_sin_claves_responde_503(servidor):
    app, get, llamadas, db, _ = servidor
    status, d = get("/api/unidad/ART_47")
    assert status == 503 and "GROQ_API_KEY" in d["detail"]


def test_redacta_guarda_y_anota(servidor, monkeypatch):
    app, get, llamadas, db, tmp = servidor
    monkeypatch.setenv("GROQ_API_KEY", "prueba")
    monkeypatch.setenv("GROQ_MODEL", "modelo-prueba")
    status, d = get("/api/unidad/ART_47")
    assert status == 200, d
    assert d["origen"].startswith("PROMPT_V2")
    assert len(llamadas) == 2 and llamadas[0]["sistema"].startswith("EL PROMPT DE SINSTITUCIÓN")
    p1, p2 = llamadas[0]["usuario"], llamadas[1]["usuario"]
    assert "Todos los españoles tienen derecho a disfrutar de una vivienda" in p1   # texto oficial literal
    assert "NO abre capítulo" in p2 and "realidad española" in p2
    assert "CITAS LITERALES VERIFICADAS" in p2 and "ACTUALIDAD CONTRASTADA" in p2
    assert "<h4>IV. Datos empíricos</h4>" in d["analisis_html"] and "<strong>STC 1/2020</strong>" in d["analisis_html"]
    assert d["citas_usadas"] and len(d["actualidad"]) == 1
    assert {d["actualidad"][0]["medio"]} | {c["medio"] for c in d["actualidad"][0]["contrastada_con"]} == {"El Salto", "Todo por Hacer"}
    assert "sha256_chunk" in open(tmp / "citas_usadas.csv", encoding="utf-8").read()
    estado = sqlite3.connect(db).execute("SELECT estado_cache FROM unidades_ce WHERE id='ART_47'").fetchone()[0]
    assert estado == "VIGENTE"
    status, d2 = get("/api/unidad/ART_47")
    assert d2["origen"] == "CACHE" and len(llamadas) == 2
    get("/api/unidad/ART_47?forzar=true")
    assert len(llamadas) == 4


def test_citas_y_actualidad_sin_modelo(servidor):
    app, get, llamadas, db, _ = servidor
    status, d = get("/api/citas/ART_47")
    assert status == 200 and d["citas"] and "vivienda" in d["conceptos"]
    status, d = get("/api/citas/X?q=rent*%20OR%20dwelling*")
    assert status == 200 and d["total"] >= 1
    status, d = get("/api/actualidad/ART_47")
    assert status == 200 and len(d["noticias"]) == 1 and d["noticias"][0]["contrastada_con"]
    assert get("/api/unidad/NO_EXISTE")[0] == 404
    assert llamadas == []
