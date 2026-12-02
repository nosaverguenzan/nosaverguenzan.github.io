"""Vigía de la web publicada (nosaverguenzan.org): solo corre con PRODUCCION=1 (pruebas.yml, a diario).

Avisa si la web no responde o si la hemeroteca RSS se ha quedado vieja: el recolector corre con
continue-on-error para no frenar la publicación, así que sin este vigía un fallo pasaría desapercibido.
"""
import json, os, time, urllib.request
from datetime import datetime

import pytest

pytestmark = pytest.mark.skipif(os.environ.get("PRODUCCION") != "1", reason="solo contra la web publicada (PRODUCCION=1)")
WEB = os.environ.get("WEB_PUBLICADA", "https" + "://" + "nosaverguenzan.org").rstrip("/")


def traer(ruta):
    req = urllib.request.Request(WEB + ruta + ("&" if "?" in ruta else "?") + f"t={int(time.time())}", headers={"User-Agent": "VigiaNosAverguenzan/1"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.status, r.read()


@pytest.mark.parametrize("ruta", ["/", "/imprenta/", "/imprenta/descarga.html", "/verificacion/",
                                  "/assets/js/imprenta_bridge.js", "/assets/db/catalogo_global.json"])
def test_paginas_responden(ruta):
    status, cuerpo = traer(ruta)
    assert status == 200 and len(cuerpo) > 200


def test_hemeroteca_al_dia():
    _, cuerpo = traer("/assets/rss/hemeroteca.json")
    d = json.loads(cuerpo)
    generado = datetime.fromisoformat(d["generado"])
    horas = (datetime.now(generado.tzinfo) - generado).total_seconds() / 3600
    assert horas < 12, f"la hemeroteca no se actualiza desde hace {horas:.0f} h"
    assert len(d["articulos"]) >= 50


def test_fuentes_rss_mayoritariamente_vivas():
    _, cuerpo = traer("/assets/rss/estado_fuentes.json")
    fuentes = json.loads(cuerpo)["fuentes"]
    caidas = [f["nombre"] for f in fuentes if not f.get("ok")]
    assert len(caidas) <= len(fuentes) // 2, f"fuentes caídas: {caidas}"
