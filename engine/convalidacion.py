import json
from datetime import datetime
from pathlib import Path
from urllib.parse import urlunsplit
import httpx
from engine.build_site import construir_sitio
from engine.normalizer import calcular_sha256

DIR_BOE = Path("constitucion/data/boe")


def verificar_convalidaciones():
    if not DIR_BOE.exists():
        return
    cambios = 0
    hoy = datetime.now().date()
    with httpx.Client(timeout=20.0, follow_redirects=True) as client:
        for f in sorted(DIR_BOE.glob("*.json")):
            doc = json.loads(f.read_text(encoding="utf-8"))
            meta = doc.get("ultima_interpretacion", {})
            if meta.get("estado_vigencia") != "Pendiente de convalidación":
                continue
            boe_id = meta.get("boe_id", "")
            fecha_pub = datetime.strptime(meta["fecha"], "%Y-%m-%d").date()
            dias = (hoy - fecha_pub).days
            u = urlunsplit(("https", "www.boe.es", f"/datosabiertos/api/legislacion-consolidada/id/{boe_id}/metadatos", "", ""))
            r = client.get(u, headers={"Accept": "application/xml"})
            nuevo_estado = None
            if r.status_code == 200:
                txt = r.text.lower()
                if "derogad" in txt or "no convalid" in txt:
                    nuevo_estado = "Derogado"
                elif "convalid" in txt or dias > 32:
                    nuevo_estado = "Convalidado"
            elif dias > 35:
                nuevo_estado = "Plazo 30 días vencido (verificar sumario)"
            if nuevo_estado:
                meta["estado_vigencia"] = nuevo_estado
                doc["ultima_interpretacion"] = meta
                sin_hash = {k: v for k, v in doc.items() if k != "sha256_ficha"}
                doc["sha256_ficha"] = calcular_sha256(json.dumps(sin_hash, sort_keys=True, ensure_ascii=False))
                f.write_text(json.dumps(doc, ensure_ascii=False, indent=2), encoding="utf-8")
                cambios += 1
                print(f"Actualizado {boe_id} -> {nuevo_estado}")
    if cambios:
        construir_sitio()


if __name__ == "__main__":
    verificar_convalidaciones()
