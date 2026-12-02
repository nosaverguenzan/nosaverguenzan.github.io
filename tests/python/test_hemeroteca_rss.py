"""Recolector de la hemeroteca (tools/hemeroteca_rss.py): lectura de feeds y extractor de artículos."""
import os

import hemeroteca_rss as H

AQUI = os.path.dirname(os.path.abspath(__file__))

RSS = """<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:content="http://purl.org/rss/1.0/modules/content/">
<channel><title>Medio</title>
<item><title>Huelga en el metal</title><link>https://ejemplo.org/huelga</link><dc:creator>Redacción</dc:creator>
<pubDate>Tue, 01 Dec 2026 10:00:00 +0100</pubDate><content:encoded><![CDATA[<p>La asamblea convocó una <b>huelga</b> general.</p>]]></content:encoded></item>
<item><title>Sin fecha</title><guid>https://ejemplo.org/sin-fecha</guid><description>Item sin pubDate</description></item>
</channel></rss>"""

ATOM = """<feed xmlns="http://www.w3.org/2005/Atom"><title>A</title>
<entry><title>Entrada Atom</title><link rel="alternate" href="https://ejemplo.org/atom"/><updated>2026-12-01T09:00:00Z</updated>
<author><name>Colectivo</name></author><summary>Resumen de la entrada</summary></entry></feed>"""


def test_leer_rss_y_atom():
    items = H.leer_items(RSS, {"nombre": "Medio"})
    assert [i["titulo"] for i in items] == ["Huelga en el metal", "Sin fecha"]
    assert items[0]["link"] == "https://ejemplo.org/huelga" and items[0]["autor"] == "Redacción"
    assert "huelga general" in items[0]["texto"] and "<" not in items[0]["texto"]
    assert items[0]["ts"] > 0 and items[1]["link"] == "https://ejemplo.org/sin-fecha"
    atom = H.leer_items(ATOM, {"nombre": "A"})
    assert atom[0]["link"] == "https://ejemplo.org/atom" and atom[0]["autor"] == "Colectivo"


def test_extractor_quita_la_basura_de_la_web():
    htm = open(os.path.join(AQUI, "fixtures", "elsalto.html"), encoding="utf-8").read()
    txt = H.extraer_articulo(htm)
    assert "La Fiscalía pide dos años de prisión" in txt
    assert "Protestar contra un genocidio" in txt
    for basura in ("Suscríbete", "Compartir", "Lo más leído", "cookies", "Etiquetas", "Portada", "Otra noticia relacionada"):
        assert basura not in txt, basura
