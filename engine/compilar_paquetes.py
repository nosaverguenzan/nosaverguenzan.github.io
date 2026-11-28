import html
import json
import re
import unicodedata
import xml.etree.ElementTree as ET
from pathlib import Path


def reparar_unicode(txt: str) -> str:
    t = html.unescape(txt or "")
    try:
        if any(x in t for x in ("Ã", "â€", "Â")):
            t = t.encode("latin-1").decode("utf-8")
    except Exception:
        pass
    t = unicodedata.normalize("NFC", t)
    t = re.sub(r"<[^>]+>", "", t)
    t = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", t)
    t = re.sub(r"https?://\S+", "", t)
    t = re.sub(r"(\w+)-\s*\n\s*(\w+)", r"\1\2", t)
    t = re.sub(r"[ \t\r\f\v]+", " ", t)
    t = re.sub(r"\n+", " ", t).strip()
    return t


def es_texto_limpio(t: str) -> bool:
    if len(t) < 45 or "\ufffd" in t:
        return False
    raros = sum(1 for c in t if not (c.isalnum() or c in " .,;:¿?¡!«»()-\"'/áéíóúÁÉÍÓÚñÑüÜ"))
    return (raros / len(t)) < 0.03


def compilar():
    paquetes = {}
    descartados = 0
    p1 = Path("../MAPEO_CE_185_COMPLETO.xml")
    if p1.exists():
        root = ET.parse(p1).getroot()
        for prec in root.findall("precepto"):
            pid = prec.attrib.get("id", "")
            recs = []
            for r in prec.findall("rec"):
                txt = reparar_unicode(r.text or "")
                autor = reparar_unicode(r.attrib.get("autor", ""))
                obra = reparar_unicode(r.attrib.get("obra", ""))
                if not es_texto_limpio(txt) or not autor or not obra:
                    descartados += 1
                    continue
                recs.append({
                    "col": r.attrib.get("col", ""),
                    "autor": autor,
                    "obra": obra,
                    "texto": txt[:420],
                })
                if len(recs) >= 8:
                    break
            paquetes[pid] = {"titulo": reparar_unicode(prec.attrib.get("titulo", pid)), "recs": recs, "citas_md": []}

    p2 = Path("../CITAS_PAGINAS_MD_185.xml")
    if p2.exists():
        root2 = ET.parse(p2).getroot()
        for prec in root2.findall("precepto"):
            pid = prec.attrib.get("id", "")
            paquetes.setdefault(pid, {"titulo": reparar_unicode(prec.attrib.get("titulo", pid)), "recs": [], "citas_md": []})
            vistos = set()
            for c in prec.findall("cita_md"):
                autor = reparar_unicode(c.attrib.get("autor", ""))
                obra = reparar_unicode(c.attrib.get("obra", ""))
                pag = reparar_unicode(c.attrib.get("pagina", ""))
                txt = reparar_unicode(c.text or "")
                clave = (autor, obra, pag)
                if clave in vistos or not es_texto_limpio(txt) or not autor or not obra:
                    descartados += 1
                    continue
                vistos.add(clave)
                paquetes[pid]["citas_md"].append({
                    "autor": autor,
                    "obra": obra,
                    "pagina": pag,
                    "texto": txt[:420],
                })
                if len(paquetes[pid]["citas_md"]) >= 5:
                    break

    out = Path("engine/paquetes_ce.json")
    out.write_text(json.dumps(paquetes, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Compilados {len(paquetes)} preceptos limpios ({out.stat().st_size // 1024} KB). Fragmentos OCR descartados: {descartados}")


if __name__ == "__main__":
    compilar()
