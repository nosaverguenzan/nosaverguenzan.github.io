#!/usr/bin/env python3
"""Recolector de la Hemeroteca RSS de La Imprenta (se ejecuta en GitHub Actions).

Los navegadores no pueden leer feeds de otros dominios (CORS) y los proxies públicos
fallan o los bloquea Brave. Este script descarga las fuentes desde el servidor, pagina
hasta cubrir los últimos DIAS días, acumula con la hemeroteca ya publicada (para fuentes
que no se pueden paginar) y deja dos archivos que la web lee desde su propio dominio:

  hemeroteca.json      noticias de los últimos DIAS días, más nuevas primero
  estado_fuentes.json  si cada fuente responde, cuántas noticias tiene y la fecha de la última

Uso:
  python tools/hemeroteca_rss.py --fuentes assets/rss/fuentes.json --salida _site/assets/rss \
      --previa https://nosaverguenzan.org/assets/rss/hemeroteca.json

Solo biblioteca estándar.
"""
import argparse, concurrent.futures as cf, email.utils, hashlib, html, html.entities, html.parser
import json, os, re, sys, time, urllib.parse, urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone

DIAS = 30
MAX_PAGINAS = 8
MAX_TEXTO = 8000          # caracteres de texto completo por noticia (el JSON se descarga en el móvil)
MAX_NOTICIAS = 3000
MAX_COMPLETOS = 160       # artículos por ejecución a los que se les extrae el cuerpo completo
TXT_VERSION = 2           # sube si cambia el extractor: las noticias guardadas se vuelven a limpiar poco a poco
TIMEOUT = 25
UA = "Mozilla/5.0 (compatible; LaImprentaRSS/1.0; +https://nosaverguenzan.org/imprenta/)"
LECTOR = os.environ.get("LECTOR_TEXTO", "https://r.jina.ai/")


def log(*a):
    print(*a, file=sys.stderr, flush=True)


def traer(url, binario=False):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/rss+xml, application/atom+xml, application/xml, text/xml, text/html;q=0.8, */*;q=0.5"})
    with urllib.request.urlopen(req, timeout=TIMEOUT) as r:
        datos = r.read()
        if binario:
            return datos
        cs = r.headers.get_content_charset() or "utf-8"
        return datos.decode(cs, errors="replace")


def clave(u):
    return re.sub(r"^https?://(www\.)?", "", str(u or "").strip(), flags=re.I).rstrip("/").lower()


def es_feed(tx):
    return bool(re.search(r"<(rss|feed|rdf:RDF)[\s>]", tx or "", re.I) and re.search(r"<(item|entry)[\s>]", tx or "", re.I))


def descubrir_feed(htm, base):
    m = re.search(r"<link[^>]+type=[\"']application/(?:rss|atom)\+xml[\"'][^>]*>", htm or "", re.I)
    if not m:
        return ""
    h = re.search(r"href=[\"']([^\"']+)[\"']", m.group(0), re.I)
    return urllib.parse.urljoin(base, html.unescape(h.group(1))) if h else ""


class _Texto(html.parser.HTMLParser):
    BLOQUES = {"p", "div", "br", "li", "h1", "h2", "h3", "h4", "h5", "h6", "blockquote", "tr", "td", "th", "dt", "dd", "dl", "table", "ul", "ol", "section", "article"}

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.partes, self.saltar = [], 0

    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style"):
            self.saltar += 1
        elif tag in self.BLOQUES:
            self.partes.append("\n\n")

    def handle_endtag(self, tag):
        if tag in ("script", "style"):
            self.saltar = max(0, self.saltar - 1)
        elif tag in self.BLOQUES:
            self.partes.append("\n\n")

    def handle_data(self, d):
        if not self.saltar:
            self.partes.append(d)


def a_texto(h):
    p = _Texto()
    try:
        p.feed(str(h or ""))
        p.close()
    except Exception:
        return re.sub(r"<[^>]+>", " ", str(h or ""))
    t = "".join(p.partes)
    t = re.sub(r"[ \t\r\f\v]+", " ", t)
    t = re.sub(r"\s*\n\s*\n\s*", "\n\n", t)
    return t.strip()


def _local(tag):
    return tag.rsplit("}", 1)[-1].split(":")[-1].lower()


def _hijo(el, *nombres):
    for n in nombres:
        for c in el:
            if _local(c.tag) == n:
                return c
    return None


def _xml_tolerante(tx):
    """Convierte entidades HTML (&nbsp; etc.) a numéricas para que ElementTree no falle."""
    def rep(m):
        n = m.group(1)
        if n in ("amp", "lt", "gt", "quot", "apos"):
            return m.group(0)
        cp = html.entities.name2codepoint.get(n)
        return "&#%d;" % cp if cp else "&amp;" + n + ";"
    tx = re.sub(r"&([A-Za-z][A-Za-z0-9]*);", rep, tx)
    tx = re.sub(r"&(?!#?\w+;)", "&amp;", tx)
    return re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f]", "", tx)


def fecha(s):
    s = (s or "").strip()
    if not s:
        return 0
    try:
        d = email.utils.parsedate_to_datetime(s)
    except Exception:
        d = None
    if d is None:
        try:
            d = datetime.fromisoformat(s.replace("Z", "+00:00"))
        except Exception:
            return 0
    if d.tzinfo is None:
        d = d.replace(tzinfo=timezone.utc)
    return int(d.timestamp() * 1000)


def leer_items(tx, fuente):
    raiz = ET.fromstring(_xml_tolerante(tx.lstrip("﻿ \r\n\t")).encode("utf-8"))
    out = []
    for it in raiz.iter():
        if _local(it.tag) not in ("item", "entry"):
            continue
        t_el = _hijo(it, "title")
        tit = a_texto("".join(t_el.itertext()) if t_el is not None else "")[:300]
        link = ""
        for c in it:
            if _local(c.tag) == "link":
                href, rel = c.get("href"), c.get("rel")
                if href and (not rel or rel == "alternate"):
                    link = href
                    break
                if not href and (c.text or "").strip():
                    link = c.text.strip()
                    break
        if not link:
            g = _hijo(it, "guid", "id")
            link = (g.text or "").strip() if g is not None else ""
        f = _hijo(it, "pubdate", "published", "date", "updated")
        ts = fecha(f.text if f is not None else "")
        a = _hijo(it, "creator", "author")
        aut = ""
        if a is not None:
            n = _hijo(a, "name")
            aut = ((n.text if n is not None else a.text) or "").strip()
        cu = _hijo(it, "encoded", "content", "description", "summary")
        cuerpo = ""
        if cu is not None:
            cuerpo = a_texto("".join(cu.itertext()) if len(cu) else (cu.text or ""))
        if tit or cuerpo:
            out.append({"ts": ts, "medio": fuente["nombre"], "autor": aut if 0 < len(aut) < 80 else fuente["nombre"],
                        "titulo": tit or cuerpo[:90], "link": link, "texto": cuerpo})
    return out


def pagina(url, n):
    return url + ("&" if "?" in url else "?") + "paged=" + str(n)


def recoger_fuente(fuente, vistos_previos, limite):
    url, est = fuente["url"], {"nombre": fuente["nombre"], "url": fuente["url"], "ok": False, "n": 0, "ult": 0, "nuevas": 0, "error": ""}
    try:
        tx = traer(url)
        if not es_feed(tx):
            alt = descubrir_feed(tx, url) or url.rstrip("/") + "/feed/"
            tx2 = traer(alt)
            if not es_feed(tx2):
                raise ValueError("no es un feed RSS/Atom")
            url, tx = alt, tx2
            est["url_final"] = url
    except Exception as e:
        est["error"] = str(e)[:160]
        return est, []
    nuevas, firmas, vistos = [], set(), set()
    for pag in range(1, MAX_PAGINAS + 1):
        if pag > 1:
            try:
                tx = traer(pagina(url, pag))
            except Exception:
                break
            if not es_feed(tx):
                break
        try:
            items = leer_items(tx, fuente)
        except Exception as e:
            if pag == 1:
                est["error"] = "XML ilegible: " + str(e)[:120]
                return est, []
            break
        if not items:
            break
        firma = "|".join(i["link"] or i["titulo"] for i in items)
        if firma in firmas:      # el servidor ignora ?paged= y repite la misma página
            break
        firmas.add(firma)
        if pag == 1:
            est.update(ok=True, n=len(items), ult=max(i["ts"] for i in items))
        antes, mas_viejo = len(nuevas), float("inf")
        for i in items:
            i["ts"] = i["ts"] or int(time.time() * 1000)
            mas_viejo = min(mas_viejo, i["ts"])
            k = clave(i["link"]) or i["titulo"].lower()
            if i["ts"] < limite or k in vistos:
                continue
            vistos.add(k)
            if k not in vistos_previos:
                nuevas.append(i)
        if mas_viejo < limite or (pag > 1 and len(nuevas) == antes and all((clave(i["link"]) or i["titulo"].lower()) in vistos_previos for i in items)):
            break
    est["nuevas"] = len(nuevas)
    return est, nuevas


class _Articulo(html.parser.HTMLParser):
    """Extractor tipo «modo lectura»: se queda con el contenedor que reúne más texto en <p>,
    y descarta menús, cabecera, pie, formularios, scripts y bloques de «relacionados»."""
    FUERA = {"script", "style", "noscript", "nav", "header", "footer", "aside", "form", "button", "svg", "iframe", "select", "figure"}
    MALAS = re.compile(r"(menu|nav|footer|header|sidebar|related|relacionad|comment|comentari|share|compart|social|newsletter|suscri|subscribe|cookie|banner|publi|advert|promo|widget|breadcrumb|tags|etiquetas|author-box|login|modal|popup)", re.I)
    BUENAS = re.compile(r"(article|content|entry|post|body|cuerpo|texto|noticia)", re.I)
    VACIOS = {"br", "img", "hr", "meta", "link", "input", "source", "wbr", "col", "area", "base", "embed", "param", "track"}
    BLOQUE = ("p", "blockquote", "h2", "h3")

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.pila, self.fuera, self.parr, self.buf, self.en_p, self.sig = [], 0, [], [], 0, 0

    def handle_starttag(self, tag, attrs):
        if tag in self.VACIOS:
            if tag == "br" and self.en_p:
                self.buf.append("\n")
            return
        a = dict(attrs)
        marca = " ".join(filter(None, [a.get("class") or "", a.get("id") or "", a.get("role") or ""]))
        excluir = tag in self.FUERA or (tag in ("div", "section", "ul", "ol") and bool(self.MALAS.search(marca)) and not self.BUENAS.search(marca))
        self.sig += 1
        self.pila.append((tag, self.sig, excluir, tag == "article" or "articleBody" in (a.get("itemprop") or "")))
        if excluir:
            self.fuera += 1
        if tag in self.BLOQUE and not self.fuera:
            self.en_p += 1
            self.buf = []

    def handle_endtag(self, tag):
        if tag in self.VACIOS or not any(x[0] == tag for x in self.pila):
            return
        while self.pila:
            t, ident, excl, art = self.pila.pop()
            if excl:
                self.fuera -= 1
            if t in self.BLOQUE and self.en_p and not self.fuera:
                self.en_p -= 1
                txt = re.sub(r"[ \t]+", " ", "".join(self.buf)).strip()
                padre = self.pila[-1][1] if self.pila else 0
                if txt:
                    self.parr.append((padre, t, txt, any(x[3] for x in self.pila)))
            if t == tag:
                break

    def handle_data(self, d):
        if self.en_p and not self.fuera:
            self.buf.append(d)


BASURA = re.compile(r"^(suscr[ií]bete|hazte soci|dona\b|comparte|compartir|lee también|leer más|te puede interesar|relacionad|etiquetas|publicidad|cookies|acepto|iniciar sesión|copiar enlace|whatsapp|telegram|facebook|twitter|bluesky|mastodon|share|subscribe|read more|related|advertisement)", re.I)


def extraer_articulo(htm):
    p = _Articulo()
    try:
        p.feed(htm)
        p.close()
    except Exception:
        pass
    puntos = {}
    for padre, t, txt, art in p.parr:
        if t == "p" and len(txt) >= 40:
            puntos[padre] = puntos.get(padre, 0) + len(txt) * (1.5 if art else 1)
    if not puntos:
        return ""
    mejor = max(puntos, key=puntos.get)
    trozos = [txt for padre, t, txt, art in p.parr if padre == mejor and not BASURA.match(txt) and (t != "p" or len(txt) >= 25)]
    return "\n\n".join(dict.fromkeys(trozos))


def limpiar_markdown_lector(t):
    """Limpia la salida del servicio externo (si el extractor propio falla): fuera menús, enlaces sueltos y cabeceras."""
    t = re.split(r"Markdown Content:", t, flags=re.I)[-1]
    t = re.sub(r"!\[[^\]]*\]\([^)]*\)", "", t)
    t = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", t)
    buenos = []
    for linea in t.split("\n"):
        l = linea.strip().lstrip("#>*-+ ").strip()
        if len(l) < 60 or BASURA.match(l) or re.match(r"^(Title|URL Source|Published Time):", l):
            continue
        buenos.append(l)
    return "\n\n".join(dict.fromkeys(buenos))


def texto_completo(link):
    if not link or not re.match(r"https?://", link):
        return ""
    t = ""
    try:
        t = extraer_articulo(traer(link))
        if len(t) >= 300:
            return t
    except Exception:
        pass
    try:
        t2 = limpiar_markdown_lector(traer(LECTOR + link))
        return t2 if len(t2) > len(t) else t
    except Exception:
        return t


def cargar_previa(origen):
    if not origen:
        return []
    try:
        if re.match(r"https?://", origen):
            d = json.loads(traer(origen + ("&" if "?" in origen else "?") + "t=" + str(int(time.time()))))
        else:
            with open(origen, encoding="utf-8") as f:
                d = json.load(f)
        return d.get("articulos", []) if isinstance(d, dict) else []
    except Exception as e:
        log("Sin hemeroteca previa (" + str(e)[:80] + "): se empieza de cero")
        return []


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--fuentes", required=True)
    ap.add_argument("--salida", required=True)
    ap.add_argument("--previa", default="")
    ap.add_argument("--hilos", type=int, default=8)
    a = ap.parse_args()

    with open(a.fuentes, encoding="utf-8") as f:
        fuentes = json.load(f)
    ahora = int(time.time() * 1000)
    limite = ahora - DIAS * 86400000
    previa = [x for x in cargar_previa(a.previa) if int(x.get("ts") or 0) >= limite]
    por_clave = {(clave(x.get("link")) or str(x.get("titulo", "")).lower()): x for x in previa}
    log(f"Hemeroteca previa: {len(previa)} noticias vigentes · {len(fuentes)} fuentes")

    estados, nuevas = [], []
    with cf.ThreadPoolExecutor(max_workers=a.hilos) as ex:
        futs = {ex.submit(recoger_fuente, fu, set(por_clave), limite): fu for fu in fuentes}
        for fut in cf.as_completed(futs):
            est, ns = fut.result()
            estados.append(est)
            nuevas.extend(ns)
            log(("✓" if est["ok"] else "✗"), est["nombre"], f"+{len(ns)}", est["error"])

    for n in nuevas:
        k = clave(n["link"]) or n["titulo"].lower()
        if k in por_clave:
            continue
        por_clave[k] = {"ts": n["ts"], "medio": n["medio"], "autor": n["autor"], "titulo": n["titulo"], "link": n["link"],
                        "texto": n["texto"][:1200], "fullTxt": (n["texto"] or n["titulo"])[:MAX_TEXTO],
                        "txtv": TXT_VERSION if len(n["texto"]) >= 900 else 0}

    # Cuerpo completo para las noticias que llegan resumidas, y re-limpieza de las guardadas con el extractor antiguo
    pend = sorted([x for x in por_clave.values() if int(x.get("ts") or 0) >= limite and int(x.get("txtv") or 0) < TXT_VERSION and x.get("link")],
                  key=lambda x: -int(x["ts"]))[:MAX_COMPLETOS]

    def completar(x):
        t = texto_completo(x["link"])
        if len(t) >= 300 or len(t) > len(x.get("fullTxt") or ""):
            x["fullTxt"] = t[:MAX_TEXTO]
        elif not x.get("fullTxt"):
            x["fullTxt"] = (x.get("texto") or x["titulo"])[:MAX_TEXTO]
        x["txtv"] = TXT_VERSION

    with cf.ThreadPoolExecutor(max_workers=6) as ex:
        list(ex.map(completar, pend))
    log(f"Cuerpo de artículo extraído para {len(pend)} noticias")
    for x in por_clave.values():
        x["sha256"] = hashlib.sha256((x["medio"] + "|" + x["titulo"] + "|" + x["fullTxt"]).encode("utf-8")).hexdigest()

    arts = sorted((x for x in por_clave.values() if int(x.get("ts") or 0) >= limite), key=lambda x: -int(x["ts"]))[:MAX_NOTICIAS]
    os.makedirs(a.salida, exist_ok=True)
    gen = datetime.now(timezone.utc).isoformat(timespec="seconds")
    with open(os.path.join(a.salida, "hemeroteca.json"), "w", encoding="utf-8") as f:
        json.dump({"generado": gen, "dias": DIAS, "txt_version": TXT_VERSION, "total": len(arts), "articulos": arts}, f, ensure_ascii=False, separators=(",", ":"))
    orden = {fu["url"]: i for i, fu in enumerate(fuentes)}
    estados.sort(key=lambda e: orden.get(e["url"], 999))
    with open(os.path.join(a.salida, "estado_fuentes.json"), "w", encoding="utf-8") as f:
        json.dump({"generado": gen, "fuentes": estados}, f, ensure_ascii=False, indent=1)
    ok = sum(e["ok"] for e in estados)
    log(f"Hemeroteca: {len(arts)} noticias ({len(nuevas)} nuevas) · fuentes que responden: {ok}/{len(estados)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
