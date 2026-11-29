import json
import os
import re
from urllib.parse import urlunsplit
import httpx
from pydantic import ValidationError
from engine.prompts import SYSTEM_PROMPT_AUDITORA
from engine.normalizer import normalizar_tipografia
from engine.schemas import FichaDoctrinal, MetadatosBOE, SeccionesGoldStandard


def _extraer_json(texto: str) -> dict:
    limpio = re.sub(r"^```(?:json)?\s*|\s*```$", "", texto.strip(), flags=re.IGNORECASE)
    ini, fin = limpio.find("{"), limpio.rfind("}")
    if ini != -1 and fin != -1:
        limpio = limpio[ini : fin + 1]
    return json.loads(limpio)


def _llamar_oai(url: str, key: str, model: str, prompt: str, client: httpx.Client) -> str:
    r = client.post(
        url,
        headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"},
        json={
            "model": model,
            "messages": [
                {"role": "system", "content": SYSTEM_PROMPT_AUDITORA},
                {"role": "user", "content": prompt},
            ],
            "temperature": 0.35,
            "max_tokens": 5500,
        },
        timeout=55.0,
    )
    r.raise_for_status()
    return r.json()["choices"][0]["message"]["content"]


def _llamar_llm(prompt: str) -> dict:
    ultimo_error = None
    with httpx.Client(timeout=55.0) as client:
        gem_key = os.getenv("GEMINI_API_KEY", "").strip()
        if gem_key:
            try:
                u_list = urlunsplit(("https", "://googleapis.com", "/v1beta/models", f"key={gem_key}", ""))
                rm = client.get(u_list, timeout=15.0)
                rm.raise_for_status()
                candidatos = [
                    m["name"]
                    for m in rm.json().get("models", [])
                    if "generateContent" in m.get("supportedGenerationMethods", [])
                    and "flash" in m["name"].lower()
                    and "image" not in m["name"].lower()
                    and "audio" not in m["name"].lower()
                ]
                for mod in candidatos[:3]:
                    try:
                        print(f"Gemini -> {mod}", flush=True)
                        u_gen = urlunsplit(("https", "://googleapis.com", f"/v1beta/{mod}:generateContent", f"key={gem_key}", ""))
                        rg = client.post(
                            u_gen,
                            json={
                                "systemInstruction": {"parts": [{"text": SYSTEM_PROMPT_AUDITORA}]},
                                "contents": [{"parts": [{"text": prompt}]}],
                                "generationConfig": {"temperature": 0.35, "maxOutputTokens": 6000},
                            },
                            timeout=55.0,
                        )
                        rg.raise_for_status()
                        txt = rg.json()["candidates"][0]["content"]["parts"][0]["text"]
                        return _extraer_json(txt)
                    except Exception as eg:
                        ultimo_error = eg
                        print(f"Fallo {mod}: {eg}", flush=True)
            except Exception as e:
                ultimo_error = e
                print(f"Fallo Gemini list: {e}", flush=True)

        groq_key = os.getenv("GROQ_API_KEY", "").strip()
        if groq_key:
            for gmod in ("llama-3.3-70b-versatile", "llama-3.1-8b-instant"):
                try:
                    print(f"Groq -> {gmod}", flush=True)
                    u_groq = urlunsplit(("https", "://groq.com", "/openai/v1/chat/completions", "", ""))
                    return _extraer_json(_llamar_oai(u_groq, groq_key, gmod, prompt, client))
                except Exception as e:
                    ultimo_error = e
                    print(f"Fallo Groq {gmod}: {e}", flush=True)

        opr_key = os.getenv("OPENROUTER_API_KEY", "").strip()
        if opr_key:
            for omod in ("google/gemma-3-27b-it:free", "meta-llama/llama-3.3-70b-instruct:free", "mistralai/mistral-small-3.1-24b-instruct:free"):
                try:
                    print(f"OpenRouter -> {omod}", flush=True)
                    u_opr = urlunsplit(("https", "openrouter.ai", "/api/v1/chat/completions", "", ""))
                    return _extraer_json(_llamar_oai(u_opr, opr_key, omod, prompt, client))
                except Exception as e:
                    ultimo_error = e
                    print(f"Fallo OpenRouter {omod}: {e}", flush=True)

    raise ultimo_error or RuntimeError("Sin API disponible")


def generar_ficha_boe(item_boe: dict) -> FichaDoctrinal:
    meta = MetadatosBOE(
        fecha=item_boe["fecha"],
        boe_id=item_boe["boe_id"],
        rango=item_boe["rango"],
        titulo_norma=item_boe["titulo"],
        url_oficial=item_boe["url_oficial"],
        estado_vigencia="Pendiente de convalidación" if item_boe["rango"] == "Real Decreto-ley" else "En vigor",
        sha256_xml=item_boe["sha256_xml"],
    )
    prompt = (
        f"Analiza esta novedad del BOE y devuelve un JSON con las claves exactas: titulo_encabezado, subtitulo_pregunta, "
        f"cita_literal_bloque, articulos_ce_relacionados, i_texto_literal_y_eficacia, ii_contradicciones_organicas, "
        f"iii_jurispridencia_control, iv_indicadores_empiricos, v_marco_teorico_critico, vi_reclamaciones_minimos.\n\n"
        f"NORMA BOE:\n{item_boe['xml_podado']}"
    )
    error_reparacion = ""
    for _ in range(2):
        try:
            data = _llamar_llm(prompt + error_reparacion)
            sec = SeccionesGoldStandard(
                i_texto_literal_y_eficacia=normalizar_tipografia(data["i_texto_literal_y_eficacia"]),
                ii_contradicciones_organicas=normalizar_tipografia(data["ii_contradicciones_organicas"]),
                iii_jurispridencia_control=normalizar_tipografia(data["iii_jurispridencia_control"]),
                iv_indicadores_empiricos=normalizar_tipografia(data["iv_indicadores_empiricos"]),
                v_marco_teorico_critico=normalizar_tipografia(data["v_marco_teorico_critico"]),
                vi_reclamaciones_minimos=normalizar_tipografia(data["vi_reclamaciones_minimos"]),
            )
            return FichaDoctrinal(
                id=item_boe["boe_id"],
                tipo_fuente="tc" if item_boe["rango"] == "Sentencia" else "boe",
                titulo_encabezado=data["titulo_encabezado"],
                subtitulo_pregunta=data["subtitulo_pregunta"],
                cita_literal_bloque=data["cita_literal_bloque"],
                ultima_interpretacion=meta,
                historial_boe=[meta],
                articulos_ce_relacionados=data.get("articulos_ce_relacionados", []),
                secciones=sec,
            )
        except ValidationError as err:
            error_reparacion = f"\nCORRIGE ESTE ERROR DE VALIDACION: {err}"
    raise RuntimeError(f"No se pudo validar la ficha: {error_reparacion}")
