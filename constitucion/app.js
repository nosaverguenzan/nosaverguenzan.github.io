let indice = [];
let vistaRapida = false;

function formatearTexto(txt) {
  return String(txt || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/`([^`]+)`/g, "<code>$1</code>");
}

function asociarEventos() {
  document.getElementById("btn-imprimir").onclick = () => window.print();
  document.getElementById("btn-imprimir-ia").onclick = () => window.print();
  document.getElementById("btn-vista").onclick = () => {
    vistaRapida = !vistaRapida;
    const p = new URLSearchParams(window.location.search);
    const id = p.get("doc") || (indice ? indice.id : null);
    if (id) cargarDocumento(id);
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
    const q = e.target.value.toLowerCase().trim();
    renderizarLista(
      indice.filter(
        (x) =>
          x.titulo.toLowerCase().includes(q) ||
          x.subtitulo.toLowerCase().includes(q) ||
          x.id.toLowerCase().includes(q)
      )
    );
  };
  document.getElementById("btn-copiar-prompt").onclick = () => {
    const txt = document.getElementById("input-ia").value;
    const prompt = `Actua como Auditora Constitucional Forense de La Sinstitucion (GOLD STANDARD, 6 secciones romanas, cero URLs, citas Autor en "Obra" con ..., parametros 2026: REGAGE26e00100941917, 1.147 euros mensuales, 1.709.400 euros, 20% alquiler) y analiza el siguiente texto:\n\n${txt}`;
    if (navigator.clipboard) navigator.clipboard.writeText(prompt);
    document.getElementById("salida-ia").textContent =
      "Prompt copiado al portapapeles.\n\n" + prompt;
  };
}

function renderizarLista(lista) {
  const cont = document.getElementById("lista-resultados");
  cont.innerHTML = "";
  lista.forEach((item) => {
    const btn = document.createElement("button");
    btn.className = "btn";
    btn.style.margin = "0.2rem";
    const num = item.id.replace("art_", "Art. ").replace(/^Art\. 0+/, "Art. ");
    btn.textContent = `${num} — ${item.titulo.replace(/^#+\s*/, "").slice(0, 55)}`;
    btn.onclick = () => cargarDocumento(item.id);
    cont.appendChild(btn);
  });
}

async function cargarDocumento(id) {
  const cont = document.getElementById("contenido-ficha");
  const item = indice.find((x) => x.id === id);
  if (!item) return;
  cont.textContent = "Cargando auditoria...";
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
    boe.innerHTML = `Ultima interpretacion BOE: <strong>${u.fecha}</strong> | Estado: <strong>${u.estado_vigencia}</strong> | Referencia: <a href="${u.url_oficial}" target="_blank" rel="noopener noreferrer">${u.boe_id}</a>`;
    cont.appendChild(boe);

    const cita = document.createElement("blockquote");
    cita.className = "cita-literal-bloque";
    cita.innerHTML = formatearTexto(doc.cita_literal_bloque);
    cont.appendChild(cita);

    const titulosSec = {
      i_texto_literal_y_eficacia: "I. TEXTO LITERAL Y EXAMEN DE EFICACIA MATERIAL",
      ii_contradicciones_organicas: "II. CONTRADICCIONES ORGANICAS Y NORMATIVAS",
      iii_jurispridencia_control: "III. JURISPRUDENCIA Y DOCTRINA DE CONTROL",
      iv_indicadores_empiricos: "IV. INDICADORES EMPIRICOS Y DATOS OFICIALES",
      v_marco_teorico_critico: "V. MARCO TEORICO Y APARATO CRITICO",
      vi_reclamaciones_minimos: "VI. RECLAMACIONES DE MINIMOS",
    };

    Object.entries(doc.secciones).forEach(([k, v], idx) => {
      if (vistaRapida && idx !== 0 && idx !== 5) return;
      const bloq = document.createElement("div");
      bloq.className = "seccion-bloque";
      const h3 = document.createElement("h3");
      h3.textContent = titulosSec[k] || k;
      const p = document.createElement("div");
      p.style.whiteSpace = "pre-line";
      p.innerHTML = formatearTexto(v);
      bloq.appendChild(h3);
      bloq.appendChild(p);
      cont.appendChild(bloq);
    });

    const cierre = document.createElement("p");
    cierre.className = "cierre";
    cierre.textContent = doc.cierre || "_______";
    cont.appendChild(cierre);

    const hash = document.createElement("div");
    hash.className = "hash-bar";
    hash.textContent = `Verificacion SHA-256: ${doc.sha256_ficha}`;
    cont.appendChild(hash);
  } catch (e) {
    cont.textContent = "Error al cargar documento: " + e.message;
  }
}

async function iniciarWeb() {
  try {
    const r = await fetch("./data/search_index.json?v=" + Date.now());
    indice = await r.json();
    renderizarLista(indice);
    const params = new URLSearchParams(window.location.search);
    const idInicial = params.get("doc") || (indice ? indice.id : null);
    if (idInicial) await cargarDocumento(idInicial);
  } catch (e) {
    document.getElementById("contenido-ficha").textContent =
      "Error cargando indice: " + e.message;
  }
}

asociarEventos();
iniciarWeb();
