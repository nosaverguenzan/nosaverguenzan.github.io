from pathlib import Path
from pypdf import PdfReader

_PDF_PROMPT = Path(__file__).resolve().parent.parent / "EL_PROMPT_DE_SINSTITUCION.pdf"


def cargar_prompt_unico() -> str:
    reader = PdfReader(str(_PDF_PROMPT))
    return "\n\n".join((p.extract_text() or "").strip() for p in reader.pages).strip()


SYSTEM_PROMPT_AUDITORA = cargar_prompt_unico()
