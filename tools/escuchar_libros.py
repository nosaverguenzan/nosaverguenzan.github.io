#!/usr/bin/env python3
"""Hace la sección /escuchar/ con las obras en castellano de la biblioteca web (assets/db). Solo biblioteca estándar.

    python tools/escuchar_libros.py            la escribe entera otra vez, siempre igual
    python tools/escuchar_libros.py --mira     dice qué cambiaría, y no escribe

El texto sale de la base, párrafo a párrafo, sin corregir nada. Solo se quitan los guiones invisibles y los espacios repetidos.
Fuera se queda lo que no es del autor (prólogos, biografías y notas de editores modernos) y las traducciones de las que no consta quién las hizo."""
import collections, gzip, hashlib, html, json, os, re, sqlite3, sys, tempfile, unicodedata

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DB = os.path.join(RAIZ, "assets", "db")
FUERA = {422: "traducción, sin constar de quién"}
# Traducciones con traductor conocido: lo dice el campo «notas» de la ficha completa (cerebro_filosofico_limpio.sqlite), que la base de la web no lleva
TRADUCIDAS = {450: "Max Nettlau murió en 1944 y su traductor, José Prat, en 1932", 453: "Mijaíl Bakunin murió en 1876 y su traductor, Ricardo Mella, en 1925"}
CAPITULOS_FUERA = {312: ("Nota editorial", "Librado Rivera. Por David Poole", "En recuerdo de Librado Rivera. Por T. H. Bell"),
                   546: ("Presentación", "Nota editorial"), 547: ("Presentación", "Nota editorial")}
TROZOS_FUERA = {40614}                                                            # dos notas al pie sueltas, sin constar de quién
NOTA_AJENA = re.compile(r"Nota de Chantal López|\((?:Nota de los editores|Nota de re-publicación)\)|\[Nota del trans?cip?tor\]|\[Nota del transcriptor\]")
SIN_TITULO = {"Texto principal", "Sección"}
MESES = "Día de apertura|Septiembre|Octubre|Noviembre|Diciembre|Enero|Febrero|Marzo|Abril|Mayo|Junio"
E = lambda t: html.escape(t, quote=True)


def limpia(t):
    return re.sub(r"[ \t\u00a0]+", " ", unicodedata.normalize("NFC", t).replace("\u00ad", "").replace("\u200b", "")).strip()


def nombre(t):
    t = unicodedata.normalize("NFD", t.lower()); t = "".join(c for c in t if not unicodedata.combining(c))
    return "-".join(re.findall(r"[a-z0-9]+", t))[:70].strip("-")


def obras():
    C = {x["id"]: x for x in json.load(open(os.path.join(DB, "catalogo_global.json"), encoding="utf-8")) if x["idioma"] == "es" and x["id"] not in FUERA}
    T, caps = collections.defaultdict(list), collections.defaultdict(dict)
    for r in sorted(os.listdir(os.path.join(DB, "bloques_adb"))):
        with tempfile.TemporaryDirectory() as d:
            p = os.path.join(d, "b.sqlite"); open(p, "wb").write(gzip.open(os.path.join(DB, "bloques_adb", r)).read()); c = sqlite3.connect(p)
            for o, k, t in c.execute("select obra_id_real, id, contenido from corpus_doctrinal order by id"):
                if o in C: T[o].append((k, t))
            if not caps:
                for o, a, b, t in c.execute("select obra_id, frag_inicio, frag_fin, titulo_cap from capitulos order by frag_inicio"):
                    if o in C: caps[o][a] = (b, t)
            c.close()
    for o in sorted(C):
        x, B, quitar = C[o], [], set()
        for a, (b, t) in caps[o].items():
            if t in CAPITULOS_FUERA.get(o, ()): quitar |= set(range(a, b + 1))
        for k, t in T[o]:
            if k in quitar or k in TROZOS_FUERA: continue
            cap = caps[o].get(k, (0, ""))[1]; cap = "" if cap in SIN_TITULO else limpia(re.sub(r"^Sección · ", "", cap))
            if cap and nombre(cap) != nombre(x["titulo"]): B.append(("h2", cap))
            for p in re.split(r"\n+", t):
                p = limpia(p)
                if not p or NOTA_AJENA.search(p): continue
                B.append(("hr", "") if re.fullmatch(r"\*+", p) else ("tabla", p) if " || " in p else ("p", p))
        yield x, B


def tabla(t):
    cab, *_ = re.split(rf"\s(?=(?:{MESES}) \|)", t, maxsplit=1); filas = re.findall(rf"({MESES}) \|(.*?)(?=(?:{MESES}) \||$)", t)
    s = "<table><thead><tr>" + "".join(f"<th>{E(c.strip())}</th>" for c in cab.split("||")) + "</tr></thead><tbody>"
    return s + "".join("<tr>" + f"<th>{E(a)}</th>" + "".join(f"<td>{E(c.strip())}</td>" for c in b.split("|")) + "</tr>" for a, b in filas) + "</tbody></table>"


def minutos(B):
    m = round(sum(len(t.split()) for g, t in B if g in ("p", "h2")) / 150) or 1
    return f"{m} min" if m < 60 else f"{m // 60} h {m % 60:02} min" if m % 60 else f"{m // 60} h"


def frente(**k): return "---\nlayout: base\n" + "".join(f"{a}: {json.dumps(b, ensure_ascii=False)}\n" for a, b in k.items()) + "---\n"


def pagina(x, B, antes, luego):
    H = [f'  <{g} id="p{i}">{E(t)}</{g}>' if g in ("p", "h2") else '  <hr>' if g == "hr" else f'  <div class="scroll" data-voz="Aquí hay una tabla con cifras. Está en la página.">{tabla(t)}</div>' for i, (g, t) in enumerate(B)]
    caps = [(i, t) for i, (g, t) in enumerate(B) if g == "h2"]; huella = hashlib.sha256("\n\n".join(t for g, t in B if t).encode()).hexdigest()
    indice = "" if len(caps) < 3 else f'<details class="obra-indice"><summary>Capítulos ({len(caps)})</summary>\n<ol>\n' + "\n".join(f'  <li><a href="#p{i}">{E(t)}</a></li>' for i, t in caps) + "\n</ol></details>\n"
    muerte = re.search(r"fallecido en (\d{4})", x["licencia"]); libre = ": " + TRADUCIDAS[x["id"]] if x["id"] in TRADUCIDAS else f": {'la autora' if x['autor'] == 'Teresa Claramunt' else 'el autor'} murió en {muerte[1]}" if muerte else ""; fuente = re.search(r"Editorial/Fuente: (.*?)\. Idioma:", x["cita"])
    return frente(title=x["titulo"], description=f"«{x['titulo']}», de {x['autor']} ({x['anno']}), para leer o escuchar.") + f'''<header class="banda titulo-pagina">
  <div class="contenedor">
    <p class="antetitulo"><a href="{{{{ '/escuchar/' | relative_url }}}}">Escuchar</a></p>
    <h1>{E(x["titulo"])}</h1>
    <p class="entradilla">{E(x["autor"])}, {x["anno"]} · unos {minutos(B)}</p>
  </div>
</header>
<div class="mando" id="mando" hidden>
  <div class="contenedor">
    <button type="button" id="oir" class="boton boton-negro">Escuchar</button>
    <button type="button" id="atras" class="boton">Atrás</button>
    <button type="button" id="alante" class="boton">Adelante</button>
    <label class="oculta" for="ritmo">Velocidad</label><select id="ritmo"><option value="0.8">Lenta</option><option value="1" selected>Normal</option><option value="1.25">Rápida</option><option value="1.5">Muy rápida</option></select>
    <p id="aviso" role="status"></p>
  </div>
</div>
<div class="cuerpo"><div class="contenedor">
{indice}<article class="texto obra" id="obra" data-obra="{nombre(x["titulo"])}">
{chr(10).join(H)}
</article>
<p class="obra-ficha">Dominio público{libre}. Texto {E(re.sub("^Recuperado", "recuperado", fuente[1]) if fuente and fuente[1].startswith("Recuperado") else "tomado de " + (fuente[1] if fuente else "la biblioteca de La Imprenta"))}, sin corregir. Huella SHA-256: <code>{huella}</code></p>
<nav class="obra-vecinas" aria-label="Otras obras">
  <a href="{{{{ '/escuchar/{antes[0]}/' | relative_url }}}}">Anterior: {E(antes[1])}</a>
  <a href="{{{{ '/escuchar/{luego[0]}/' | relative_url }}}}">Siguiente: {E(luego[1])}</a>
</nav>
</div></div>
<script src="{{{{ '/assets/js/escuchar.js' | relative_url }}}}"></script>
'''


def portada(O):
    G = collections.OrderedDict()
    for x, B, n in O: G.setdefault(x["autor"], []).append((x, B, n))
    s = "".join(f'<section class="autor">\n<h2>{E(a)}</h2>\n<ul>\n' + "".join(f'  <li><a href="{{{{ \'/escuchar/{n}/\' | relative_url }}}}">{E(x["titulo"])}</a> <span>{x["anno"]} · {minutos(B)}</span></li>\n' for x, B, n in L) + "</ul>\n</section>\n" for a, L in G.items())
    return frente(title="Escuchar", description=f"{len(O)} obras libertarias en castellano y en dominio público, para leer o escuchar en el móvil.") + f'''<header class="banda titulo-pagina">
  <div class="contenedor">
    <p class="antetitulo">Biblioteca en voz alta</p>
    <h1>Escuchar</h1>
    <p class="entradilla">{len(O)} obras en castellano y en dominio público. Abra una y pulse Escuchar: la lee la voz de su móvil o de su ordenador, sin cuentas ni aplicaciones.</p>
  </div>
</header>
<div class="cuerpo"><div class="contenedor escuchar">
<p class="filtro" id="caja" hidden><label for="filtro">Buscar por título o autor</label><input type="search" id="filtro" autocomplete="off"></p>
<p id="nada" role="status"></p>
{s}</div></div>
<script src="{{{{ '/assets/js/escuchar.js' | relative_url }}}}"></script>
'''


def todo():
    O = [(x, B, nombre(x["titulo"])) for x, B in obras()]; O.sort(key=lambda o: (nombre(o[0]["autor"]), o[2])); assert len({n for *_, n in O}) == len(O)
    S = {"escuchar/index.html": portada(O)}
    for i, (x, B, n) in enumerate(O): S[f"escuchar/{n}/index.html"] = pagina(x, B, *[(O[j % len(O)][2], O[j % len(O)][0]["titulo"]) for j in (i - 1, i + 1)])
    return S


if __name__ == "__main__":
    S = todo(); cambia = 0
    for r, t in S.items():
        p = os.path.join(RAIZ, r); viejo = open(p, encoding="utf-8").read() if os.path.exists(p) else None
        if viejo != t:
            cambia += 1
            if "--mira" not in sys.argv: os.makedirs(os.path.dirname(p), exist_ok=True); open(p, "w", encoding="utf-8").write(t)
    print(f"{len(S) - 1} obras; {cambia} páginas {'cambiarían' if '--mira' in sys.argv else 'escritas'}; {sum(len(t.encode()) for t in S.values()) / 1e6:.1f} MB")
