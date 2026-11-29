let indice = [];
let vistaRapida = false;
let docActualId = null;
let bloqueActivo = "todos";

function formatearTexto(txt) {
  return String(txt || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/`([^`]+)`/g, "<code>$1</code>");
}

function limpiarSeccion(txt) {
  return String(txt || "")
    .replace(/^(?:#+\s*)?(?:I|II|III|IV|V|VI)\.\s+[^\n]+\n+/i, "")
    .replace(/\n*_+\s*$/g, "")
    .trim();
}

function pesoOrden(id) {
  if (id === "preambulo") return 0;
  const m = id.match(/^art_(\d+)$/);
  if (m) return parseInt(id.replace("art_", ""), 10);
  if (id.startsWith("disp_adicional")) return 200;
  if (id.startsWith("disp_transitoria")) return 220;
  if (id.startsWith("disp_derogatoria")) return 240;
  if (id.startsWith("disp_final")) return 250;
  return 500;
}

function coincideBloque(item, bloque) {
  if (bloque === "todos") return true;
  if (bloque === "boe") return item.tipo !== "constitucion";
  const p = pesoOrden(item.id);
  if (bloque === "derechos") return p >= 0 && p <= 55;
  if (bloque === "instituciones") return p >= 56 && p <= 260;
  return true;
}

function etiquetaCorta(item) {
  if (item.id === "preambulo") return "Preámbulo";
  if (item.id.startsWith("art_")) return `${parseInt(item.id.replace("art_", ""), 10)}.`;
  if (item.id.startsWith("disp_")) return item.id.replace("disp_", "Disp. ").replace(/_/g, " ");
  return item.id;
}

function filtrarYRenderizar() {
  const q = document.getElementById("buscador").value.toLowerCase().trim();
  const filtrados = indice.filter((x) => {
    if (!coincideBloque(x, bloqueActivo)) return false;
    if (!q) return true;
    return (
      x.titulo.toLowerCase().includes(q) ||
      x.subtitulo.toLowerCase().includes(q) ||
      etiquetaCorta(x).toLowerCase().includes(q)
    );
  });
  renderizarLista(filtrados);
}

function renderizarLista(lista) {
  const cont = document.getElementById("lista-resultados");
  document.getElementById("contador-docs").textContent = lista.length;
  cont.innerHTML = "";
  lista.forEach((item) => {
    const btn = document.createElement("button");
    btn.className = "item-indice" + (item.id === docActualId ? " activo" : "");
    const limpio = item.titulo.replace(/^#+\s*/, "").replace(/^LA SINSTITUCION[^:·]*[:·]\s*/i, "").replace(/^(?:AUDITOR[ÍI]A\s+CONSTITUCIONAL(?:\s+FORENSE)?(?:\s+DEL?)?\s+)?(?:ART[ÍI]CULO\s+\d+|PRE[ÁA]MBULO|DISPOSICI[ÓO]N\s+[A-ZÁÉÍÓÚ\s]+)(?:\s+DE\s+(?:LA\s+CONSTITUCI[ÓO]N\s+ESPA[ÑN]OLA(?:\s+DE\s+1978)?|1978))?[:.\-—\s]*/i, "").toUpperCase();
    btn.innerHTML = `<strong>${etiquetaCorta(item)}</strong> ${limpio}`;
    btn.onclick = () => {
      cargarDocumento(item.id);
      if (window.innerWidth <= 820) document.getElementById("acordeon-indice").removeAttribute("open");
    };
    cont.appendChild(btn);
  });
}

async function cargarDocumento(id) {
  const cont = document.getElementById("contenido-ficha");
  const idxActual = indice.findIndex((x) => x.id === id);
  const item = indice[idxActual];
  if (!item) return;
  docActualId = id;
  filtrarYRenderizar();
  cont.textContent = "Cargando auditoría...";
  try {
    const r = await fetch("./" + item.ruta + "?v=" + Date.now());
    const doc = await r.json();
    cont.innerHTML = "";

    const h2 = document.createElement("h2");
    h2.textContent = doc.titulo_encabezado.replace(/^#+\s*/, "");
    cont.appendChild(h2);

    const sub = document.createElement("p");
    sub.style.fontWeight = "bold";
    sub.innerHTML = formatearTexto(doc.subtitulo_pregunta);
    cont.appendChild(sub);

    const boe = document.createElement("div");
    boe.className = "banda-boe";
    const u = doc.ultima_interpretacion;
    boe.innerHTML = `Última interpretación BOE: <strong>${u.fecha}</strong> | Estado: <strong>${u.estado_vigencia}</strong> | Referencia: <strong>${u.boe_id}</strong>`;
    cont.appendChild(boe);

    const cita = document.createElement("blockquote");
    cita.className = "cita-literal-bloque";
    cita.innerHTML = formatearTexto(doc.cita_literal_bloque);
    cont.appendChild(cita);

    const sincronizarBarras = (n) => {
      document.querySelectorAll(".btn-sec").forEach((b) => b.classList.toggle("sec-activa", parseInt(b.dataset.idx, 10) === n));
    };
    const irASeccion = (n) => {
      if (n < 0) {
        window.scrollTo({ top: 0, behavior: "smooth" });
        sincronizarBarras(-1);
        return;
      }
      const target = document.getElementById(`sec-${n}`);
      if (!target) return;
      target.scrollIntoView({ behavior: "smooth", block: "start" });
      sincronizarBarras(n);
    };
    const crearBarraCaps = () => {
      const nav = document.createElement("nav");
      nav.className = "salto-secciones no-print";
      nav.innerHTML = `<button type="button" class="act-prev" title="Precepto anterior">‹ Ant.</button>` +
        `<button type="button" class="btn-sec sec-activa" data-idx="-1">↑ Inicio</button>` +
        ["I", "II", "III", "IV", "V", "VI"].map((r, i) => `<button type="button" class="btn-sec" data-idx="${i}">${r}</button>`).join("") +
        `<button type="button" class="act-next" title="Siguiente precepto">Sig. ›</button>`;
      nav.querySelectorAll(".btn-sec").forEach((b) => (b.onclick = () => irASeccion(parseInt(b.dataset.idx, 10))));
      const bPrev = nav.querySelector(".act-prev");
      const bNext = nav.querySelector(".act-next");
      if (idxActual > 0) {
        bPrev.onclick = () => { cargarDocumento(indice[idxActual - 1].id); window.scrollTo({ top: 0, behavior: "smooth" }); };
      } else {
        bPrev.disabled = true;
        bPrev.style.opacity = "0.4";
      }
      if (idxActual < indice.length - 1) {
        bNext.onclick = () => { cargarDocumento(indice[idxActual + 1].id); window.scrollTo({ top: 0, behavior: "smooth" }); };
      } else {
        bNext.disabled = true;
        bNext.style.opacity = "0.4";
      }
      return nav;
    };
    cont.appendChild(crearBarraCaps());

    const titulosSec = {
      i_texto_literal_y_eficacia: "I. TEXTO LITERAL Y EXAMEN DE EFICACIA MATERIAL",
      ii_contradicciones_organicas: "II. CONTRADICCIONES ORGÁNICAS Y NORMATIVAS",
      iii_jurispridencia_control: "III. JURISPRUDENCIA Y DOCTRINA DE CONTROL",
      iv_indicadores_empiricos: "IV. INDICADORES EMPÍRICOS Y DATOS OFICIALES",
      v_marco_teorico_critico: "V. MARCO TEÓRICO Y APARATO CRÍTICO",
      vi_reclamaciones_minimos: "VI. RECLAMACIONES DE MÍNIMOS",
    };

    Object.entries(doc.secciones).forEach(([k, v], idx) => {
      if (vistaRapida && idx !== 0 && idx !== 5) return;
      const bloq = document.createElement("div");
      bloq.className = "seccion-bloque";
      bloq.id = `sec-${idx}`;
      const cab = document.createElement("div");
      cab.className = "cabecera-seccion";
      const h3 = document.createElement("h3");
      h3.textContent = titulosSec[k] || k;
      const textoLimpio = limpiarSeccion(v);
      const btnCop = document.createElement("button");
      btnCop.className = "btn-copiar-sec no-print";
      btnCop.textContent = "Copiar sección";
      btnCop.onclick = () => {
        const extracto = `${h2.textContent}\n${h3.textContent}\n\n${textoLimpio.replace(/`/g, "")}\n\n[Fuente: La Sinstitución · SHA-256: ${doc.sha256_ficha}]`;
        if (navigator.clipboard) navigator.clipboard.writeText(extracto);
        btnCop.textContent = "Copiada ✓";
        setTimeout(() => (btnCop.textContent = "Copiar sección"), 1800);
      };
      cab.appendChild(h3);
      cab.appendChild(btnCop);
      const p = document.createElement("div");
      p.style.whiteSpace = "pre-line";
      p.innerHTML = formatearTexto(textoLimpio);
      bloq.appendChild(cab);
      bloq.appendChild(p);
      cont.appendChild(bloq);
    });

    const cierre = document.createElement("p");
    cierre.className = "cierre";
    cierre.textContent = "_______";
    cont.appendChild(cierre);

    const hash = document.createElement("div");
    hash.className = "hash-bar";
    hash.textContent = `Verificación SHA-256: ${doc.sha256_ficha}`;
    cont.appendChild(hash);
    if (window.crypto && window.crypto.subtle) {
      const { sha256_ficha, ...sinHash } = doc;
      const ordenado = Object.keys(sinHash).sort().reduce((acc, k) => { acc[k] = sinHash[k]; return acc; }, {});
      crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(ordenado))).then((buf) => {
        const hex = Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
        if (hex === sha256_ficha) hash.textContent = `✓ Integridad SHA-256 verificada en cliente: ${sha256_ficha}`;
      }).catch(() => {});
    }

    const navSec = document.createElement("div");
    navSec.className = "nav-secuencial no-print";
    if (idxActual > 0) {
      const prev = indice[idxActual - 1];
      const bPrev = document.createElement("button");
      bPrev.className = "btn";
      bPrev.textContent = `← ${etiquetaCorta(prev)}`;
      bPrev.onclick = () => { cargarDocumento(prev.id); window.scrollTo({ top: 0, behavior: "smooth" }); };
      navSec.appendChild(bPrev);
    } else {
      navSec.appendChild(document.createElement("span"));
    }
    if (idxActual < indice.length - 1) {
      const next = indice[idxActual + 1];
      const bNext = document.createElement("button");
      bNext.className = "btn";
      bNext.textContent = `${etiquetaCorta(next)} →`;
      bNext.onclick = () => { cargarDocumento(next.id); window.scrollTo({ top: 0, behavior: "smooth" }); };
      navSec.appendChild(bNext);
    }
    cont.appendChild(navSec);
  } catch (e) {
    cont.textContent = "Error al cargar documento: " + e.message;
  }
}

function asociarEventos() {
  document.getElementById("btn-imprimir").onclick = () => window.print();
  document.getElementById("btn-imprimir-ia").onclick = () => window.print();
  document.getElementById("btn-vista").onclick = () => { vistaRapida = !vistaRapida; if (docActualId) cargarDocumento(docActualId); };
  document.getElementById("btn-copiar-ia").onclick = () => { document.getElementById("panel-consultor").classList.remove("oculto"); document.getElementById("panel-docs").classList.add("oculto"); };
  document.getElementById("tab-docs").onclick = () => { document.getElementById("panel-docs").classList.remove("oculto"); document.getElementById("panel-consultor").classList.add("oculto"); };
  document.getElementById("tab-ia").onclick = () => { document.getElementById("panel-consultor").classList.remove("oculto"); document.getElementById("panel-docs").classList.add("oculto"); };
  document.getElementById("buscador").oninput = () => { if (document.getElementById("buscador").value.trim()) document.getElementById("acordeon-indice").setAttribute("open", ""); filtrarYRenderizar(); };
  document.querySelectorAll(".btn-filtro").forEach((b) => {
    b.onclick = () => {
      document.querySelectorAll(".btn-filtro").forEach((x) => x.classList.remove("activo"));
      b.classList.add("activo");
      bloqueActivo = b.dataset.bloque;
      document.getElementById("acordeon-indice").setAttribute("open", "");
      filtrarYRenderizar();
    };
  });
  document.getElementById("btn-copiar-prompt").onclick = () => {
    const txt = document.getElementById("input-ia").value;
    const prompt = `; [ESTADO: MOTOR=MASTER_PROMPT_1.0 | REGISTRO=REGAGE26e00100941917 | MODO=PRODUCCION_LIMPIA]\n\n${txt}`;
    if (navigator.clipboard) navigator.clipboard.writeText(prompt);
    document.getElementById("salida-ia").textContent = "Prompt copiado al portapapeles.\n\n" + prompt;
  };
}

async function iniciarWeb() {
  if (window.innerWidth <= 820) document.getElementById("acordeon-indice").removeAttribute("open");
  try {
    const r = await fetch("./data/search_index.json?v=" + Date.now());
    const raw = await r.json();
    indice = raw.sort((a, b) => pesoOrden(a.id) - pesoOrden(b.id));
    filtrarYRenderizar();
    const params = new URLSearchParams(window.location.search);
    const idInicial = params.get("doc") || (indice.length ? indice.at(0).id : null);
    if (idInicial) await cargarDocumento(idInicial);
  } catch (e) {
    document.getElementById("contenido-ficha").textContent = "Error cargando índice: " + e.message;
  }
}

asociarEventos();
iniciarWeb();

window.addEventListener("scroll", () => {
  const btns = document.querySelectorAll(".btn-sec");
  if (!btns.length) return;
  let activa = -1;
  for (let i = 0; i < 6; i++) {
    const el = document.getElementById(`sec-${i}`);
    if (el && el.getBoundingClientRect().top <= 115) activa = i;
  }
  btns.forEach((b) => b.classList.toggle("sec-activa", parseInt(b.dataset.idx, 10) === activa));
}, { passive: true });
