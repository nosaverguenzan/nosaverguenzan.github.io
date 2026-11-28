import hashlib
import re


def calcular_sha256(contenido: str) -> str:
    return hashlib.sha256(contenido.encode("utf-8")).hexdigest()


def _aplanar(valor) -> str:
    if isinstance(valor, dict):
        if "reclamacion" in valor:
            return str(valor["reclamacion"])
        return "\n\n".join(_aplanar(v) for v in valor.values() if v)
    if isinstance(valor, list):
        return "\n\n".join(_aplanar(x) for x in valor if x)
    return str(valor or "")


def normalizar_tipografia(texto) -> str:
    t = _aplanar(texto)
    t = re.sub(r"\[DATO_PENDIENTE_VERIFICACION[^\]]*\]", "", t, flags=re.IGNORECASE)
    t = re.sub(r"\[[^\]]*PENDIENTE[^\]]*\]", "", t, flags=re.IGNORECASE)
    t = re.sub(r"https?://\S+", "", t)
    t = re.sub(r"(?<!`)(Ley(?:\s+Org[áa]nica)?\s+\d+/\d{4}|Real\s+Decreto(?:-ley|\s+Legislativo)?\s+\d+/\d{4}|STC\s+\d+/\d{4}|STS\s+\d+/\d{4}|arts?\.\s*[\d.,\s]+(?:CE|CC|CP|LEC))(?!`)", r"`\1`", t)
    t = re.sub(r'"([^"\n]+)"', r"«\1»", t)
    t = re.sub(r"\*\*([^*]+)\*\*", r"\1", t)
    t = re.sub(r" {2,}", " ", t)
    return t.strip()
