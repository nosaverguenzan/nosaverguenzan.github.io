let indice = [];
let vistaRapida = false;
let docActualId = null;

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
  if (m) return parseInt(m[1], 10);
  if (id.startsWith("disp_adicional")) return 200;
  if (id.startsWith("disp_transitoria")) return 220;
  if (id.startsWith("disp_derogatoria")) return 240;
  if (id.startsWith("disp_final")) return 250;
  return 500;
}

function etiquetaCorta(item) {
  if (item.id === "preambulo") return "Preámbulo";
  const m = item.id.match(/^art_(\d+)$/);
  if (m) return `Art. ${parseInt(m[1], 10)}`;
  if (item.id.startsWith("disp_")) return item.id.replace("disp_", "Disp. ").replace(/_/g, " ");
  return item.id;
}

function renderizarLista(lista) {
  const cont = document.getElementById("lista-resultados");
  document.getElementById("contador-docs").textContent = lista.length;
  cont.innerHTML = "";
  lista.forEach((item) => {
    const btn = document.createElement("button");
    btn.className = "item-indice" + (item.id === docActualId ? " activo" : "");
    const limpio = item.titulo.replace(/^#+\s*/, "").replace(/^LA SINSTITUCION[^:·]*[:·]\s*/i, "");
    btn.innerHTML = `<strong>${etiquetaCorta(item)}</strong> · ${limpio.slice(0, 68)}`;
    btn.onclick = () => {
      cargarDocumento(item.id);
      if (window.innerWidth <= 820) document.getElementById("acordeon-indice").removeAttribute("open");
    };
    cont.appendChild(btn);
  });
}

async function cargarDocumento(id) {
  const cont = document.getElementById("contenido-ficha");
  const item = indice.find((x) => x.id === id);
  if (!item) return;
  docActualId = id;
  renderizarLista(indice);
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
    boe.innerHTML = `Última interpretación BOE: <strong>${u.fecha}</strong> | Estado: <strong>${u.estado_vigencia}</strong> | Referencia: <a href="${u.url_oficial}" target="_blank" rel="noopener noreferrer">${u.boe_id}</a>`;
    cont.appendChild(boe);

    const cita = document.createElement("blockquote");
    cita.className = "cita-literal-bloque";
    cita.innerHTML = formatearTexto(doc.cita_literal_bloque);
    cont.appendChild(cita);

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
      const h3 = document.createElement("h3");
      h3.textContent = titulosSec[k] || k;
      const p = document.createElement("div");
      p.style.whiteSpace = "pre-line";
      p.innerHTML = formatearTexto(limpiarSeccion(v));
      bloq.appendChild(h3);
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
  } catch (e) {
    cont.textContent = "Error al cargar documento: " + e.message;
  }
}

function asociarEventos() {
  document.getElementById("btn-imprimir").onclick = () => window.print();
  document.getElementById("btn-imprimir-ia").onclick = () => window.print();
  document.getElementById("btn-vista").onclick = () => {
    vistaRapida = !vistaRapida;
    if (docActualId) cargarDocumento(docActualId);
  };
  document.getElementById("tab-docs").onclick = () => {
    document.getElementById("panel-docs").classList.remove("oculto");
    document.getElementById("panel-consultor").classList.add("oculto");
  };
  document.getElementById("tab-ia").onclick = () => {
    document.getElementById("panel-consultor").classList.remove("oculto");
    document.getElementById("panel-docs").classList.add("oculto");
  };
  document.getElementById("buscador").oninput = (e) => {
    const q = e.target.value.toLowerCase().trim(); if (q) document.getElementById("acordeon-indice").setAttribute("open", "");
    renderizarLista(
      indice.filter(
        (x) =>
          x.titulo.toLowerCase().includes(q) ||
          x.subtitulo.toLowerCase().includes(q) ||
          etiquetaCorta(x).toLowerCase().includes(q)
      )
    );
  };
  document.getElementById("btn-copiar-prompt").onclick = () => {
    const txt = document.getElementById("input-ia").value;
    const prompt = `; [ESTADO: MOTOR=MASTER_PROMPT_1.0 | REGISTRO=REGAGE26e00100941917 | MODO=PRODUCCION_LIMPIA]\n// Aplica íntegramente las 6 secciones del MASTER PROMPT 1.0 (cero URLs, referencias legales en \`...\`, citas Autor en «Obra» sin negritas, cierre _______)\n\n${txt}`;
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
    renderizarLista(indice);
    const params = new URLSearchParams(window.location.search);
    const idInicial = params.get("doc") || (indice.length ? indice.id : null);
    if (idInicial) await cargarDocumento(idInicial);
  } catch (e) {
    document.getElementById("contenido-ficha").textContent = "Error cargando índice: " + e.message;
  }
}

asociarEventos();
iniciarWeb();
