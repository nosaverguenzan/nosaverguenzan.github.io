# La Sinstitución

Auditoría forense crítica de la Constitución Española de 1978, precepto por precepto, apoyada en los cartuchos («cerebros») de The Anarchist Database: el filosófico ya disponible, y el legal, el económico y el activista en camino.

## Contenido

- `app.py`: servidor local (http://127.0.0.1:8000). Se arranca con `cd sinstitucion && python app.py`. Las claves de los modelos se leen de un archivo `.env` (en esta carpeta o en la raíz), que **nunca** se sube al repositorio.
- `boe_sync_db.py`, `sinstitucion.db`: sincronización y base de normativa vigilada (en desuso; la sustituirá el cartucho legal).
- `bloques_autores.py`, `reclamaciones_minimos.py`: bloques doctrinales y reclamaciones por eje (los autores y citas pasarán a salir del cerebro filosófico).
- `master_core.txt`: instrucciones de sistema que usa hoy `app.py` (Máster Prompt 1.0).
- `prompts/`: los prompts del proyecto, públicos por transparencia.

## Prompts

| Versión | Archivo | Estado |
|---|---|---|
| v2 | `prompts/EL_PROMPT_DE_SINSTITUCION_v2.pdf` | **Vigente.** Es el que carga `engine/prompts.py` y el que indica `CLAUDE.md`. |
| 1.0 | `prompts/historico/EL_PROMPT_DE_SINSTITUCION_v1.0.pdf`, `prompts/historico/master_prompt_1.0_activo.txt` | Histórico (Máster Prompt 1.0, edición de distribución). |

Pendiente: adaptar `app.py` a la estructura de la v2 (hoy sigue usando `master_core.txt`, de la 1.0).
