import html
import json
import re
import xml.etree.ElementTree as ET
from pathlib import Path


def limpiar(txt: str) -> str:
    t = html.unescape(txt or "")
    t = re.sub(r"<[^>]+>", "", t)
    t = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", t)
    t = re.sub(r"https?://\S+", "", t)
    return re.sub(r"\s+", " ", t).strip()


def compilar():
    paquetes = {}
    p1 = Path("../MAPEO_CE_185_COMPLETO.xml")
    if p1.exists():
        root = ET.parse(p1).getroot()
        for prec in root.findall("precepto"):
            pid = prec.attrib.get("id", "")
            recs = []
            for r in prec.findall("rec")[:8]:
                recs.append({
                    "col": r.attrib.get("col", ""),
                    "autor": limpiar(r.attrib.get("autor", "")),
                    "obra": limpiar(r.attrib.get("obra", "")),
                    "texto": limpiar(r.text or "")[:380],
                })
            paquetes[pid] = {"titulo": prec.attrib.get("titulo", pid), "recs": recs, "citas_md": []}

    p2 = Path("../CITAS_PAGINAS_MD_185.xml")
    if p2.exists():
        root2 = ET.parse(p2).getroot()
        for prec in root2.findall("precepto"):
            pid = prec.attrib.get("id", "")
            paquetes.setdefault(pid, {"titulo": prec.attrib.get("titulo", pid), "recs": [], "citas_md": []})
            paquetes[pid]["titulo"] = prec.attrib.get("titulo", paquetes[pid]["titulo"])
            vistos = set()
            for c in prec.findall("cita_md"):
                clave = (c.attrib.get("autor", ""), c.attrib.get("obra", ""), c.attrib.get("pagina", ""))
                if clave in vistos:
                    continue
                vistos.add(clave)
                paquetes[pid]["citas_md"].append({
                    "autor": limpiar(clave[0]),
                    "obra": limpiar(clave[1]),
                    "pagina": limpiar(clave[2]),
                    "texto": limpiar(c.text or "")[:380],
                })
                if len(paquetes[pid]["citas_md"]) >= 5:
                    break

    out = Path("engine/paquetes_ce.json")
    out.write_text(json.dumps(paquetes, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Compilados {len(paquetes)} preceptos en {out} ({out.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    compilar()
