# La Sinstitución (`nosaverguenzan.org`)

## Única especificación editorial
Sigue íntegramente y sin desviaciones **`EL_PROMPT_DE_SINSTITUCION.pdf`** ubicado en la raíz de este repositorio. No existe ningún otro prompt ni resumen alternativo.

## Archivos de trabajo y moldes Golden Standard (NO SOBRESCRIBIR)
- **Especificación única:** `EL_PROMPT_DE_SINSTITUCION.pdf` (cargado también en `engine/prompts.py`).
- **Texto literal oficial del BOE:** `engine/texto_boe_ce.json` (`0` a `184`).
- **Corpus bibliográfico verificado:** `engine/paquetes_ce.json` (`0` a `184`).
- **Enmienda a la Totalidad (`REGAGE26e00100941917`):** `engine/enmienda_168.txt` (exclusivo para `art_168.json`).
- **Moldes Golden Standard intocables:** `constitucion/data/constitucion/preambulo.json` (`0`) y `constitucion/data/constitucion/art_047.json` (`47`).

## Validación y despliegue tras cada tanda
```bash
python -m engine.build_site && pytest tests/ && git add constitucion/data/ && git commit -m "Genera tanda CE siguiendo EL_PROMPT_DE_SINSTITUCION.pdf" && git pull --rebase --autostash && git push
```
