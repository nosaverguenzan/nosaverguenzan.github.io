import json
import re
import xml.etree.ElementTree as ET
from pathlib import Path
from urllib.parse import urlunsplit
import httpx


def descargar():
    url = urlunsplit(("https", "www.boe.es", "/datosabiertos/api/legislacion-consolidada/id/BOE-A-1978-31229/texto", "", ""))
    r = httpx.get(url, headers={"Accept": "application/xml"}, timeout=30.0)
    r.raise_for_status()
    root = ET.fromstring(r.text)
    mapa = {}
    for blq in root.findall(".//bloque"):
        bid = blq.attrib.get("id", "")
        tit = blq.attrib.get("titulo", "")
        parrafos = []
        for p in blq.findall(".//p"):
            cls = p.attrib.get("class", "")
            txt = "".join(p.itertext()).strip()
            if not txt or cls == "articulo":
                continue
            parrafos.append(txt)
        if not parrafos:
            continue
        texto_oficial = "\n".join(parrafos)
        if bid == "preambulo":
            mapa["PREAMBULO"] = texto_oficial
        elif bid.startswith("a"):
            m = re.match(r"^a(\d+)$", bid)
            if m:
                mapa[f"ART_{m.group(1).zfill(3)}"] = texto_oficial
        elif bid.startswith("da"):
            m = re.match(r"^da(\d*)$", bid)
            num = m.group(1) or "1"
            mapa[f"DISP_ADICIONAL_{num}"] = texto_oficial
        elif bid.startswith("dt"):
            m = re.match(r"^dt(\d*)$", bid)
            num = m.group(1) or "1"
            mapa[f"DISP_TRANSITORIA_{num}"] = texto_oficial
        elif bid.startswith("dd"):
            mapa["DISP_DEROGATORIA"] = texto_oficial
        elif bid.startswith("df"):
            mapa["DISP_FINAL"] = texto_oficial
    out = Path("engine/texto_boe_ce.json")
    out.write_text(json.dumps(mapa, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Descargados {len(mapa)} preceptos literales del BOE en {out}")


if __name__ == "__main__":
    descargar()
