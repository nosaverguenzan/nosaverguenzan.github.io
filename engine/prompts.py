from pathlib import Path
from pypdf import PdfReader

# Prompt vigente de La Sinstitución (público, como todo el proyecto). Versiones anteriores en sinstitucion/prompts/historico/
_PDF_PROMPT = Path(__file__).resolve().parent.parent / "sinstitucion" / "prompts" / "EL_PROMPT_DE_SINSTITUCION_v2.pdf"


def cargar_prompt_unico() -> str:
    reader = PdfReader(str(_PDF_PROMPT))
    return "\n\n".join((p.extract_text() or "").strip() for p in reader.pages).strip()


SYSTEM_PROMPT_AUDITORA = cargar_prompt_unico()
