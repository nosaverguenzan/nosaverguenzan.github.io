import json, os, sqlite3, sys, time, hashlib

import pytest

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
for d in (RAIZ, os.path.join(RAIZ, "sinstitucion"), os.path.join(RAIZ, "tools")):
    if d not in sys.path:
        sys.path.insert(0, d)

_cwd = os.getcwd()
try:
    import app  # noqa: F401 — sinstitucion/app.py cambia de carpeta al importarse; se deshace aquí
except ImportError:
    pass
os.chdir(_cwd)

PARRAFOS = [
    # (autor, obra, capítulo, idioma, texto)
    ("Pierre-Joseph Proudhon", "What is Property?", "Chapter I", "en",
     "Property is the right to enjoy and dispose of the goods of others. Whoever holds the land by rent exacts tribute from the labour of every man who lives upon it, and no society founded upon that tribute can call itself just."),
    ("William Godwin", "Enquiry Concerning Political Justice", "Book VIII", "en",
     "Property necessarily involves influence. Mankind are but too prone to defer to those who command larger houses, and the right of every man to a dwelling is a right of justice, not of charity."),
    ("Lizzie M. Swank Holmes", "Women Workers of Chicago", "", "en",
     "In Chicago 40 per cent of the 12,000 women workers paid 3 dollars of rent a week to their landlords in the year 1886."),
    ("Agitador", "Speech to the Convention", "", "en",
     "Comrades! Down with the landlords! Long live the revolution! Rent is robbery! Tenants, rise!"),
    ("Mijaíl Bakunin", "Dios y el Estado", "I", "es",
     "La libertad del hombre consiste únicamente en esto: que obedece a las leyes naturales porque él mismo las ha reconocido como tales, y no porque le hayan sido impuestas por una voluntad extraña cualquiera."),
    ("Emma Goldman", "Prisons: A Social Crime and Failure", "", "en",
     "Society punishes the criminal it has itself produced; the prison does not reform, it degrades every human being it holds, and justice cannot be served by vengeance."),
]


def crear_cerebro(ruta):
    cn = sqlite3.connect(ruta)
    cn.execute("CREATE TABLE corpus_doctrinal(id INTEGER PRIMARY KEY, contenido TEXT, sha256_fragmento TEXT, autor TEXT, titulo TEXT, capitulo TEXT, "
               "idioma TEXT, anno INTEGER, licencia TEXT, uso_permitido TEXT, cita TEXT)")
    for i, (a, o, c, idi, t) in enumerate(PARRAFOS, 1):
        cn.execute("INSERT INTO corpus_doctrinal VALUES (?,?,?,?,?,?,?,?,?,?,?)",
                   (i, t, hashlib.sha256(t.encode()).hexdigest(), a, o, c, idi, 1900, "dominio público", "integra", f"{a}, {o}"))
    cn.commit()
    cn.close()
    return ruta


def crear_hemeroteca(ruta):
    ahora, d = int(time.time() * 1000), 86400000
    A = lambda i, medio, tit, txt, dias=0: {"ts": ahora - dias * d, "medio": medio, "autor": "R", "titulo": tit,
                                            "link": f"https://ejemplo.org/{i}", "texto": txt[:200], "fullTxt": txt, "txtv": 2}
    arts = [
        A(1, "El Salto", "El Sindicato de Inquilinas frena el desahucio de una familia en Lavapiés",
          "El Sindicato de Inquilinas de Madrid paralizó este martes el desahucio de una familia con dos menores en el barrio de Lavapiés. "
          "La vivienda pertenece a un fondo de inversión que había subido el alquiler. Decenas de vecinas se concentraron en el portal desde primera hora."),
        A(2, "Todo por Hacer", "Vecinas de Lavapiés paralizan el desahucio de una familia frente a un fondo de inversión",
          "Vecinas del barrio de Lavapiés y el Sindicato de Inquilinas consiguieron paralizar el desahucio de una familia con dos menores. "
          "El fondo de inversión propietario de la vivienda había subido el alquiler. La comisión judicial se retiró tras horas de concentración en el portal.", 1),
        A(3, "Briega", "Opinión: la especulación inmobiliaria y el alquiler",
          "Opinamos que el alquiler en las ciudades se ha convertido en un negocio de rentistas, y que la vivienda debería dejar de ser una mercancía "
          "para ser un derecho que cumpla su función social en todos los barrios de la ciudad."),
        A(4, "Freedom News", "Tenants fight evictions in London",
          "Tenants in London resisted an eviction on Tuesday as landlords raise rents across the city and the housing crisis deepens for working families."),
        A(5, "Rebelión", "En Argentina los inquilinos protestan por el alquiler",
          "En Buenos Aires, Argentina, miles de inquilinos protestaron contra la subida del alquiler y los desahucios, mientras el gobierno argentino "
          "desregula el mercado de la vivienda en todo el país."),
        A(6, "Kaosenlared", "¡Abajo los caseros! ¡Viva la lucha inquilina!",
          "¡Abajo los caseros! ¡Viva la lucha! ¡Ni un desahucio más! Compañeros, el alquiler nos roba la vida y la vivienda es nuestra. ¡A la calle! "
          "Que lo sepan todos los propietarios de la ciudad y del barrio."),
    ]
    json.dump({"generado": "", "dias": 30, "txt_version": 2, "total": len(arts), "articulos": arts}, open(ruta, "w", encoding="utf-8"), ensure_ascii=False)
    return ruta


@pytest.fixture(scope="session")
def cerebro_prueba(tmp_path_factory):
    import consultar
    return consultar.Cerebro(crear_cerebro(str(tmp_path_factory.mktemp("cerebro") / "cerebro.sqlite")))


@pytest.fixture(scope="session")
def hemeroteca_prueba(tmp_path_factory):
    import consultar
    return consultar.Hemeroteca(crear_hemeroteca(str(tmp_path_factory.mktemp("hem") / "hemeroteca.json")))
