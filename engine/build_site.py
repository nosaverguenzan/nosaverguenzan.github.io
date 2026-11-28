import json
from pathlib import Path
from engine.normalizer import calcular_sha256

BASE = Path("constitucion/data")
DIR_CE = BASE / "constitucion"
DIR_BOE = BASE / "boe"
DIR_TC = BASE / "tc"


def _clasificar_titulo(fid: str, tipo: str) -> str:
    if tipo != "constitucion":
        return "BOE / TC Diario"
    if fid == "preambulo":
        return "Preámbulo"
    if fid.startswith("disp_"):
        return "Disposiciones"
    if fid.startswith("art_"):
        n = int(fid.split("_").pop())
        if 1 <= n <= 9:
            return "Título Preliminar"
        if 10 <= n <= 55:
            return "Título I · Derechos y Deberes"
        if 56 <= n <= 65:
            return "Título II · La Corona"
        if 66 <= n <= 96:
            return "Título III · Cortes Generales"
        if 97 <= n <= 107:
            return "Título IV · Gobierno y Administración"
        if 108 <= n <= 116:
            return "Título V · Gobierno y Cortes"
        if 117 <= n <= 127:
            return "Título VI · Poder Judicial"
        if 128 <= n <= 136:
            return "Título VII · Economía y Hacienda"
        if 137 <= n <= 158:
            return "Título VIII · Organización Territorial"
        if 159 <= n <= 165:
            return "Título IX · Tribunal Constitucional"
        if 166 <= n <= 169:
            return "Título X · Reforma Constitucional"
    return "Constitución Española"


def _vincular_novedades_a_ce(docs_novedades: list[dict]):
    for nov in docs_novedades:
        meta_nov = nov.get("ultima_interpretacion")
        if not meta_nov:
            continue
        for num in nov.get("articulos_ce_relacionados", []):
            art_file = DIR_CE / f"art_{str(num).zfill(3)}.json"
            if not art_file.exists():
                continue
            art = json.loads(art_file.read_text(encoding="utf-8"))
            hist = art.setdefault("historial_boe", [])
            if not any(h.get("boe_id") == meta_nov.get("boe_id") for h in hist):
                hist.append(meta_nov)
                art["ultima_interpretacion"] = meta_nov
                sin_hash = {k: v for k, v in art.items() if k != "sha256_ficha"}
                art["sha256_ficha"] = calcular_sha256(json.dumps(sin_hash, sort_keys=True, ensure_ascii=False))
                art_file.write_text(json.dumps(art, ensure_ascii=False, indent=2), encoding="utf-8")


def construir_sitio():
    for d in (DIR_CE, DIR_BOE, DIR_TC):
        d.mkdir(parents=True, exist_ok=True)

    novedades = []
    for carpeta in (DIR_BOE, DIR_TC):
        for f in sorted(carpeta.glob("*.json")):
            novedades.append(json.loads(f.read_text(encoding="utf-8")))

    _vincular_novedades_a_ce(novedades)

    indice = []
    bloques_md = ["# COMPENDIO DOCTRINAL — LA SINSTITUCION\n"]
    hashes = []

    for carpeta, subruta in ((DIR_CE, "data/constitucion"), (DIR_BOE, "data/boe"), (DIR_TC, "data/tc")):
        for f in sorted(carpeta.glob("*.json")):
            doc = json.loads(f.read_text(encoding="utf-8"))
            tipo = doc.get("tipo_fuente", "constitucion")
            indice.append({
                "id": doc["id"],
                "tipo": tipo,
                "bloque": _clasificar_titulo(doc["id"], tipo),
                "titulo": doc["titulo_encabezado"],
                "subtitulo": doc["subtitulo_pregunta"],
                "ruta": f"{subruta}/{f.name}",
            })
            hashes.append(doc.get("sha256_ficha", ""))
            bloques_md.append(f"## {doc['titulo_encabezado']}\n**{doc['subtitulo_pregunta']}**\n\n> {doc['cita_literal_bloque']}\n")
            for sec_txt in doc.get("secciones", {}).values():
                bloques_md.append(sec_txt + "\n")
            bloques_md.append("_______\n")

    (BASE / "search_index.json").write_text(json.dumps(indice, ensure_ascii=False, indent=2), encoding="utf-8")
    (BASE / "llms.txt").write_text("\n".join(bloques_md), encoding="utf-8")
    raiz = calcular_sha256("".join(sorted(hashes)))
    (BASE / "merkle_root.json").write_text(json.dumps({"merkle_root": raiz, "total_documentos": len(indice)}, indent=2), encoding="utf-8")
    print(f"Sitio reconstruido: {len(indice)} documentos indexados. Merkle Root: {raiz[:16]}...")


if __name__ == "__main__":
    construir_sitio()
