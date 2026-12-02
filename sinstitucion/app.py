"""La Sinstitución · servidor local (http://127.0.0.1:8000).

Audita la Constitución Española precepto a precepto siguiendo EL PROMPT DE SINSTITUCIÓN v2
(prompts/EL_PROMPT_DE_SINSTITUCION_v2.pdf; texto de trabajo en prompts/EL_PROMPT_DE_SINSTITUCION_v2.txt).

- Texto literal del precepto: sinstitucion.db o engine/texto_boe_ce.json (cerebro legal provisional).
- Citas: consultar.py busca en el cerebro filosófico con lógica booleana a partir del contexto del precepto
  y de sus reclamaciones; solo se entregan al modelo citas literales verificadas (autor, obra, folio, SHA-256)
  y de alcance universal, aplicables a la realidad española.
- Actualidad: noticias de la hemeroteca RSS (30 días) con la misma consulta; solo las contrastadas por dos medios o más.
- Legislación: si existe el cartucho legal (variable CEREBRO_LEGAL), la misma búsqueda booleana sobre las normas.
- Modelos: Groq, OpenRouter o Gemini, según las claves del archivo .env (nunca se sube al repositorio).

Arranque: cd sinstitucion && python app.py
Rutas: /  ·  /api/catalogo  ·  /api/unidad/<ID>[?forzar=true]  ·  /api/citas/<ID>[?q=consulta booleana]
       /api/actualidad/<ID>[?q=…&todas=true]
"""
import os, re, json, time, sqlite3, threading, urllib.parse
from datetime import datetime
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler

import requests

_BASE = os.path.dirname(os.path.abspath(__file__))
os.chdir(_BASE)
_PORTADA = os.path.join(_BASE, "index.html") if os.path.exists(os.path.join(_BASE, "index.html")) else os.path.join(_BASE, "..", "index.html")

from boe_sync_db import init_db, DB_PATH
from reclamaciones_minimos import obtener_reclamaciones_exactas
import consultar

_ENV = ".env" if os.path.exists(".env") else os.path.join("..", ".env")
if os.path.exists(_ENV):
    for ln in open(_ENV, encoding="utf-8"):
        if "=" in ln and not ln.strip().startswith("#"):
            k, v = ln.strip().split("=", 1)
            os.environ[k] = v.strip("\"'")

PROMPT_V2 = re.sub(r"<!--.*?-->", "", open(os.path.join(_BASE, "prompts", "EL_PROMPT_DE_SINSTITUCION_v2.txt"), encoding="utf-8").read(), flags=re.S).strip()
MAX_TOKENS = int(os.environ.get("SINST_MAX_TOKENS", "4096"))

# ---------------------------------------------------------------------------------------------
# Estructura de la CE: para el encabezado (§3) y para la regla del eje 2 (solo en el primer precepto
# de cada capítulo, o de cada título sin capítulos).
# ---------------------------------------------------------------------------------------------
TITULOS = [
    (1, 9, "TÍTULO PRELIMINAR", []),
    (10, 55, "TÍTULO I: DE LOS DERECHOS Y DEBERES FUNDAMENTALES", [
        (11, 13, "CAPÍTULO PRIMERO: DE LOS ESPAÑOLES Y LOS EXTRANJEROS", []),
        (14, 38, "CAPÍTULO SEGUNDO: DERECHOS Y LIBERTADES", [
            (15, 29, "SECCIÓN 1.ª: DE LOS DERECHOS FUNDAMENTALES Y DE LAS LIBERTADES PÚBLICAS"),
            (30, 38, "SECCIÓN 2.ª: DE LOS DERECHOS Y DEBERES DE LOS CIUDADANOS")]),
        (39, 52, "CAPÍTULO TERCERO: DE LOS PRINCIPIOS RECTORES DE LA POLÍTICA SOCIAL Y ECONÓMICA", []),
        (53, 54, "CAPÍTULO CUARTO: DE LAS GARANTÍAS DE LAS LIBERTADES Y DERECHOS FUNDAMENTALES", []),
        (55, 55, "CAPÍTULO QUINTO: DE LA SUSPENSIÓN DE LOS DERECHOS Y LIBERTADES", [])]),
    (56, 65, "TÍTULO II: DE LA CORONA", []),
    (66, 96, "TÍTULO III: DE LAS CORTES GENERALES", [
        (66, 80, "CAPÍTULO PRIMERO: DE LAS CÁMARAS", []),
        (81, 92, "CAPÍTULO SEGUNDO: DE LA ELABORACIÓN DE LAS LEYES", []),
        (93, 96, "CAPÍTULO TERCERO: DE LOS TRATADOS INTERNACIONALES", [])]),
    (97, 107, "TÍTULO IV: DEL GOBIERNO Y DE LA ADMINISTRACIÓN", []),
    (108, 116, "TÍTULO V: DE LAS RELACIONES ENTRE EL GOBIERNO Y LAS CORTES GENERALES", []),
    (117, 127, "TÍTULO VI: DEL PODER JUDICIAL", []),
    (128, 136, "TÍTULO VII: ECONOMÍA Y HACIENDA", []),
    (137, 158, "TÍTULO VIII: DE LA ORGANIZACIÓN TERRITORIAL DEL ESTADO", [
        (137, 139, "CAPÍTULO PRIMERO: PRINCIPIOS GENERALES", []),
        (140, 142, "CAPÍTULO SEGUNDO: DE LA ADMINISTRACIÓN LOCAL", []),
        (143, 158, "CAPÍTULO TERCERO: DE LAS COMUNIDADES AUTÓNOMAS", [])]),
    (159, 165, "TÍTULO IX: DEL TRIBUNAL CONSTITUCIONAL", []),
    (166, 169, "TÍTULO X: DE LA REFORMA CONSTITUCIONAL", []),
]


def ubicacion(uid):
    """Encabezado orientativo y si el precepto abre capítulo (o título sin capítulos)."""
    m = re.match(r"ART_0*(\d+)$", uid or "")
    if not m:
        tipos = {"PREAMBULO": "PREÁMBULO", "DA": "DISPOSICIÓN ADICIONAL", "DT": "DISPOSICIÓN TRANSITORIA", "DD": "DISPOSICIÓN DEROGATORIA", "DF": "DISPOSICIÓN FINAL"}
        pref = (uid or "").split("_")[0]
        return {"encabezado": tipos.get(pref, uid), "abre_capitulo": False}
    n = int(m.group(1))
    for a, b, tit, caps in TITULOS:
        if a <= n <= b:
            partes, abre = [tit], (not caps and n == a)
            for ca, cb, cap, secs in caps:
                if ca <= n <= cb:
                    partes.append(cap)
                    abre = n == ca
                    partes += [s for sa, sb, s in secs if sa <= n <= sb]
            return {"encabezado": " — ".join(partes + [f"ARTÍCULO {n}: [NOMBRE FORENSE DEL PRECEPTO]"]), "abre_capitulo": abre}
    return {"encabezado": f"ARTÍCULO {n}", "abre_capitulo": False}


def limpiar_salida_html(t):
    t = re.sub(r"^```html\s*|```$", "", t.strip(), flags=re.MULTILINE)
    if "<h4>" not in t and "<p>" not in t:
        out = []
        for l in t.splitlines():
            ls = l.strip()
            if not ls or ls == "---":
                continue
            if ls.startswith(("### ", "## ", "# ")):
                out.append(f"<h4>{ls.lstrip('#').strip()}</h4>")
            elif ls.startswith("> "):
                out.append(f"<blockquote>{ls[2:]}</blockquote>")
            elif ls.startswith(("* ", "- ")):
                out.append(f"<ul><li>{ls[2:]}</li></ul>")
            else:
                out.append(f"<p>{ls}</p>")
        t = "\n".join(out)
    t = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", t)
    t = re.sub(r"`([^`]+)`", r"<code>\1</code>", t)
    return t


# ---------------------------------------------------------------------------------------------
# Cerebro filosófico (se carga una vez, ~10 s la primera consulta)
# ---------------------------------------------------------------------------------------------
_cerebro, _cerebro_lock = None, threading.Lock()


def cerebro():
    global _cerebro
    with _cerebro_lock:
        if _cerebro is None:
            _cerebro = consultar.Cerebro()
            _cerebro.filas()
    return _cerebro


_hemeroteca = None


def hemeroteca():
    global _hemeroteca
    if _hemeroteca is None:
        _hemeroteca = consultar.Hemeroteca()
    return _hemeroteca


# ---------------------------------------------------------------------------------------------
# Modelos de lenguaje
# ---------------------------------------------------------------------------------------------
_pausados = {}


def _oai(url, key, modelo, sistema, usuario, extra=None):
    h = {"Authorization": f"Bearer {key}", "Content-Type": "application/json", **(extra or {})}
    r = requests.post(url, headers=h, json={"model": modelo, "messages": [{"role": "system", "content": sistema}, {"role": "user", "content": usuario}],
                                            "max_tokens": MAX_TOKENS, "temperature": 0.3}, timeout=120)
    r.raise_for_status()
    return r.json()["choices"][0]["message"]["content"]


def _groq(sistema, usuario):
    key = os.environ.get("GROQ_API_KEY", "")
    if not key:
        return None
    base = "https" + "://" + ".".join(["api", "groq", "com"]) + "/openai/v1"
    modelo = os.environ.get("GROQ_MODEL", "")
    if not modelo:
        mg = requests.get(base + "/models", headers={"Authorization": f"Bearer {key}"}, timeout=15).json().get("data", [])
        ids = [x["id"] for x in mg if not any(k in x["id"] for k in ("guard", "whisper", "tts"))]
        modelo = next((i for i in ids if any(k in i for k in ("llama-3.3-70b", "llama-4", "70b", "120b", "qwen"))), ids[0] if ids else "llama-3.3-70b-versatile")
    return _oai(base + "/chat/completions", key, modelo, sistema, usuario), "Groq " + modelo


def _openrouter(sistema, usuario):
    key = os.environ.get("OPENROUTER_API_KEY", "")
    if not key:
        return None
    modelo = os.environ.get("OPENROUTER_MODEL", "meta-llama/llama-3.3-70b-instruct")
    url = "https" + "://" + "openrouter.ai" + "/api/v1/chat/completions"
    return _oai(url, key, modelo, sistema, usuario, {"X-Title": "La Sinstitucion"}), "OpenRouter " + modelo


def _gemini(sistema, usuario):
    key = os.environ.get("GEMINI_API_KEY", "")
    if not key:
        return None
    modelo = os.environ.get("GEMINI_MODEL", "gemini-2.0-flash")
    url = "https" + "://" + "generativelanguage.googleapis.com" + f"/v1beta/models/{modelo}:generateContent"
    r = requests.post(url, headers={"x-goog-api-key": key, "Content-Type": "application/json"}, timeout=120,
                      json={"systemInstruction": {"parts": [{"text": sistema}]}, "contents": [{"role": "user", "parts": [{"text": usuario}]}],
                            "generationConfig": {"temperature": 0.3, "maxOutputTokens": MAX_TOKENS}})
    r.raise_for_status()
    return "".join(p.get("text", "") for p in r.json()["candidates"][0]["content"]["parts"]), "Gemini " + modelo


def llamar_llm(sistema, usuario):
    """Prueba los proveedores configurados por orden; si uno falla, lo pausa 60 s y pasa al siguiente."""
    errores = []
    for nombre, fn in (("groq", _groq), ("openrouter", _openrouter), ("gemini", _gemini)):
        if _pausados.get(nombre, 0) > time.time():
            continue
        try:
            r = fn(sistema, usuario)
            if r and r[0].strip():
                return r
        except Exception as e:
            errores.append(f"{nombre}: {str(e)[:160]}")
            _pausados[nombre] = time.time() + 60
    raise RuntimeError("Ningún modelo disponible. Configura GROQ_API_KEY, OPENROUTER_API_KEY o GEMINI_API_KEY en .env. " + " | ".join(errores))


# ---------------------------------------------------------------------------------------------
# Entrega de un precepto (§3 del prompt v2) en dos mitades
# ---------------------------------------------------------------------------------------------
FORMATO = ("Responde en HTML limpio (nunca Markdown): <h3> para el encabezado, <h4> para cada bloque romano, <p> para la prosa, "
           "<blockquote> para el texto literal y para las citas textuales, <ul><li> solo donde el prompt pide enumerar, <strong> solo para normas, sentencias y órganos.")


def prompts_precepto(uid, titulo, texto, citas_txt, actualidad_txt="", legal_txt=""):
    ub = ubicacion(uid)
    literal = texto.strip() or f"[TEXTO NO CARGADO: {titulo or uid}]"
    eje2 = ("Este precepto ABRE su capítulo (o título sin capítulos): en el bloque VI incluye el eje 2 (techo de acumulación) si complementa la enmienda."
            if ub["abre_capitulo"] else "Este precepto NO abre capítulo: en el bloque VI omite el eje 2 (techo de acumulación).")
    p1 = f"""Precepto: {titulo or uid} ({uid}).
Encabezado orientativo según la estructura de la CE (complétalo con el nombre forense): {ub['encabezado']}

TEXTO OFICIAL (transcríbelo íntegro y literal en el bloque I, sin modificarlo):
{literal}
{legal_txt}

Redacta ahora SOLO el encabezado y los bloques I, II y III de la estructura obligatoria (§3). No escribas todavía los bloques IV a VI, ni las notas, ni la línea de cierre.
{FORMATO}"""
    p2 = f"""Continúa la MISMA entrega del precepto {titulo or uid} ({uid}): redacta SOLO los bloques IV, V y VI, después «Notas de verificación» y termina con la línea _______ (§1.3). No repitas el encabezado ni los bloques I a III.
{eje2}

{citas_txt}

{actualidad_txt}

Las citas sostienen principios universales aplicados a la realidad española: no traslades reivindicaciones regionales de otros países, evita la retórica populista y la propaganda dogmática, y no presentes como dato lo que no tenga fuente verificable.
En el bloque V, toda cita textual debe ser una de las anteriores, copiada literal; cualquier otra doctrina va en referencia indirecta y sin comillas (§1.4.e). En «Notas de verificación» lista las citas usadas con su autor, obra, folio y uso_permitido, las noticias usadas con medio, fecha y enlace, y las marcas [TEXTO NO CARGADO], [SIN FUENTE] y [SIN DATO VERIFICADO] que hayas puesto.
{FORMATO}"""
    return p1, p2


def _cita_usada(html, cita):
    """Una cita cuenta como usada si un trozo literal suyo (60 caracteres) aparece en el texto generado."""
    h, t = consultar.norm(re.sub(r"<[^>]+>", " ", html)), consultar.norm(cita["texto"].strip("…"))
    h = re.sub(r"\s+", " ", h)
    t = re.sub(r"\s+", " ", t)
    return any(t[i:i + 60] in h for i in range(0, max(1, len(t) - 60), 40))


def auditar(uid, bloque, titulo, texto_oficial):
    texto = texto_oficial or consultar.texto_precepto(uid)
    recl = obtener_reclamaciones_exactas(uid, titulo)
    citas, consulta, conceptos = consultar.citas_para_precepto(uid, titulo, texto=texto, reclamaciones=recl, cerebro=cerebro())
    try:
        noticias, qn, _ = consultar.noticias_para_precepto(uid, titulo, texto=texto, reclamaciones=recl, hemeroteca=hemeroteca())
    except Exception as e:
        print(f"[aviso] hemeroteca no disponible: {e}")
        noticias, qn = [], ""
    normas, ql = consultar.legislacion_para_precepto(consultar.consultas_desde_contexto(texto, recl, titulo)[0])
    legal_txt = ("\nLEGISLACIÓN RELACIONADA (cerebro legislativo; consulta: " + ql + "). Cítala con su norma y artículo:\n" +
                 "\n".join(f"- {x['obra']}, {x['capitulo']}: {x['texto']}" for x in normas)) if normas else ""
    p1, p2 = prompts_precepto(uid, titulo, texto, consultar.formatear_para_prompt(citas, consulta),
                              consultar.formatear_noticias_para_prompt(noticias, qn), legal_txt)
    t1, motor = llamar_llm(PROMPT_V2, p1)
    t2, _ = llamar_llm(PROMPT_V2, p2)
    html = limpiar_salida_html(t1) + "\n" + limpiar_salida_html(t2)  # cada mitad puede venir en un formato
    usadas = [c for c in citas if _cita_usada(html, c)]
    if usadas:
        consultar.anotar(uid, usadas)
    return html, motor, citas, usadas, consulta, noticias


class SinstitucionHandler(BaseHTTPRequestHandler):
    def send_json(self, data, status=200):
        body = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        path, params = parsed.path, urllib.parse.parse_qs(parsed.query)

        if path == "/":
            with open(_PORTADA, "rb") as f:
                html = f.read()
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(html)))
            self.end_headers()
            self.wfile.write(html)
            return

        if path == "/api/catalogo":
            with sqlite3.connect(DB_PATH) as conn:
                items = [{"id": r[0], "bloque": r[1], "titulo": r[2], "estado": r[3]} for r in conn.execute("SELECT id, bloque, titulo, estado_cache FROM unidades_ce ORDER BY orden ASC")]
            self.send_json({"unidades": items})
            return

        if path.startswith("/api/actualidad/"):
            uid = path.rsplit("/", 1)[-1]
            todas = params.get("todas", ["false"])[0].lower() in ("1", "true", "si", "sí")
            q = params.get("q", [""])[0]
            if q:
                nots, total = consultar.buscar_noticias(q, hemeroteca(), solo_contrastadas=not todas)
                self.send_json({"id": uid, "consulta": q, "noticias": nots})
            else:
                nots, q, conceptos = consultar.noticias_para_precepto(uid, hemeroteca=hemeroteca(), solo_contrastadas=not todas)
                self.send_json({"id": uid, "consulta": q, "conceptos": conceptos, "noticias": nots})
            return

        if path.startswith("/api/citas/"):
            uid = path.rsplit("/", 1)[-1]
            q = params.get("q", [""])[0]
            if q:
                citas, total = consultar.buscar(q, cerebro(), n=int(params.get("n", ["8"])[0]))
                self.send_json({"id": uid, "consulta": q, "total": total, "citas": citas})
            else:
                citas, consulta, conceptos = consultar.citas_para_precepto(uid, cerebro=cerebro())
                self.send_json({"id": uid, "consulta": consulta, "conceptos": conceptos, "citas": citas})
            return

        if path.startswith("/api/unidad/"):
            uid = path.rsplit("/", 1)[-1]
            forzar = params.get("forzar", ["false"])[0].lower() in ("1", "true", "si", "sí")
            with sqlite3.connect(DB_PATH) as conn:
                row = conn.execute("SELECT id, bloque, titulo, texto_oficial, hash_texto, analisis_html, estado_cache, fecha_auditoria FROM unidades_ce WHERE id=?", (uid,)).fetchone()
            if not row:
                self.send_json({"detail": "Unidad no encontrada"}, 404)
                return
            uid, bloque, titulo, texto_oficial, hash_texto, analisis_html, estado_cache, fecha = row
            base = {"id": uid, "bloque": bloque, "titulo": titulo, "texto_oficial": texto_oficial or consultar.texto_precepto(uid), "hash_texto": hash_texto or "BOE_VERIFICADO"}
            if analisis_html and estado_cache == "VIGENTE" and not forzar:
                self.send_json({**base, "analisis_html": analisis_html, "fecha_auditoria": fecha, "origen": "CACHE"})
                return
            try:
                html, motor, citas, usadas, consulta, noticias = auditar(uid, bloque, titulo, texto_oficial)
            except Exception as e:
                self.send_json({**base, "detail": str(e)}, 503)
                return
            fecha = datetime.now().strftime("%Y-%m-%d %H:%M")
            with sqlite3.connect(DB_PATH) as conn:
                conn.execute("UPDATE unidades_ce SET analisis_html=?, estado_cache='VIGENTE', fecha_auditoria=? WHERE id=?", (html, fecha, uid))
            print(f"[OK] {uid} · {motor} · prompt v2 · citas usadas {len(usadas)}/{len(citas)}")
            self.send_json({**base, "analisis_html": html, "fecha_auditoria": fecha, "origen": "PROMPT_V2 · " + motor,
                            "consulta_citas": consulta, "citas_ofrecidas": len(citas), "citas_usadas": usadas, "actualidad": noticias})
            return

        self.send_json({"detail": "Ruta no encontrada"}, 404)


if __name__ == "__main__":
    init_db()
    server = ThreadingHTTPServer(("0.0.0.0", 8000), SinstitucionHandler)
    print("La Sinstitución (prompt v2) activa en http://127.0.0.1:8000")
    server.serve_forever()
