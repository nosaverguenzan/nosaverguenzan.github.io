# Instrucciones de Proyecto — La Sinstitución (`nosaverguenzan.org`)

## Objetivo
Generar y auditar los preceptos pendientes de la Constitución Española de 1978 (`1` a `169` y Disposiciones `170` a `184`) en formato JSON dentro de `constitucion/data/constitucion/`, siguiendo palabra por palabra el documento íntegro `MASTER_PROMPT_1_0.pdf` de la raíz (y `engine/prompts.py`) y el esquema Pydantic de `engine/schemas.py`.

## Archivos clave y fuentes de verdad (grounding obligatorio)
- **Prompt maestro:** `engine/prompts.py` (`SYSTEM_PROMPT_AUDITORA`, MÁSTER PROMPT 1.0).
- **Texto literal oficial del BOE:** `engine/texto_boe_ce.json` (indexado por número `0` a `184`).
- **Citas bibliográficas verificadas (corpus 18.614 obras):** `engine/paquetes_ce.json` (indexado por número `0` a `184`).
- **Texto articulado de la Enmienda a la Totalidad (`REGAGE26e00100941917`):** `engine/enmienda_168.txt` (usar EXCLUSIVAMENTE en el Artículo 168 CE).
- **Moldes Golden Standard (NO SOBRESCRIBIR NUNCA):**
  - `constitucion/data/constitucion/preambulo.json` (`n = 0`)
  - `constitucion/data/constitucion/art_047.json` (`n = 47`)

## Convención de nombres de archivo en `constitucion/data/constitucion/`
- `1` a `169` -> `art_001.json` ... `art_169.json` (con ceros a la izquierda hasta 3 dígitos).
- `170` a `184` -> `disp_01.json` ... `disp_15.json` (o el identificador definido en `engine/connectors/constitucion.py`).

## Reglas editoriales y técnicas obligatorias
1. **Protección tipográfica:** Encierra entre acentos graves (`` `...` ``) toda cita legal, sentencia o estadística oficial (`art. 10.2 CE`, `Ley 46/1977`, `STC 36/1981`, `Encuesta de Condiciones de Vida`). Cero URLs, cero hipervínculos Markdown y cero metadatos internos.
2. **Título encabezado (`titulo_encabezado`):** Lema crítico directo en MAYÚSCULAS que resuma la impugnación del precepto (sin poner "Auditoría constitucional..." ni repetir "Constitución Española de 1978").
3. **Sección V (`v_marco_teorico_critico`):** Nombrado forense estricto `Nombre Apellido en «Título completo de la obra»`, sin negritas en autores ni títulos, integrando citas verificadas de `engine/paquetes_ce.json`.
4. **Sección VI (`vi_reclamaciones_minimos`):** 4 o 5 párrafos en primera persona política plural, encabezados exclusivamente por un título descriptivo que vincule la reclamación con la cláusula impugnada, sin nombrar colectivos y sin repetir la misma palabra al inicio de cada párrafo.
5. **Densidad adaptativa:** Exhaustiva en artículos nucleares (arts. 1–55, 135, 155, 168 CE); estructural en bloqueos institucionales; concisa y sin relleno en preceptos puramente procedimentales, manteniendo siempre las 6 secciones.
6. **Validación estricta:** El JSON debe pasar `FichaDoctrinal.model_validate(...)` (`engine/schemas.py`) y `normalizar_tipografia(...)` (`engine/normalizer.py`).

## Flujo de trabajo por tandas (ej. tandas de 10-15 preceptos)
1. Leer los preceptos correspondientes de `engine/texto_boe_ce.json` y `engine/paquetes_ce.json`.
2. Redactar los JSON faltantes (saltando `0` y `47`) usando `preambulo.json` y `art_047.json` como referencia estructural.
3. Ejecutar validación, compilación del índice y subida a producción tras cada tanda:
   ```bash
   python -m engine.build_site && pytest tests/ && git add constitucion/data/ && git commit -m "Genera tanda articulos CE con Claude Code" && git pull --rebase --autostash && git push
   ```
