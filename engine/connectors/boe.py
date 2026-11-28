import re
import xml.etree.ElementTree as ET
from datetime import datetime
from urllib.parse import urlunsplit
import httpx
from engine.normalizer import calcular_sha256

RANGOS_OBJETIVO = ("Ley", "Real Decreto-ley", "Real Decreto Legislativo", "Sentencia")


def resolver_legislacion_consolidada(xml_texto: str, client: httpx.Client) -> str:
    ids = sorted(set(re.findall(r"BOE-A-\d{4}-\d+", xml_texto)))[:3]
    bloques = []
    for bid in ids:
        try:
            u = urlunsplit(("https", "www.boe.es", f"/datosabiertos/api/legislacion-consolidada/id/{bid}/metadatos", "", ""))
            r = client.get(u, headers={"Accept": "application/xml"}, timeout=15.0)
            if r.status_code != 200:
                continue
            root = ET.fromstring(r.text)
            tit = (root.findtext(".//titulo") or "").strip()
            est = (root.findtext(".//estado_consolidacion") or "").strip()
            if tit:
                bloques.append(f"- Norma consolidada afectada ({bid} · {est}): {tit}")
        except Exception:
            continue
    return "\n".join(bloques)


def obtener_novedades_boe(fecha_str: str | None = None) -> list[dict]:
    hoy = fecha_str or datetime.now().strftime("%Y%m%d")
    url_sumario = urlunsplit(("https", "www.boe.es", f"/datosabiertos/api/boe/sumario/{hoy}", "", ""))
    resultados = []
    with httpx.Client(timeout=25.0, follow_redirects=True) as client:
        r = client.get(url_sumario, headers={"Accept": "application/xml"})
        if r.status_code != 200:
            return []
        root = ET.fromstring(r.text)
        for item in root.findall(".//item"):
            ident = (item.findtext("identificador") or "").strip()
            titulo = (item.findtext("titulo") or "").strip()
            if not ident or not any(titulo.startswith(rg) or f" {rg} " in titulo for rg in RANGOS_OBJETIVO):
                continue
            rango = next((rg for rg in RANGOS_OBJETIVO if titulo.startswith(rg) or f" {rg} " in titulo), "Disposición")
            u_xml = urlunsplit(("https", "www.boe.es", f"/datosabiertos/api/legislacion-consolidada/id/{ident}", "", ""))
            rx = client.get(u_xml, headers={"Accept": "application/xml"})
            xml_bruto = rx.text if rx.status_code == 200 else titulo
            contexto_previo = resolver_legislacion_consolidada(xml_bruto, client)
            xml_podado = re.sub(r"<[^>]+>", " ", xml_bruto)
            xml_podado = re.sub(r"\s+", " ", xml_podado).strip()[:9000]
            if contexto_previo:
                xml_podado += f"\n\nLEGISLACION CONSOLIDADA MODIFICADA:\n{contexto_previo}"
            resultados.append({
                "fecha": f"{hoy[:4]}-{hoy[4:6]}-{hoy[6:8]}",
                "boe_id": ident,
                "rango": rango,
                "titulo": titulo,
                "url_oficial": urlunsplit(("https", "www.boe.es", "/buscar/doc.php", f"id={ident}", "")),
                "sha256_xml": calcular_sha256(xml_bruto),
                "xml_podado": xml_podado,
            })
    return resultados


def filtrar_sustancia_normativa(titulo: str, rango: str = "") -> bool:
    return any(rg in f"{rango} {titulo}" for rg in RANGOS_OBJETIVO) and not any(x in titulo.lower() for x in ("corrección de errores", "correccion de errores", "nombramiento", "cese", "becas", "subvenciones"))
