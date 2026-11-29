import time
from concurrent.futures import ThreadPoolExecutor
import json
from pathlib import Path
from urllib.parse import urlunsplit
from engine.build_site import construir_sitio
from engine.generator import _llamar_llm
from engine.normalizer import calcular_sha256, normalizar_tipografia
from engine.schemas import FichaDoctrinal, MetadatosBOE, SeccionesGoldStandard, ValidationError

META = MetadatosBOE(
    fecha="2026-05-20",
    boe_id="BOE-A-1978-31229",
    rango="Constitucion Espanola",
    titulo_norma="Constitucion Espanola (BOE-A-2026-10881)",
    url_oficial=urlunsplit(("https", "www.boe.es", "/buscar/act.php", "id=BOE-A-1978-31229", "")),
    estado_vigencia="En vigor",
    sha256_xml=calcular_sha256("BOE-A-1978-31229"),
)

PAQUETES = json.loads(Path("engine/paquetes_ce.json").read_text(encoding="utf-8")) if Path("engine/paquetes_ce.json").exists() else {}
TEXTO_BOE = json.loads(Path("engine/texto_boe_ce.json").read_text(encoding="utf-8")) if Path("engine/texto_boe_ce.json").exists() else {}
DISP = ["DISP_ADICIONAL_1", "DISP_ADICIONAL_2", "DISP_ADICIONAL_3", "DISP_ADICIONAL_4", "DISP_TRANSITORIA_1", "DISP_TRANSITORIA_2", "DISP_TRANSITORIA_3", "DISP_TRANSITORIA_4", "DISP_TRANSITORIA_5", "DISP_TRANSITORIA_6", "DISP_TRANSITORIA_7", "DISP_TRANSITORIA_8", "DISP_TRANSITORIA_9", "DISP_DEROGATORIA", "DISP_FINAL"]


def _id_precepto(n: int) -> tuple:
    if n == 0:
        return "preambulo", "PREAMBULO", "Preambulo de la Constitucion Espanola de 1978"
    if 1 <= n <= 169:
        return f"art_{str(n).zfill(3)}", f"ART_{str(n).zfill(3)}", f"articulo {n} de la Constitucion Espanola de 1978"
    did = DISP[n - 170] if 170 <= n <= 184 else f"ART_{str(n).zfill(3)}"
    return did.lower(), did, did.replace("_", " ").title()


def _buscar_clave(data: dict, prefijo: str) -> str:
    fuentes = [data] + ([data["secciones"]] if isinstance(data.get("secciones"), dict) else [])
    for d in fuentes:
        for k, v in d.items():
            if k.lower().startswith(prefijo):
                return normalizar_tipografia(v)
    return "Sin datos en esta seccion."


def _contexto_corpus(pid: str) -> str:
    paq = PAQUETES.get(pid, {})
    if not paq:
        return ""
    lineas = [f"\nPAQUETE BIBLIOGRAFICO VERIFICADO DEL CORPUS ({paq.get('titulo', pid)}):"]
    for c in paq.get("citas_md", []):
        lineas.append(f"- Cita verificada (Seccion V): {c['autor']} en «{c['obra']}» ({c['pagina']}): «{c['texto']}»")
    for r in paq.get("recs", []):
        lineas.append(f"- Eje critico ({r['autor']} en «{r['obra']}»): «{r['texto']}»")
    return "\n".join(lineas)


def _generar_uno(n: int, sobrescribir: bool = False):
    file_id, pid, nombre = _id_precepto(n)
    dest = Path("constitucion/data/constitucion") / f"{file_id}.json"
    if n in (0, 47):
        return
    if dest.exists() and not sobrescribir:
        return
    time.sleep(1.5)
    texto_oficial = TEXTO_BOE.get(pid, "")
    ctx = _contexto_corpus(pid)
    extra_168 = ""
    if n == 168:
        extra_168 = "\nESTE ES EL ARTICULO 168 CE: Despliega aqui en exclusiva el programa constituyente completo de 9 macro-ejes y los parametros materiales 2026: Enmienda a la Totalidad `REGAGE26e00100941917`, Renta Basica Universal `1.147 euros mensuales` (`13.764 euros anuales`), limite de acumulacion patrimonial `1.709.400 euros` (`100 x SMI anual`) y tope de alquiler `20 %`.\n"
    extra_168 = ""
    if n == 168:
        extra_168 = "\nESTE ES EL ARTICULO 168 CE: Despliega aqui en exclusiva el programa constituyente completo de 9 macro-ejes y los parametros materiales 2026: Enmienda a la Totalidad `REGAGE26e00100941917`, Renta Basica Universal `1.147 euros mensuales` (`13.764 euros anuales`), limite de acumulacion patrimonial `1.709.400 euros` (`100 x SMI anual`) y tope de alquiler `20 %`.\n"
    extra_168 = ""
    if n == 168:
        extra_168 = "\nESTE ES EL ARTICULO 168 CE: Despliega aqui en exclusiva el programa constituyente completo de 9 macro-ejes y los parametros materiales 2026: Enmienda a la Totalidad `REGAGE26e00100941917`, Renta Basica Universal `1.147 euros mensuales` (`13.764 euros anuales`), limite de acumulacion patrimonial `1.709.400 euros` (`100 x SMI anual`) y tope de alquiler `20 %`.\n"
    extra_168 = ""
    if n == 168:
        extra_168 = "\nESTE ES EL ARTICULO 168 CE: Despliega aqui en exclusiva el programa constituyente completo de 9 macro-ejes y los parametros materiales 2026: Enmienda a la Totalidad `REGAGE26e00100941917`, Renta Basica Universal `1.147 euros mensuales` (`13.764 euros anuales`), limite de acumulacion patrimonial `1.709.400 euros` (`100 x SMI anual`) y tope de alquiler `20 %`.\n"
    base_prompt = (
        f"Audita exhaustivamente el {nombre} bajo el MASTER PROMPT 1.0.\n"
        f"TEXTO LITERAL OFICIAL DEL BOE:\n{texto_oficial}\n\n"
        "INSTRUCCIONES CRITICAS:\n"
        "- En Seccion II contrasta obligatoriamente con articulos concretos del Codigo Civil (CC), Codigo Penal (CP) y Tratados Internacionales ratificados por Espana.\n"
        "- En Seccion V teje un ensayo filosofico humano y articulado integrando las citas verificadas adjuntas bajo Autor en «Obra» sin negritas.\n"
        "- En Seccion VI redacta 4 o 5 parrafos en primera persona plural (Reclamamos...) SIN titulos ni diccionarios.\n"
        "- Prohibido escribir [DATO_PENDIENTE_VERIFICACION] ni URLs.\n"
        "Devuelve JSON plano con las claves exactas: titulo_encabezado (lema critico directo y contundente en mayusculas que resuma la tesis critica del precepto en 8-14 palabras, SIN poner Articulo X ni Constitucion Espanola), subtitulo_pregunta, "
        "i_texto_literal_y_eficacia, ii_contradicciones_organicas, iii_jurisprudencia_control, "
        f"iv_indicadores_empiricos, v_marco_teorico_critico, vi_reclamaciones_minimos.\n{ctx}"
    )
    aviso = ""
    for intento in range(3):
        try:
            print(f"Generando {pid} con texto BOE oficial + corpus (intento {intento + 1})...", flush=True)
            data = _llamar_llm(base_prompt + aviso)
            sec = SeccionesGoldStandard(
                i_texto_literal_y_eficacia=_buscar_clave(data, "i_"),
                ii_contradicciones_organicas=_buscar_clave(data, "ii_"),
                iii_jurispridencia_control=_buscar_clave(data, "iii_"),
                iv_indicadores_empiricos=_buscar_clave(data, "iv_"),
                v_marco_teorico_critico=_buscar_clave(data, "v_"),
                vi_reclamaciones_minimos=_buscar_clave(data, "vi_"),
            )
            cita_final = texto_oficial if texto_oficial else normalizar_tipografia(data.get("cita_literal_bloque", nombre))
            ficha = FichaDoctrinal(
                id=file_id,
                tipo_fuente="constitucion",
                numero_articulo=str(n),
                titulo_encabezado=normalizar_tipografia(data.get("titulo_encabezado", nombre.title())),
                subtitulo_pregunta=normalizar_tipografia(data.get("subtitulo_pregunta", f"Analisis critico del {nombre}")),
                cita_literal_bloque=cita_final,
                ultima_interpretacion=META,
                historial_boe=[META],
                secciones=sec,
            )
            dest.write_text(ficha.to_json(), encoding="utf-8")
            print(f"{pid} guardado OK.", flush=True)
            return
        except ValidationError as err:
            aviso = f"\nVALIDACION ({err}): asegura comillas latinas, citas con '...' en Seccion V y cero URLs."
        except Exception as e:
            print(f"Error en {pid}: {e}", flush=True)


def generar_lote(desde: int = 0, hasta: int = 10, sobrescribir: bool = False):
    with ThreadPoolExecutor(max_workers=3) as ex:
        list(ex.map(lambda n: _generar_uno(n, sobrescribir), range(desde, hasta + 1)))
    construir_sitio()
