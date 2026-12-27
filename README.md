# nosaverguenzan.org

Web de la enmienda a la totalidad «Ustedes NOS AVERGÜENZAN», de La Sinstitución y de La Imprenta (The Anarchist Database en versión web). Todo el contenido y el código están en el dominio público (CC0 1.0, ver `LICENSE`), prompts incluidos.

## Cómo está organizado

| Carpeta / archivo | Qué es |
|---|---|
| `_config.yml`, `_layouts/`, `_includes/`, `_data/` | Sitio estático Jekyll. `_data/estado.yml` guarda el estado del procedimiento (registro, expediente). |
| `_posts/` | Noticias y notas de prensa (se editan con Pages CMS, configuración en `.pages.yml`). |
| `index.html`, `enmienda/`, `sumarse/`, `verificacion/`, `prensa/`, `contacto/`, `privacidad/`, `instituciones/`, `noticias/` | Páginas de la web. |
| `descargas/` | PDF oficiales de la enmienda. **No deben modificarse**: su huella SHA-256 está publicada en `/verificacion/`. |
| `imprenta/` + `assets/js/imprenta_bridge.js` | La Imprenta: biblioteca libertaria verificable por SHA-256, lectura, búsqueda y exportación a PDF, EPUB y MD. |
| `assets/db/` | Biblioteca web: `catalogo_global.json` y los bloques SQLite (el bloque 1, comprimido o no según lo que sepa hacer el navegador). Desde el 27-12-2026, sin los prólogos, biografías y notas de editores modernos de nueve obras, y sin una traducción de la que no consta el traductor; los demás párrafos conservan su número. |
| `escuchar/` + `assets/js/escuchar.js` | Escuchar: las obras en castellano de la biblioteca, para leer o escuchar con la voz del dispositivo. Las páginas las escribe `tools/escuchar_libros.py` a partir de `assets/db/`; no se editan a mano. |
| `assets/rss/fuentes.json` + `tools/hemeroteca_rss.py` | Hemeroteca RSS: GitHub Actions recoge las noticias de los últimos 30 días (sin CORS) al publicar y cada 3 horas. |
| `constitucion/`, `engine/`, `tests/` | Auditoría de la Constitución artículo por artículo y su motor (el conector del BOE se sustituirá por el cartucho legal). |
| `sinstitucion/` | Servidor local de La Sinstitución (`app.py`) y sus prompts, públicos: el vigente y el histórico. |
| `CLAUDE.md`, `llms.txt` | Instrucciones y manifiesto para asistentes de IA. |

## Publicación

El flujo `.github/workflows/deploy_web.yml` («Publicar la web») construye el sitio con Jekyll, recoge la hemeroteca RSS y lo publica en GitHub Pages en cada `push` a `main` y cada 3 horas.

## Proyecto hermano

La aplicación Android, el motor offline (`app_offline.py`) y los cartuchos están en [`nosaverguenzan/the-anarchist-database-apk`](https://github.com/nosaverguenzan/the-anarchist-database-apk).
