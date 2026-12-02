#!/usr/bin/env python3
"""Consulta booleana del cerebro filosófico para redactar La Sinstitución.

Busca citas literales y verificables a partir del CONTEXTO del precepto (su texto oficial y
las reclamaciones relacionadas) o de una consulta booleana escrita a mano, con la misma
sintaxis que el Consultor de La Imprenta y además paréntesis:

    vivienda AND (especulación OR renta*)      "apoyo mutuo"      propiedad NOT herencia
    (housing OR vivienda) -alquiler            NEAR(propiedad robo, 10)

Cada cita sale con autor, obra, capítulo (sección), folio absoluto, SHA-256 del párrafo,
licencia y uso_permitido (prompt v2, §1.4.e y §1.5). Las citas usadas se anotan en
citas_usadas.csv para no repetirlas en otro precepto.

Fuentes del cerebro filosófico, por orden de preferencia:
  1. un cartucho .sqlite con FTS5 (variable CEREBRO_FILOSOFICO o --cerebro), p. ej. cerebro_filosofico_limpio.sqlite;
  2. los bloques de la biblioteca web del repositorio (assets/db), que se descomprimen una vez en sinstitucion/.cache/.

Uso (CLI):
  python sinstitucion/consultar.py --precepto ART_47            # consulta construida desde el contexto
  python sinstitucion/consultar.py -q 'vivienda AND renta*' -n 8
  python sinstitucion/consultar.py --precepto ART_47 --anotar   # registra las citas en citas_usadas.csv
  python sinstitucion/consultar.py --precepto ART_47 --noticias # y actualidad contrastada de la hemeroteca RSS

Los tres cerebros comparten el mismo lector booleano:
  · filosófico (citas): cartucho o bloques web; filtro de universalidad;
  · hemeroteca RSS (actualidad): solo noticias contrastadas por al menos dos medios;
  · legislativo (normas): cartucho futuro, variable CEREBRO_LEGAL; hasta que exista, el texto
    del precepto sale de engine/texto_boe_ce.json.

Filtro de universalidad (activo por defecto; --sin-filtro lo quita, --motivos explica qué descarta):
las citas deben sostener el argumento para la realidad española con principios generales. Se descartan o
degradan los párrafos anclados en reivindicaciones de otros países, la arenga o consigna, las cifras que no
podemos verificar y el relato en primera persona.

Solo biblioteca estándar.
"""
import argparse, csv, glob, gzip, hashlib, json, math, os, re, shutil, sqlite3, sys, time, unicodedata, urllib.request

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(AQUI)
CACHE = os.path.join(AQUI, ".cache")
CITAS_CSV = os.path.join(AQUI, "citas_usadas.csv")
TEXTO_CE = os.path.join(RAIZ, "engine", "texto_boe_ce.json")

# ---------------------------------------------------------------------------------------------
# Tesauro: concepto (castellano) → disparadores en el contexto y términos de búsqueda en los
# idiomas del corpus (89 % inglés, 8 % castellano). Un «*» final es búsqueda por prefijo.
# ---------------------------------------------------------------------------------------------
TESAURO = {
    "vivienda":      (["vivienda", "alquiler", "desahucio", "inquilin", "hogar", "domicilio"], ["vivienda*", "alquiler*", "desahuci*", "inquilin*", "casero*", "housing", "tenant*", "landlord*", "rent", "rents", "eviction*", "dwelling*", "shelter"]),
    "propiedad":     (["propiedad", "patrimonio", "herencia", "expropiacion", "bienes"], ["propiedad*", "propietari*", "herencia*", "expropia*", "property", "proprietor*", "ownership", "possession*", "inheritance", "expropriat*", "theft"]),
    "capital":       (["capital", "empresa", "mercado", "economia", "beneficio", "libre empresa", "especulacion", "lucro"], ["capital*", "mercado*", "beneficio*", "explotaci*", "especula*", "capitalis*", "market*", "profit*", "exploitation", "monopol*", "speculat*", "competition"]),
    "trabajo":       (["trabajo", "trabajador", "empleo", "salario", "laboral", "huelga", "sindic"], ["trabajo*", "trabajador*", "obrer*", "salari*", "huelga*", "sindica*", "labor", "labour", "worker*", "wage*", "strike*", "union*", "toil*"]),
    "pobreza":       (["pobreza", "precariedad", "desigualdad", "exclusion", "necesidad"], ["pobreza", "miseria", "hambre", "precari*", "poverty", "misery", "hunger", "starv*", "destitut*", "inequality"]),
    "riqueza":       (["riqueza", "tributo", "impuesto", "fiscal", "hacienda", "deuda", "presupuesto", "gasto publico"], ["riqueza*", "impuesto*", "tributo*", "deuda*", "usura", "wealth", "tax", "taxes", "taxation", "debt*", "usury", "interest", "money"]),
    "estado":        (["estado", "poderes del estado", "administracion", "gobierno", "poder publico"], ["estado", "gobierno*", "autoridad*", "state", "government*", "authorit*", "rulers", "domination"]),
    "soberania":     (["soberania", "pueblo", "nacion", "voluntad popular", "poder constituyente"], ["soberan*", "pueblo*", "nación", "sovereign*", "people", "nation*", "popular will"]),
    "monarquia":     (["monarquia", "corona", "rey", "regia", "sucesion", "dinastia", "casa real"], ["monarqu*", "rey", "reyes", "corona", "monarch*", "king*", "crown", "royal*", "throne", "tyrant*"]),
    "ley":           (["ley", "ordenamiento", "derecho", "legal", "norma", "constitucion", "legislacion"], ["ley", "leyes", "legisla*", "derecho", "law", "laws", "legislat*", "legal", "statute*", "constitution*"]),
    "justicia":      (["justicia", "tribunal", "juez", "juicio", "proceso", "jurado", "tutela judicial", "poder judicial"], ["justicia", "juez*", "tribunal*", "juicio*", "justice", "judge*", "court*", "trial*", "jury", "jurie*"]),
    "carcel":        (["prision", "carcel", "pena", "penitenciari", "detencion", "privacion de libertad", "condena"], ["cárcel*", "prisi*", "presidi*", "pena", "penas", "castig*", "prison*", "jail*", "punish*", "penal", "convict*", "gallows", "execution*"]),
    "policia":       (["policia", "seguridad ciudadana", "fuerzas y cuerpos", "orden publico", "guardia civil"], ["policía*", "gendarm*", "police", "policem*", "detective*", "spies", "spy"]),
    "violencia":     (["violencia", "tortura", "pena de muerte", "integridad fisica", "trato inhumano"], ["violencia", "tortura*", "verdugo*", "violence", "torture*", "cruelty", "brutal*", "capital punishment", "death penalty"]),
    "militar":       (["ejercito", "fuerzas armadas", "militar", "defensa", "guerra", "servicio militar"], ["ejército*", "guerra*", "militar*", "soldad*", "army", "armies", "war", "wars", "military", "militarism", "soldier*", "conscript*"]),
    "paz":           (["paz", "desobediencia", "objecion de conciencia", "no violencia"], ["paz", "desobedien*", "pacifis*", "peace", "nonresist*", "non-resist*", "disobedien*", "pacifis*"]),
    "libertad":      (["libertad", "libre", "derechos fundamentales", "libertades"], ["libertad*", "libre", "liberty", "freedom", "free"]),
    "igualdad":      (["igualdad", "discriminacion", "nacimiento, raza, sexo", "igual"], ["igualdad", "discrimina*", "privilegi*", "equality", "equal", "privilege*", "caste"]),
    "expresion":     (["expresion", "opinion", "prensa", "informacion", "comunicacion", "censura", "pensamiento"], ["prensa", "imprenta", "censura*", "opinión", "pensamiento", "speech", "press", "censor*", "opinion*", "thought"]),
    "reunion":       (["reunion", "manifestacion", "asociacion", "partidos politicos"], ["reunión*", "asociaci*", "assembl*", "association*", "meeting*", "free speech"]),
    "religion":      (["religion", "confesion", "iglesia", "culto", "aconfesional", "creencia"], ["religi*", "iglesia*", "clero", "dios", "religion*", "church*", "clergy", "priest*", "god", "superstition*"]),
    "educacion":     (["educacion", "ensenanza", "escuela", "universidad", "cultura", "investigacion"], ["educaci*", "enseñanza*", "escuela*", "maestr*", "education*", "school*", "teacher*", "children"]),
    "mujer":         (["mujer", "sexo", "genero", "matrimonio", "conyuge", "familia", "madre", "maternidad"], ["mujer*", "matrimonio*", "esposa*", "maternidad", "woman", "women", "marriage*", "wife", "wives", "mother*", "sex", "free love"]),
    "familia":       (["familia", "hijos", "infancia", "menores", "proteccion de la familia"], ["familia*", "hijos", "niñ*", "family", "families", "child*", "home"]),
    "salud":         (["salud", "sanidad", "sanitari", "asistencia", "seguridad social", "pensiones", "discapacidad"], ["salud", "enferm*", "médic*", "health", "disease*", "sick*", "medic*", "hospital*"]),
    "ecologia":      (["medio ambiente", "naturaleza", "recursos naturales", "ecologi", "calidad de vida", "patrimonio natural"], ["naturaleza", "tierra", "bosque*", "nature", "earth", "land", "soil", "forest*", "animal*"]),
    "tierra":        (["tierra", "suelo", "rural", "agricultura", "campo", "urbanismo", "utilizacion del suelo"], ["tierra*", "campesin*", "agricult*", "land", "soil", "peasant*", "farm*", "agricultur*"]),
    "territorio":    (["municipio", "provincia", "comunidades autonomas", "autonomia", "territorio", "nacionalidades", "regiones"], ["municipi*", "comuna*", "federaci*", "autonom*", "commune*", "federat*", "municipal*", "local", "decentrali*"]),
    "federalismo":   (["federal", "confederacion", "descentralizacion", "solidaridad entre"], ["federa*", "confedera*", "pacto", "federat*", "confedera*", "free association", "voluntary"]),
    "elecciones":    (["elecciones", "sufragio", "voto", "electoral", "cortes generales", "congreso", "senado", "parlamento", "diputados"], ["sufragio", "voto*", "elecci*", "parlament*", "ballot*", "vote", "voting", "voter*", "election*", "suffrage", "parliament*", "congress", "representative*", "politician*"]),
    "democracia":    (["democratico", "democracia", "pluralismo", "participacion"], ["democracia", "democr*", "democracy", "democratic", "majority", "majorities"]),
    "constituyente": (["reforma constitucional", "revision", "titulo x", "poder constituyente", "constitucion"], ["revoluci*", "constituci*", "revolution*", "constitution*", "social contract", "contract"]),
    "apoyo_mutuo":   (["solidaridad", "cooperativa", "cooperacion", "apoyo mutuo", "comun", "bien comun"], ["apoyo mutuo", "solidaridad", "cooperat*", "mutual aid", "mutualis*", "solidarity", "co-operat*", "commons"]),
    "extranjeria":   (["extranjero", "nacionalidad", "asilo", "migra", "frontera", "ciudadania"], ["extranjer*", "emigra*", "inmigra*", "frontera*", "foreigner*", "immigra*", "emigra*", "alien*", "border*", "exile*"]),
    "esclavitud":    (["esclavitud", "servidumbre", "trata", "trabajos forzados", "raza"], ["esclav*", "servidumbre", "slave*", "slavery", "serf*", "race", "negro*", "abolition*"]),
    "individuo":     (["dignidad", "persona", "libre desarrollo de la personalidad", "intimidad", "honor", "conciencia"], ["dignidad", "individu*", "conciencia", "dignity", "individual*", "conscience", "self-ownership", "personality"]),
    "autoridad":     (["obediencia", "sometimiento", "imperio de la ley", "jerarquia", "mando"], ["obedien*", "jerarqu*", "obedience", "hierarch*", "submission", "master*", "command*"]),
    "amnistia":      (["amnistia", "indulto", "gracia", "memoria", "franquismo", "dictadura"], ["indult*", "dictadura*", "amnest*", "pardon*", "dictator*", "despot*", "tyranny"]),
}

# Conceptos que aparecen en casi cualquier precepto: cuentan, pero mucho menos que los temáticos
GENERICOS = {"ley": 0.25, "estado": 0.4, "libertad": 0.5, "soberania": 0.7, "democracia": 0.7}

STOP = set("""a al algo algunos ante antes como con contra cual cuando de del desde donde durante e el ella ellas ellos en entre era es esa esas ese eso esos esta estas este esto estos fue fueron ha han hasta la las le les lo los mas me mi mientras mismo muy ni no nos o os otra otras otro otros para pero poco por porque que quien se sea segun ser si sido sin sino sobre su sus tambien tanto te tiene tienen todo todos tu un una uno unos y ya articulo apartado presente cualquier toda todas podra podran sera seran dicho dicha caso casos forma modo parte lugar ley leyes cuyo cuya""".split())


def norm(s):
    s = unicodedata.normalize("NFD", str(s or ""))
    return "".join(c for c in s if unicodedata.category(c) != "Mn").lower()


# ---------------------------------------------------------------------------------------------
# Booleanos: OR, AND (implícito), NOT / -término, "frase", prefijo*, paréntesis y NEAR(a b, n)
# ---------------------------------------------------------------------------------------------
_TOK = re.compile(r'\(|\)|"[^"]+"|NEAR\([^)]*\)|[^\s()]+', re.I)


def _parsear(q):
    toks = _TOK.findall(q or "")
    pos = 0

    def ver():
        return toks[pos] if pos < len(toks) else None

    def expr():
        nonlocal pos
        ramas = [secuencia()]
        while ver() and ver().upper() == "OR":
            pos += 1
            ramas.append(secuencia())
        return ("OR", ramas) if len(ramas) > 1 else ramas[0]

    def secuencia():
        nonlocal pos
        hijos = []
        while ver() is not None and ver() != ")" and ver().upper() != "OR":
            if ver().upper() == "AND":
                pos += 1
                continue
            hijos.append(factor())
        return ("AND", hijos) if len(hijos) != 1 else hijos[0]

    def factor():
        nonlocal pos
        t = ver()
        pos += 1
        if t.upper() == "NOT":
            return ("NOT", factor())
        if t == "(":
            e = expr()
            if ver() == ")":
                pos += 1
            return e
        if t.upper().startswith("NEAR("):
            dentro = t[5:-1]
            m = re.match(r"(.*?),\s*(\d+)\s*$", dentro)
            palabras, dist = (m.group(1), int(m.group(2))) if m else (dentro, 10)
            return ("NEAR", [norm(w) for w in palabras.split()], dist)
        neg = t.startswith("-") and len(t) > 1
        t = t[1:] if neg else t
        if t.startswith('"') and t.endswith('"'):
            nodo = ("FRASE", norm(t.strip('"')))
        elif t.endswith("*"):
            nodo = ("PREF", norm(t[:-1]))
        else:
            nodo = ("PAL", norm(t))
        return ("NOT", nodo) if neg else nodo

    if not toks:
        return ("AND", [])
    return expr()


def _palabras(h):
    return re.findall(r"[a-z0-9ñ]+", h)


def _evalua(n, h, pal, conj):
    tipo = n[0]
    if tipo == "AND":
        return all(_evalua(x, h, pal, conj) for x in n[1])
    if tipo == "OR":
        return any(_evalua(x, h, pal, conj) for x in n[1])
    if tipo == "NOT":
        return not _evalua(n[1], h, pal, conj)
    if tipo == "PAL":
        return n[1] in conj if " " not in n[1] and "-" not in n[1] else (" " + n[1] + " ") in (" " + h + " ")
    if tipo == "PREF":
        return any(w.startswith(n[1]) for w in conj) if " " not in n[1] else n[1] in h
    if tipo == "FRASE":
        return re.search(r"(?<![a-z0-9])" + re.escape(n[1]) + r"(?![a-z0-9])", h) is not None
    if tipo == "NEAR":
        posiciones = [[i for i, w in enumerate(pal) if w.startswith(t.rstrip("*"))] for t in n[1]]
        if any(not p for p in posiciones):
            return False
        return any(max(abs(a - b) for b in [min(p, key=lambda x: abs(x - a)) for p in posiciones[1:]] or [0]) <= n[2] for a in posiciones[0])
    return False


def _terminos_positivos(n, acc=None):
    acc = [] if acc is None else acc
    if n[0] in ("AND", "OR"):
        for x in n[1]:
            _terminos_positivos(x, acc)
    elif n[0] in ("PAL", "PREF", "FRASE"):
        acc.append(n)
    elif n[0] == "NEAR":
        acc.extend(("PREF", t.rstrip("*")) for t in n[1])
    return acc


def coincide(consulta, texto):
    """True si el texto cumple la consulta booleana (para pruebas y para La Imprenta)."""
    h = norm(texto)
    pal = _palabras(h)
    return _evalua(_parsear(consulta), h, pal, set(pal))


# ---------------------------------------------------------------------------------------------
# Del contexto (texto del precepto + reclamaciones) a la consulta booleana
# ---------------------------------------------------------------------------------------------
def conceptos_del_contexto(texto, reclamaciones="", titulo=""):
    t, r = norm(texto + " " + titulo), norm(reclamaciones)
    puntos = {}
    for c, (disp, _) in TESAURO.items():
        p = sum(2 * t.count(norm(d)) + r.count(norm(d)) for d in disp)
        if p:
            puntos[c] = p * GENERICOS.get(c, 1.0)
    return [c for c, _ in sorted(puntos.items(), key=lambda x: -x[1])]


def _grupo(c):
    terms = []
    for x in TESAURO[c][1]:
        x = x.strip()
        terms.append('"' + x + '"' if " " in x else x)
    return "(" + " OR ".join(dict.fromkeys(terms)) + ")"


def consultas_desde_contexto(texto, reclamaciones="", titulo="", max_conceptos=4):
    """Devuelve consultas de más precisa a más amplia, y los conceptos detectados."""
    cs = conceptos_del_contexto(texto, reclamaciones, titulo)[:max_conceptos]
    if not cs:
        return [], cs
    qs = []
    if len(cs) >= 2:
        qs.append(_grupo(cs[0]) + " AND (" + " OR ".join(_grupo(c) for c in cs[1:]) + ")")
        qs.append(" AND ".join(_grupo(c) for c in cs[:2]))
    qs.append(" OR ".join(_grupo(c) for c in cs))
    return list(dict.fromkeys(qs)), cs


# ---------------------------------------------------------------------------------------------
# Cerebro filosófico: cartucho FTS5 o bloques de la biblioteca web
# ---------------------------------------------------------------------------------------------
def _bloques_web():
    rutas = []
    for gz in sorted(glob.glob(os.path.join(RAIZ, "assets", "db", "bloques_adb", "bloque_*.sqlite.gz"))):
        destino = os.path.join(CACHE, os.path.basename(gz)[:-3])
        if not os.path.exists(destino) or os.path.getmtime(destino) < os.path.getmtime(gz):
            os.makedirs(CACHE, exist_ok=True)
            with gzip.open(gz, "rb") as fi, open(destino + ".tmp", "wb") as fo:
                shutil.copyfileobj(fi, fo)
            os.replace(destino + ".tmp", destino)
        rutas.append(destino)
    if not rutas and os.path.exists(os.path.join(RAIZ, "assets", "db", "bloque_001.sqlite")):
        rutas.append(os.path.join(RAIZ, "assets", "db", "bloque_001.sqlite"))
    return rutas


class Cerebro:
    """Acceso de solo lectura (mode=ro, query_only) a los párrafos del cerebro filosófico."""

    def __init__(self, ruta=None):
        ruta = ruta or os.environ.get("CEREBRO_FILOSOFICO", "")
        self.rutas = [ruta] if ruta else _bloques_web()
        if not self.rutas:
            raise FileNotFoundError("No encuentro el cerebro filosófico (ni cartucho ni bloques en assets/db).")
        self._filas = None
        self.fts = False
        if len(self.rutas) == 1:
            with self._abrir(self.rutas[0]) as cn:
                self.fts = bool(cn.execute("SELECT 1 FROM sqlite_master WHERE name='corpus_fts'").fetchone())

    @staticmethod
    def _abrir(ruta):
        cn = sqlite3.connect("file:" + ruta + "?mode=ro", uri=True)
        cn.execute("PRAGMA query_only=ON")
        return cn

    @staticmethod
    def _columnas(cn):
        cols = {r[1] for r in cn.execute("PRAGMA table_info(corpus_doctrinal)")}
        c = lambda *ns: next((n for n in ns if n in cols), "NULL")
        return (f"id, {c('autor_real', 'autor')}, {c('titulo_real', 'titulo')}, {c('cap_real', 'capitulo')}, contenido, "
                f"{c('sha256_fragmento')}, {c('uso_permitido')}, {c('licencia')}, {c('cita')}, {c('idioma')}, {c('anno')}")

    def filas(self):
        """Todos los párrafos normalizados (se cargan una vez; ~54.000 en la biblioteca web)."""
        if self._filas is None:
            self._filas = []
            for r in self.rutas:
                with self._abrir(r) as cn:
                    for f in cn.execute("SELECT " + self._columnas(cn) + " FROM corpus_doctrinal"):
                        txt = limpiar(f[4])
                        if len(txt) < 80:
                            continue
                        h = norm(txt)
                        pal = _palabras(h)
                        self._filas.append((f, txt, h, pal, set(pal)))
        return self._filas


def limpiar(t):
    t = re.sub(r"<[^>]{1,120}>", " ", str(t or ""))
    t = re.sub(r"\*\*([^*]+)\*\*|\*([^*]+)\*", lambda m: m.group(1) or m.group(2), t)
    return re.sub(r"\s+", " ", t).strip()


# ---------------------------------------------------------------------------------------------
# Búsqueda, puntuación y formato de las citas
# ---------------------------------------------------------------------------------------------
def _puntua(nodo, h, pal):
    pos = _terminos_positivos(nodo)
    n = len(pal) or 1
    distintos, tf = 0, 0
    for t in pos:
        if t[0] == "PAL":
            k = pal.count(t[1])
        elif t[0] == "PREF":
            k = sum(1 for w in pal if w.startswith(t[1]))
        else:
            k = h.count(t[1])
        if k:
            distintos += 1
            tf += k
    largo = 1.0 if 40 <= n <= 320 else (0.6 if n < 40 else 0.8)
    return (distintos * 3 + math.log1p(tf) * 2) * largo


def _recorte(txt, uso, h_terms):
    """Extensión según uso_permitido: íntegra (hasta ~1.100 caracteres en frase completa) o fragmento breve (art. 32.1 TRLPI)."""
    maximo = 1100 if uso in ("integra", "licencia", "", None) else 320
    if len(txt) <= maximo:
        return txt
    h = norm(txt)
    ini = min([h.find(t) for t in h_terms if h.find(t) >= 0] or [0])
    a = max(0, txt.rfind(". ", 0, max(0, ini - maximo // 3)) + 2) if ini > maximo // 2 else 0
    trozo = txt[a:a + maximo]
    fin = max(trozo.rfind(". "), trozo.rfind("? "), trozo.rfind("! "))
    trozo = trozo[:fin + 1] if fin > maximo * 0.5 else trozo.rsplit(" ", 1)[0] + "…"
    return ("…" if a else "") + trozo


def usadas(excepto_precepto=None):
    if not os.path.exists(CITAS_CSV):
        return set()
    with open(CITAS_CSV, encoding="utf-8") as f:
        return {r["sha256_chunk"] for r in csv.DictReader(f) if r.get("precepto") != excepto_precepto}


def anotar(precepto, citas):
    nuevo = not os.path.exists(CITAS_CSV)
    with open(CITAS_CSV, "a", encoding="utf-8", newline="") as f:
        w = csv.writer(f)
        if nuevo:
            w.writerow(["precepto", "autor", "obra", "sha256_chunk"])
        for c in citas:
            w.writerow([precepto, c["autor"], c["obra"], c["sha256"]])


# ---------------------------------------------------------------------------------------------
# Filtro de universalidad: la Sinstitución argumenta para la realidad española con principios de
# alcance general. Se degradan (y por debajo de un umbral se descartan) los párrafos que:
#   · se anclan en reivindicaciones o lugares de otros países (localismo ajeno);
#   · son arenga, consigna o propaganda (exclamaciones, vocativos, «¡abajo!», «long live»);
#   · apoyan el argumento en cifras que no podemos verificar (porcentajes, cantidades, fechas);
#   · son relato o anécdota en primera persona, no tesis.
# Se favorecen los enunciados generales sobre el ser humano, la sociedad, el poder o la ley.
# ---------------------------------------------------------------------------------------------
AJENOS = set("""america american americans yankee yankees chicago york boston philadelphia illinois pennsylvania massachusetts california
washington ohio colorado idaho haymarket pinkerton pinkertons britain british england english englishmen london scotland scottish ireland
irish dublin wales welsh russia russian russians moscow petersburg tsar tsars czar czars tsarist siberia cossack cossacks ukraine
france french frenchmen paris germany german germans berlin prussia prussian bavaria italy italian italians rome naples sicily
austria austrian vienna hungary hungarian japan japanese tokyo china chinese india indian mexico mexican cuba cuban argentina
argentine brazil canada australia dollar dollars cents shilling shillings sterling rouble roubles ruble rubles francs lire yen
congressman congressmen democrats republicans iww afl tammany negro negroes kaiser mikado
norteamerica norteamericano norteamericanos estadounidense yanqui inglaterra ingles ingleses londres rusia ruso rusos moscu zar
francia frances franceses alemania aleman alemanes italia italiano italianos japon japones mexico mexicano argentina argentino
uruguay uruguayo paraguay paraguayo asuncion montevideo bolivia chile chileno peru cubano dolares""".split())
PROPIOS = set("espana espanol espanoles espanola spain spanish iberia iberian peninsula madrid barcelona andalucia cataluna".split())
VOCATIVOS = re.compile(r"\b(comrades?|fellow[- ]workers?|brothers and sisters|workers of the world|down with|long live|hurrah|"
                       r"camaradas?|companeros|hermanos|proletarios de todos|abajo (el|la|los|las)|viva (la|el)|muera)\b")
UNIVERSALES = set("""mankind humanity humankind human humans man men society societies every everyone nobody whoever always never
nature natural justice injustice liberty freedom right rights authority power law laws property individual individuals
humanidad humano humanos hombre hombres sociedad todo toda todos todas nadie siempre nunca naturaleza justicia injusticia
derecho derechos autoridad poder propiedad individuo individuos""".split())


def universalidad(txt, h=None, pal=None, obra="", noticia=False):
    """Factor 0–1,3 que multiplica la puntuación, y motivos de degradación (para depurar con --motivos).
    `obra` (título y capítulo) delata textos de circunstancia: «Women Workers of Chicago», «Speech to the IWW»…
    Con noticia=True (hemeroteca) solo cuentan el localismo ajeno y la arenga: las cifras de una noticia se
    contrastan con otros medios, y el bonus de universalidad no aplica a la crónica."""
    h = h if h is not None else norm(txt)
    pal = pal if pal is not None else _palabras(h)
    n = len(pal) or 1
    conj = set(pal)
    motivos, f = [], 1.0
    ajenos = conj & AJENOS
    if ajenos and not (conj & PROPIOS):
        f *= max(0.15, 1 - 0.3 * len(ajenos))
        motivos.append("localismo:" + ",".join(sorted(ajenos)[:4]))
    ho = norm(obra)
    local_obra = set(_palabras(ho)) & AJENOS | ({"iww"} if "workers of the world" in ho else set())
    if re.search(r"\b(speech|speeches|address|convention|discurso|mitin)\b", ho):
        f *= 0.8
        motivos.append("discurso")
    if local_obra:
        f *= 0.6
        motivos.append("obra_local:" + ",".join(sorted(local_obra)[:3]))
    excl = txt.count("!") + txt.count("¡")
    voc = len(VOCATIVOS.findall(h))
    if excl or voc:
        f *= max(0.15, 1 - 0.2 * excl - 0.35 * voc)
        motivos.append(f"arenga:{excl}!/{voc}voc")
    if noticia:
        return min(f, 1.0), motivos
    cifras = len(re.findall(r"\b\d[\d.,]*\b", txt)) + 2 * len(re.findall(r"%|per cent|percent|por ciento", h))
    cifras += sum(1 for w in pal if w in ("million", "millions", "thousand", "thousands", "millones", "miles"))
    if cifras:
        f *= max(0.25, 1 - 0.15 * cifras)
        motivos.append(f"cifras:{cifras}")
    yo = sum(1 for w in pal if w in ("i", "me", "my", "yo", "mi"))
    if yo / n > 0.025 and yo >= 3:
        f *= 0.6
        motivos.append("relato")
    u = len(conj & UNIVERSALES)
    f *= 1 + min(0.3, 0.05 * u)
    return min(f, 1.3), motivos


UMBRAL_UNIVERSAL = 0.45


def _puntua_conceptos(grupos, h, pal):
    """Peso decreciente por orden de importancia del concepto (3, 2, 1.5, 1…): manda el concepto principal."""
    s, n = 0.0, len(pal) or 1
    pesos = [4.0, 1.5, 1.0, 0.7]
    for i, g in enumerate(grupos):
        k = 0
        for t in _terminos_positivos(g):
            k += pal.count(t[1]) if t[0] == "PAL" else (sum(1 for w in pal if w.startswith(t[1])) if t[0] == "PREF" else h.count(t[1]))
        if k:
            w = pesos[i] if i < len(pesos) else 0.5
            s += w + w * 1.5 * math.log1p(k * 100.0 / n)
    largo = 1.0 if 40 <= n <= 320 else (0.6 if n < 40 else 0.8)
    return s * largo


def buscar(consulta, cerebro=None, n=6, max_por_autor=2, excluir=(), idioma=None, conceptos=None, universal=True):
    """universal=True aplica el filtro de universalidad (realidad española, sin arenga ni cifras sin verificar)."""
    cerebro = cerebro or Cerebro()
    nodo = _parsear(consulta)
    terms = [t[1] for t in _terminos_positivos(nodo)]
    grupos = [_parsear(_grupo(c)) for c in (conceptos or []) if c in TESAURO]
    cand = []
    for f, txt, h, pal, conj in cerebro.filas():
        if f[5] in excluir or (idioma and (f[9] or "") != idioma):
            continue
        if _evalua(nodo, h, pal, conj):
            s = _puntua_conceptos(grupos, h, pal) if grupos else _puntua(nodo, h, pal)
            if universal:
                fu, _ = universalidad(txt, h, pal, f"{f[2] or ''} {f[3] or ''}")
                if fu < UMBRAL_UNIVERSAL:
                    continue
                s *= fu
            cand.append((s, f, txt))
    cand.sort(key=lambda x: -x[0])
    out, por_autor, por_obra, vistos = [], {}, set(), set()
    for s, f, txt in cand:
        autor, obra = f[1] or "Anónimo", f[2] or "Sin título"
        huella = norm(txt)[:160]  # el mismo pasaje puede estar en dos obras (antologías)
        if obra in por_obra or huella in vistos or por_autor.get(autor, 0) >= max_por_autor:
            continue
        vistos.add(huella)
        por_obra.add(obra)
        por_autor[autor] = por_autor.get(autor, 0) + 1
        out.append({"autor": autor, "obra": obra, "capitulo": f[3] or "", "folio": f[0], "sha256": f[5] or "",
                    "uso_permitido": f[6] or "integra", "licencia": f[7] or "", "referencia": f[8] or "", "idioma": f[9] or "",
                    "anno": f[10] or "", "texto": _recorte(txt, f[6], terms), "puntuacion": round(s, 2)})
        if len(out) >= n:
            break
    return out, len(cand)


def texto_precepto(uid):
    """Texto oficial desde engine/texto_boe_ce.json (claves PREAMBULO, ART_001…). Admite ART_47 o ART_047."""
    if not os.path.exists(TEXTO_CE):
        return ""
    d = json.load(open(TEXTO_CE, encoding="utf-8"))
    m = re.match(r"ART_0*(\d+)$", uid or "")
    return d.get(f"ART_{int(m.group(1)):03d}" if m else uid, "") or ""


def citas_para_precepto(uid, titulo="", texto="", reclamaciones="", n=6, cerebro=None, evitar_repetidas=True, universal=True):
    """Construye la consulta desde el contexto, busca y devuelve (citas, consulta_usada, conceptos)."""
    texto = texto or texto_precepto(uid)
    if not reclamaciones:
        try:
            sys.path.insert(0, AQUI)
            from reclamaciones_minimos import obtener_reclamaciones_exactas
            reclamaciones = obtener_reclamaciones_exactas(uid, titulo)
        except Exception:
            reclamaciones = ""
    qs, conceptos = consultas_desde_contexto(texto, reclamaciones, titulo)
    excl = usadas(excepto_precepto=uid) if evitar_repetidas else set()
    cerebro = cerebro or Cerebro()
    mejor = ([], "", conceptos)
    for q in qs:  # de la más precisa a la más amplia, hasta reunir citas suficientes
        citas, total = buscar(q, cerebro, n=n, excluir=excl, conceptos=conceptos, universal=universal)
        if len(citas) > len(mejor[0]):
            mejor = (citas, q, conceptos)
        if len(citas) >= n:
            break
    return mejor


def formatear_para_prompt(citas, consulta=""):
    if not citas:
        return "SIN CITAS VERIFICADAS EN EL CEREBRO FILOSÓFICO para este precepto: la doctrina va en referencia indirecta y sin comillas (§1.4.e)."
    lineas = [f"CITAS LITERALES VERIFICADAS DEL CEREBRO FILOSÓFICO (consulta: {consulta})",
              "Úsalas literalmente, entre comillas latinas, con autor, obra y sección; respeta uso_permitido. No inventes otras citas textuales.",
              "Son principios de alcance universal: aplícalos a la realidad española. No traslades reivindicaciones ni contextos de otros países, "
              "no conviertas la cita en consigna ni en arenga, y no la uses como dato empírico (los datos van en el bloque IV con fuente oficial).",
              "Si una cita no sostiene el argumento del precepto con rigor, no la uses."]
    for i, c in enumerate(citas, 1):
        lineas.append(f"[{i}] «{c['texto']}» — {c['autor']}, {c['obra']}" + (f" ({c['anno']})" if c["anno"] else "") +
                      (f", {c['capitulo']}" if c["capitulo"] else "") + f", folio {c['folio']}. uso_permitido: {c['uso_permitido']}. sha256: {c['sha256'][:16]}")
    return "\n".join(lineas)


# ---------------------------------------------------------------------------------------------
# Hemeroteca (cartucho RSS): actualidad veraz, contrastada y verificable
# ---------------------------------------------------------------------------------------------
# Las noticias limpias que guarda la hemeroteca (tools/hemeroteca_rss.py, últimos 30 días) apoyan el
# argumentario con hechos de actualidad. Solo se entregan al modelo las CONTRASTADAS: el mismo hecho
# contado por al menos dos medios distintos en días próximos. Cada una sale con medio, fecha, enlace y
# SHA-256 del texto guardado, para que cualquiera pueda verificarla. Solo prensa en castellano y sobre
# la realidad española (mismo filtro de localismo y arenga que las citas).
HEMEROTECA_WEB = "https" + "://" + "nosaverguenzan.org" + "/assets/rss/hemeroteca.json"
ES_FRECUENTES = set("el la los las de del que y en un una por con para se su al lo como mas pero sus le ya o este esta son entre cuando todo esta han sobre tambien".split())


def _parece_castellano(h):
    pal = _palabras(h[:1500])
    return len(pal) > 8 and sum(1 for w in pal if w in ES_FRECUENTES) / len(pal) > 0.18


class Hemeroteca:
    """Noticias de la hemeroteca: archivo local (variable HEMEROTECA o --hemeroteca), copia en .cache, o la publicada."""

    def __init__(self, ruta=None):
        self.ruta = ruta or os.environ.get("HEMEROTECA", "")
        self._arts = None

    def _cargar(self):
        cache = os.path.join(CACHE, "hemeroteca.json")
        if self.ruta:
            return json.load(open(self.ruta, encoding="utf-8"))
        if not os.path.exists(cache) or time.time() - os.path.getmtime(cache) > 3 * 3600:
            try:
                os.makedirs(CACHE, exist_ok=True)
                with urllib.request.urlopen(urllib.request.Request(HEMEROTECA_WEB, headers={"User-Agent": "LaSinstitucion/2"}), timeout=30) as r:
                    open(cache + ".tmp", "wb").write(r.read())
                os.replace(cache + ".tmp", cache)
            except Exception as e:
                print(f"[aviso] no pude descargar la hemeroteca ({e}); uso la copia local si existe", file=sys.stderr)
        return json.load(open(cache, encoding="utf-8")) if os.path.exists(cache) else {"articulos": []}

    def articulos(self):
        if self._arts is None:
            d = self._cargar()
            self._arts = []
            for a in (d.get("articulos", d) if isinstance(d, dict) else d):
                txt = limpiar(a.get("fullTxt") or a.get("texto") or "")
                tit = limpiar(a.get("titulo", ""))
                h = norm(tit + " " + txt)
                if len(txt) < 120 or not _parece_castellano(h):
                    continue
                pal = _palabras(h)
                firma = {w for w in _palabras(norm(tit + " " + txt[:400])) if len(w) >= 5 and w not in STOP}
                sha = a.get("sha256") or hashlib.sha256(txt.encode("utf-8")).hexdigest()
                self._arts.append((a, tit, txt, h, pal, set(pal), firma, sha))
        return self._arts


def _contrastes(art, todos, dias=7):
    """Noticias de OTROS medios que cuentan el mismo hecho: comparten ≥4 palabras significativas y ≥20 % de la firma."""
    a, firma, ts = art[0], art[6], int(art[0].get("ts") or 0)
    out = []
    for b in todos:
        if b is art or (b[0].get("medio") or "") == (a.get("medio") or ""):
            continue
        if ts and abs(int(b[0].get("ts") or 0) - ts) > dias * 86400000:
            continue
        comun = firma & b[6]
        if len(comun) >= 4 and len(comun) / (len(firma | b[6]) or 1) >= 0.2:
            out.append(b)
    return out


def _ficha(art, contr=()):
    a = art[0]
    ts = int(a.get("ts") or 0)
    return {"medio": a.get("medio", ""), "titulo": art[1], "fecha": time.strftime("%Y-%m-%d", time.gmtime(ts / 1000)) if ts else "",
            "enlace": a.get("link", ""), "sha256": art[7], "texto": art[2][:600] + ("…" if len(art[2]) > 600 else ""),
            "contrastada_con": [{"medio": b[0].get("medio", ""), "titulo": b[1], "enlace": b[0].get("link", "")} for b in contr]}


def buscar_noticias(consulta, hemeroteca=None, n=4, conceptos=None, solo_contrastadas=True):
    """Noticias que cumplen la consulta booleana, sin arenga ni localismo ajeno; por defecto solo las contrastadas."""
    hemeroteca = hemeroteca or Hemeroteca()
    todos = hemeroteca.articulos()
    nodo = _parsear(consulta)
    grupos = [_parsear(_grupo(c)) for c in (conceptos or []) if c in TESAURO]
    cand = []
    for art in todos:
        a, tit, txt, h, pal, conj = art[:6]
        if not _evalua(nodo, h, pal, conj):
            continue
        fu, _ = universalidad(txt, h, pal, tit, noticia=True)
        if fu < UMBRAL_UNIVERSAL:
            continue
        s = (_puntua_conceptos(grupos, h, pal) if grupos else _puntua(nodo, h, pal)) * fu
        cand.append((s, art))
    cand.sort(key=lambda x: -x[0])
    out, hechos = [], []
    for s, art in cand:
        if any(art in grupo for grupo in hechos):  # el mismo hecho ya está entre los elegidos
            continue
        contr = _contrastes(art, todos)
        if solo_contrastadas and not contr:
            continue
        hechos.append([art] + contr)
        out.append(_ficha(art, contr))
        if len(out) >= n:
            break
    return out, len(cand)


def noticias_para_precepto(uid, titulo="", texto="", reclamaciones="", n=4, hemeroteca=None, solo_contrastadas=True):
    texto = texto or texto_precepto(uid)
    if not reclamaciones:
        try:
            sys.path.insert(0, AQUI)
            from reclamaciones_minimos import obtener_reclamaciones_exactas
            reclamaciones = obtener_reclamaciones_exactas(uid, titulo)
        except Exception:
            reclamaciones = ""
    qs, conceptos = consultas_desde_contexto(texto, reclamaciones, titulo)
    hemeroteca = hemeroteca or Hemeroteca()
    mejor = ([], "", conceptos)
    for q in qs:
        nots, total = buscar_noticias(q, hemeroteca, n=n, conceptos=conceptos, solo_contrastadas=solo_contrastadas)
        if len(nots) > len(mejor[0]):
            mejor = (nots, q, conceptos)
        if len(nots) >= n:
            break
    return mejor


def legislacion_para_precepto(consultas, n=6):
    """Cerebro legislativo (cartucho legal, en preparación): si existe CEREBRO_LEGAL, misma búsqueda booleana.
    Las normas no pasan por el filtro de universalidad: se buscan todas las que alcance la consulta."""
    ruta = os.environ.get("CEREBRO_LEGAL", "")
    if not ruta or not os.path.exists(ruta):
        return [], ""
    legal = Cerebro(ruta)
    for q in consultas:
        normas, total = buscar(q, legal, n=n, max_por_autor=n, universal=False)
        if normas:
            return normas, q
    return [], ""


def formatear_noticias_para_prompt(noticias, consulta=""):
    if not noticias:
        return "SIN ACTUALIDAD CONTRASTADA EN LA HEMEROTECA para este precepto: no menciones hechos de actualidad que no puedas verificar."
    lineas = [f"ACTUALIDAD CONTRASTADA DE LA HEMEROTECA (últimos 30 días; consulta: {consulta})",
              "Cada hecho lo cuentan al menos dos medios distintos. Úsalo como hecho de actualidad citando medio, fecha y enlace; "
              "no es estadística oficial: las cifras que no consten en fuente oficial llevan [SIN DATO VERIFICADO]. "
              "Usa solo lo que coincide en los medios contrastados; lo que solo afirme uno de ellos no es un hecho verificado."]
    for i, x in enumerate(noticias, 1):
        otros = "; ".join(f"{c['medio']} ({c['enlace']})" for c in x["contrastada_con"]) or "sin contrastar"
        lineas.append(f"[N{i}] {x['medio']}, «{x['titulo']}», {x['fecha']}, {x['enlace']} (sha256 {x['sha256'][:16]}). "
                      f"Contrastada con: {otros}.\n     Extracto: {x['texto']}")
    return "\n".join(lineas)


def main():
    ap = argparse.ArgumentParser(description="Consulta booleana del cerebro filosófico (La Sinstitución).")
    ap.add_argument("-q", "--consulta", help="consulta booleana: AND, OR, NOT, -término, \"frase\", prefijo*, paréntesis, NEAR(a b, n)")
    ap.add_argument("--precepto", help="PREAMBULO, ART_47, DA_1…: construye la consulta desde el texto y las reclamaciones")
    ap.add_argument("--titulo", default="")
    ap.add_argument("-n", type=int, default=6)
    ap.add_argument("--idioma", help="solo textos en este idioma (es, en…)")
    ap.add_argument("--cerebro", help="ruta a un cartucho .sqlite (si no, la biblioteca web del repositorio)")
    ap.add_argument("--anotar", action="store_true", help="registrar las citas en citas_usadas.csv")
    ap.add_argument("--json", action="store_true")
    ap.add_argument("--sin-filtro", action="store_true", help="no aplicar el filtro de universalidad")
    ap.add_argument("--noticias", action="store_true", help="buscar también actualidad contrastada en la hemeroteca RSS")
    ap.add_argument("--hemeroteca", help="ruta a un hemeroteca.json (si no, la copia en .cache o la publicada en la web)")
    ap.add_argument("--sin-contrastar", action="store_true", help="con --noticias, mostrar también las noticias de un solo medio")
    ap.add_argument("--motivos", action="store_true", help="mostrar qué párrafos descarta o degrada el filtro de universalidad")
    a = ap.parse_args()
    cerebro = Cerebro(a.cerebro)
    if a.precepto:
        citas, consulta, conceptos = citas_para_precepto(a.precepto, a.titulo, n=a.n, cerebro=cerebro, universal=not a.sin_filtro)
        info = f"Conceptos detectados: {', '.join(conceptos) or '—'}"
    elif a.consulta:
        citas, total = buscar(a.consulta, cerebro, n=a.n, idioma=a.idioma, universal=not a.sin_filtro)
        consulta, info = a.consulta, f"Párrafos que cumplen la consulta: {total}"
    else:
        ap.error("indica --precepto o -q")
    if a.anotar and a.precepto:
        anotar(a.precepto, citas)
    if a.json:
        print(json.dumps({"consulta": consulta, "citas": citas}, ensure_ascii=False, indent=1))
    else:
        print(info)
        print(formatear_para_prompt(citas, consulta))
    if a.noticias:
        hem = Hemeroteca(a.hemeroteca)
        if a.precepto:
            nots, qn, _ = noticias_para_precepto(a.precepto, a.titulo, hemeroteca=hem, solo_contrastadas=not a.sin_contrastar)
        else:
            nots, _ = buscar_noticias(consulta, hem, solo_contrastadas=not a.sin_contrastar)
            qn = consulta
        if a.json:
            print(json.dumps({"consulta": qn, "noticias": nots}, ensure_ascii=False, indent=1))
        else:
            print()
            print(formatear_noticias_para_prompt(nots, qn))
    if a.motivos:
        nodo = _parsear(consulta)
        fuera = [(universalidad(t, h, p, f"{f[2] or ''} {f[3] or ''}"), f) for f, t, h, p, c in cerebro.filas() if _evalua(nodo, h, p, c)]
        fuera = [(fu, m, f) for (fu, m), f in fuera if m]
        print(f"\nFiltro de universalidad: {sum(1 for x in fuera if x[0] < UMBRAL_UNIVERSAL)} descartados, "
              f"{sum(1 for x in fuera if x[0] >= UMBRAL_UNIVERSAL)} degradados. Ejemplos:")
        for fu, m, f in sorted(fuera, key=lambda x: x[0])[:12]:
            print(f"  {fu:.2f} {' '.join(m)} — {f[1]}, {f[2]} (folio {f[0]})")


if __name__ == "__main__":
    main()
