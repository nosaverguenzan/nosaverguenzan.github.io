# La Sinstitución

Auditoría forense crítica de la Constitución Española de 1978, precepto por precepto, apoyada en los cartuchos («cerebros») de The Anarchist Database: el filosófico ya disponible, y el legal, el económico y el activista en camino.

## Contenido

- `app.py`: servidor local (http://127.0.0.1:8000) que redacta cada precepto con **EL PROMPT DE SINSTITUCIÓN v2**. Se arranca con `cd sinstitucion && python app.py`. Las claves de los modelos (`GROQ_API_KEY`, `OPENROUTER_API_KEY` o `GEMINI_API_KEY`) se leen de un archivo `.env` (en esta carpeta o en la raíz), que **nunca** se sube al repositorio.
- `consultar.py`: lector booleano del cerebro filosófico. Construye la consulta desde el **contexto** del precepto (su texto oficial y sus reclamaciones) y devuelve citas literales con autor, obra, capítulo, folio y SHA-256.
- `reclamaciones_minimos.py`: reclamaciones por precepto; alimentan la consulta de citas.
- `boe_sync_db.py`, `sinstitucion.db`: base de preceptos y caché de los análisis (el motor BOE está en desuso; lo sustituirá el cartucho legal).
- `bloques_autores.py`: bloques doctrinales fijos del Máster 1.0 (histórico; las citas ya salen del cerebro filosófico).
- `citas_usadas.csv`: registro de citas ya empleadas (precepto, autor, obra, sha256_chunk), para no repetirlas en otro precepto.
- `prompts/`: los prompts del proyecto, públicos por transparencia.

## Cómo elige las citas

1. Detecta los conceptos del precepto y de sus reclamaciones (vivienda, cárcel, monarquía…) con un tesauro en castellano e inglés.
2. Escribe consultas booleanas de la más precisa a la más amplia, por ejemplo `(vivienda* OR housing OR tenant*) AND (renta* OR rent* OR landlord*)`.
3. Puntúa los párrafos, como mucho uno por obra y dos por autor, y salta los ya usados en otros preceptos.
4. **Filtro de universalidad.** Las citas deben sostener el argumento para la realidad española con principios generales. Se descartan o degradan:
   - las reivindicaciones de otros países (Chicago, el zar, la IWW, dólares…);
   - la arenga, la consigna y la propaganda («¡abajo…!», «camaradas»);
   - las cifras que no podemos verificar;
   - el relato en primera persona y los discursos de circunstancia.

   Se favorecen los enunciados generales sobre el ser humano, la sociedad, el poder, la ley o la propiedad.

Ejemplos:

```
python sinstitucion/consultar.py --precepto ART_47              # citas para el artículo 47
python sinstitucion/consultar.py -q 'rent* AND landlord*' -n 8  # consulta escrita a mano
python sinstitucion/consultar.py --precepto ART_25 --motivos    # qué descarta el filtro y por qué
python sinstitucion/consultar.py --precepto ART_25 --sin-filtro # sin el filtro de universalidad
```

Desde el servidor: `/api/citas/ART_47` (citas sin llamar a ningún modelo) y `/api/citas/X?q=rent*%20AND%20landlord*`.

## Actualidad y legislación

Los tres cerebros usan el mismo lector booleano y la misma consulta construida desde el contexto del precepto.

- **Hemeroteca RSS (actualidad veraz).** Las noticias limpias de los últimos 30 días (`hemeroteca.json`: la publicada en la web, una copia en `.cache/` o la que indiques con `HEMEROTECA` / `--hemeroteca`). Solo se entregan al modelo las **contrastadas**, es decir, el mismo hecho contado por al menos dos medios distintos en días próximos. Cada una lleva medio, fecha, enlace y SHA-256. Solo cuenta la prensa en castellano sobre la realidad española, sin arenga. Desde el servidor: `/api/actualidad/ART_47` (y `?todas=true` para ver también las de un solo medio).
- **Cerebro legislativo (cartucho legal, en preparación).** Cuando exista, basta con indicar su ruta en `CEREBRO_LEGAL`: se buscarán con la misma consulta todas las normas a su alcance, sin filtro de universalidad. Mientras tanto, el texto del precepto sale de `engine/texto_boe_ce.json`.

```
python sinstitucion/consultar.py --precepto ART_47 --noticias                  # citas + actualidad contrastada
python sinstitucion/consultar.py --precepto ART_47 --noticias --sin-contrastar # ver también las de un solo medio
```

## Cómo redacta un precepto (`/api/unidad/ART_47`)

1. **Texto oficial:** sale de `sinstitucion.db` o, si no, de `engine/texto_boe_ce.json`. Si falta, el modelo marca [TEXTO NO CARGADO].
2. **Citas y actualidad:** las busca `consultar.py` (citas filtradas y noticias contrastadas).
3. **Dos mitades:**
   - encabezado y bloques I–III;
   - bloques IV–VI, «Notas de verificación» y la línea de cierre.

   El eje 2 (techo de acumulación) solo se pide en el primer precepto de cada capítulo, o de cada título sin capítulos.
4. **Guardado:** se guarda el HTML en la base (estado `VIGENTE`) y se anotan en `citas_usadas.csv` las citas que el modelo usó de verdad.

Con `?forzar=true` se vuelve a redactar aunque ya exista en caché.

## Prompts

| Versión | Archivo | Estado |
|---|---|---|
| v2 | `prompts/EL_PROMPT_DE_SINSTITUCION_v2.pdf` (texto de trabajo: `prompts/EL_PROMPT_DE_SINSTITUCION_v2.txt`) | **Vigente.** Lo usan `app.py` y `engine/prompts.py`, y lo indica `CLAUDE.md`. |
| 1.0 | `prompts/historico/EL_PROMPT_DE_SINSTITUCION_v1.0.pdf`, `prompts/historico/master_prompt_1.0_activo.txt`, `prompts/historico/master_core_1.0.txt` | Histórico (Máster Prompt 1.0). |
