(() => {
  "use strict";

  const porId = id => document.getElementById(id);
  const visor = porId("contenido-ficha");
  const buscador = porId("buscador");
  const acordeon = porId("acordeon-indice");
  const movil = matchMedia("(max-width: 56rem)");
  const filtros = document.querySelectorAll(".sinstitucion [data-bloque]");
  const acciones = document.querySelector(".sinstitucion .acciones-ficha");
  const entrada = porId("input-ia");
  const salida = porId("salida-ia");
  const titulos = {
    i_texto_literal_y_eficacia: "I. Texto literal y examen de eficacia material",
    ii_contradicciones_organicas: "II. Contradicciones orgánicas y normativas",
    iii_jurispridencia_control: "III. Jurisprudencia y doctrina de control",
    iv_indicadores_empiricos: "IV. Indicadores empíricos y datos oficiales",
    v_marco_teorico_critico: "V. Marco teórico y aparato crítico",
    vi_reclamaciones_minimos: "VI. Reclamaciones de mínimos",
  };

  let indice = [];
  let actual = null;
  let peticion = null;
  let bloque = "todos";
  let rapida = false;
  let ultimoExtracto = "";

  function crear(tipo, clase, texto) {
    const nodo = document.createElement(tipo);
    if (clase) nodo.className = clase;
    if (texto) nodo.textContent = texto;
    return nodo;
  }

  function boton(texto, accion, clase = "btn") {
    const nodo = crear("button", clase, texto);
    nodo.type = "button";
    nodo.onclick = accion;
    return nodo;
  }

  // Los únicos marcadores de formato de las fichas son pares de acentos graves.
  function textoConCitas(tipo, clase, texto) {
    const nodo = crear(tipo, clase);
    String(texto || "").split(/\x60([^\x60]+)\x60/g).forEach((parte, i) => {
      nodo.append(i % 2 ? crear("code", "", parte) : parte);
    });
    return nodo;
  }

  function pesoOrden(id) {
    if (id === "preambulo") return 0;
    if (/^art_\d+$/.test(id)) return Number(id.slice(4));
    if (id.startsWith("disp_adicional")) return 200;
    if (id.startsWith("disp_transitoria")) return 220;
    if (id.startsWith("disp_derogatoria")) return 240;
    if (id.startsWith("disp_final")) return 250;
    return 500;
  }

  function enBloque(item) {
    if (bloque === "todos") return true;
    if (bloque === "boe") return item.tipo !== "constitucion";
    const peso = pesoOrden(item.id);
    return item.tipo === "constitucion" && (bloque === "derechos" ? peso <= 55 : peso >= 56 && peso <= 260);
  }

  function etiqueta(item) {
    if (item.id === "preambulo") return "Preámbulo";
    if (/^art_\d+$/.test(item.id)) return "Artículo " + Number(item.id.slice(4));
    return item.id.replace(/^disp_/, "Disp. ").replace(/_/g, " ");
  }

  function normalizar(s) {
    return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  }

  function urlFicha(id) {
    const url = new URL(location.href);
    url.hash = "";
    url.searchParams.set("doc", id);
    return url;
  }

  function enlaceFicha(item, nombre, clase) {
    const enlace = crear("a", clase, nombre);
    enlace.href = urlFicha(item.id);
    enlace.onclick = e => {
      if (e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      if (enlace.href !== location.href) history.pushState(null, "", enlace.href);
      if (movil.matches) acordeon.open = false;
      if (item.id === actual?.id) moverA(porId("visor-ficha"));
      else cargarDocumento(item, true);
    };
    return enlace;
  }

  function filtrar() {
    const texto = normalizar(buscador.value);
    const numero = texto.match(/^(?:art(?:iculo)?\.?\s*)?(\d+)$/);
    const visibles = indice.filter(item => {
      if (!enBloque(item)) return false;
      if (numero && item.id.startsWith("art_")) return Number(item.id.slice(4)) === Number(numero[1]);
      return item.busqueda.includes(texto);
    });
    const lista = porId("lista-resultados");
    porId("contador-docs").textContent = visibles.length === 1 ? "1 ficha" : visibles.length + " fichas";
    porId("sin-resultados").hidden = !indice.length || visibles.length > 0;
    lista.replaceChildren(...visibles.map(item => {
      const enlace = enlaceFicha(item, "", "item-indice");
      if (item.id === actual?.id) enlace.setAttribute("aria-current", "page");
      const titulo = item.titulo.replace(/^#+\s*/, "").replace(/^[^:]+:\s*/, "");
      enlace.append(crear("strong", "", etiqueta(item)), titulo);
      return enlace;
    }));
  }

  function filtrarBloque(valor) {
    bloque = valor;
    filtros.forEach(b => b.setAttribute("aria-pressed", b.dataset.bloque === bloque));
    acordeon.open = true;
    filtrar();
  }

  function secciones(doc) {
    return Object.entries(doc.secciones).map(([clave, valor], i) => ({
      i,
      titulo: titulos[clave] || clave,
      texto: String(valor || "")
        .replace(/^(?:#+\s*)?(?:I|II|III|IV|V|VI)\.\s+[^\n]+\n+/i, "")
        .replace(/\n*_+\s*$/g, "")
        .trim()
    }));
  }

  function metadatos(datos) {
    const dl = crear("dl", "banda-boe");
    for (const [titulo, valor] of [
      ["Última interpretación BOE", datos.fecha],
      ["Estado", datos.estado_vigencia],
      ["Referencia", datos.boe_id]
    ]) {
      const grupo = crear("div");
      const detalle = crear("dd", "", valor);
      if (titulo === "Referencia" && /^https:\/\/www\.boe\.es\//.test(datos.url_oficial)) {
        const enlace = crear("a", "", valor);
        enlace.href = datos.url_oficial;
        detalle.replaceChildren(enlace);
      }
      grupo.append(crear("dt", "", titulo), detalle);
      dl.append(grupo);
    }
    return dl;
  }

  function moverA(destino) {
    destino.focus({preventScroll: true});
    destino.scrollIntoView({block: "start"});
  }

  function barraSecciones(partes, previo, siguiente) {
    const barra = crear("nav", "salto-secciones no-print");
    barra.setAttribute("aria-label", "Recorrer la ficha");
    const selector = crear("select");
    selector.setAttribute("aria-label", "Ir a una sección");
    const ir = id => moverA(porId(id));
    const atajos = [
      {id: "titulo-ficha", titulo: "Inicio", nombre: "Inicio de la ficha"},
      ...partes.map(({i, titulo}) => ({id: "sec-" + i, titulo: titulo.split(".")[0], nombre: titulo}))
    ];
    const lateral = (item, texto, nombre) => {
      const lado = item ? enlaceFicha(item, texto, "lateral") : crear("button", "lateral", texto);
      if (!item) lado.disabled = true;
      lado.setAttribute("aria-label", nombre);
      lado.title = nombre;
      return lado;
    };
    barra.append(lateral(previo, "←", "Precepto anterior"));
    for (const {id, titulo, nombre} of atajos) {
      const b = boton(titulo, () => ir(id), "btn-sec");
      b.dataset.destino = id;
      b.title = nombre;
      b.setAttribute("aria-label", nombre);
      barra.append(b);
      selector.add(new Option(id === "titulo-ficha" ? "Inicio" : "Sección " + titulo, id));
    }
    selector.onchange = () => ir(selector.value);
    barra.append(selector, lateral(siguiente, "→", "Siguiente precepto"));
    return barra;
  }

  let pendiente = false;
  function sincronizarBarra() {
    pendiente = false;
    const barra = visor.querySelector(".salto-secciones");
    if (!barra || porId("panel-docs").hidden) return;
    let destino = "titulo-ficha";
    const limite = barra.offsetHeight + 32;
    for (const parte of visor.querySelectorAll(".seccion-bloque")) {
      if (parte.getBoundingClientRect().top <= limite) destino = parte.id;
    }
    const selector = barra.querySelector("select");
    if (selector.value === destino) return;
    selector.value = destino;
    for (const b of barra.querySelectorAll(".btn-sec")) {
      if (b.dataset.destino === destino) b.setAttribute("aria-current", "location");
      else b.removeAttribute("aria-current");
    }
  }

  async function copiar(texto) {
    try {
      await navigator.clipboard.writeText(texto);
      return true;
    } catch {
      return false;
    }
  }

  function mostrarSeccion({i, titulo, texto}, doc) {
    const seccion = crear("section", "seccion-bloque");
    seccion.id = "sec-" + i;
    seccion.tabIndex = -1;
    const cabecera = crear("div", "cabecera-seccion");
    const estado = crear("span", "no-print");
    estado.setAttribute("role", "status");
    const b = boton("Copiar sección", async () => {
      const fuente = doc.sha256_ficha ? " · SHA-256: " + doc.sha256_ficha : "";
      const extracto = [doc.titulo_encabezado, titulo, "", texto.replace(/\x60/g, ""),
                        "", "[Fuente: La Sinstitución" + fuente + "]"].join("\n");
      estado.textContent = await copiar(extracto) ? "Sección copiada." : "Selecciona el texto y cópialo manualmente.";
    }, "btn-copiar-sec no-print");
    b.setAttribute("aria-label", "Copiar sección " + titulo.split(".")[0]);
    cabecera.append(crear("h3", "", titulo), b);
    seccion.append(cabecera, estado, textoConCitas("div", "texto-seccion", texto));
    return seccion;
  }

  // Los dos escritores Python del proyecto ordenan las claves de cada nivel
  // y separan los pares con coma y espacio (json.dumps, ensure_ascii=False).
  function serializar(valor) {
    if (Array.isArray(valor)) return "[" + valor.map(serializar).join(", ") + "]";
    if (valor && typeof valor === "object") {
      return "{" + Object.keys(valor).sort().map(k =>
        JSON.stringify(k) + ": " + serializar(valor[k])
      ).join(", ") + "}";
    }
    return JSON.stringify(valor);
  }

  async function cotejar(doc, salidaHash) {
    const {sha256_ficha: huella, ...datos} = doc;
    if (!huella) {
      salidaHash.textContent = "Esta ficha no incluye una huella SHA-256 de referencia.";
      return;
    }
    const estado = crear("span", "", "SHA-256 de referencia. Cotejo pendiente.");
    salidaHash.append(estado, crear("code", "", huella));
    try {
      // schemas.py incluye el campo vacío. build_site.py lo excluye al actualizar.
      for (const objeto of [{...datos, sha256_ficha: ""}, datos]) {
        const bytes = new TextEncoder().encode(serializar(objeto));
        const digest = await crypto.subtle.digest("SHA-256", bytes);
        const calculada = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
        if (calculada === huella) {
          estado.textContent = "SHA-256 de la ficha. Coincide con la referencia incluida.";
          return;
        }
      }
      estado.textContent = "La huella calculada difiere de la referencia SHA-256 incluida. Revisar la ficha.";
      estado.className = "discrepancia";
    } catch {
      estado.textContent = "SHA-256 de referencia. No se pudo cotejar en este navegador.";
    }
  }

  function mostrarFicha(doc, enfocar) {
    const posicion = indice.findIndex(item => item.id === doc.id);
    const previo = indice[posicion - 1], siguiente = indice[posicion + 1];
    const titulo = crear("h2");
    titulo.id = "titulo-ficha";
    titulo.tabIndex = -1;
    const encabezado = doc.titulo_encabezado.replace(/^#+\s*/, "");
    const corte = encabezado.indexOf(": ");
    if (corte > 0) titulo.append(crear("span", "identificador", encabezado.slice(0, corte + 2)));
    titulo.append(corte > 0 ? encabezado.slice(corte + 2) : encabezado);
    const partes = secciones(doc).filter(({i}) => !rapida || i === 0 || i === 5);
    const barra = barraSecciones(partes, previo, siguiente);
    barra.querySelector(".btn-sec").setAttribute("aria-current", "location");
    const huella = crear("div", "hash-bar");
    const nav = crear("nav", "nav-secuencial no-print");
    nav.setAttribute("aria-label", "Otros documentos");
    if (previo) nav.append(enlaceFicha(previo, "← " + etiqueta(previo), "btn"));
    if (siguiente) nav.append(enlaceFicha(siguiente, etiqueta(siguiente) + " →", "btn"));
    visor.replaceChildren(
      titulo,
      textoConCitas("p", "pregunta", doc.subtitulo_pregunta),
      metadatos(doc.ultima_interpretacion),
      textoConCitas("blockquote", "cita-literal-bloque", doc.cita_literal_bloque),
      barra,
      ...partes.map(parte => mostrarSeccion(parte, doc)),
      huella, nav
    );
    acciones.hidden = false;
    porId("aviso-rapida").hidden = !rapida;
    cotejar(doc, huella);
    if (enfocar) moverA(porId("visor-ficha"));
  }

  async function cargarJSON(ruta, signal) {
    const respuesta = await fetch(ruta, {cache: "no-cache", signal});
    if (!respuesta.ok) throw new Error(String(respuesta.status));
    return respuesta.json();
  }

  function mostrarError(texto, reintentar) {
    visor.replaceChildren(crear("p", "", texto), boton("Reintentar", reintentar));
    visor.firstChild.setAttribute("role", "alert");
  }

  async function cargarDocumento(item, enfocar = false) {
    peticion?.abort();
    const solicitud = new AbortController();
    peticion = solicitud;
    acciones.hidden = true;
    porId("aviso-rapida").hidden = true;
    actual = null;
    porId("lista-resultados").querySelector("[aria-current]")?.removeAttribute("aria-current");
    visor.replaceChildren(crear("p", "", "Cargando ficha…"));
    visor.firstChild.setAttribute("role", "status");
    try {
      const doc = await cargarJSON("./" + item.ruta, solicitud.signal);
      if (solicitud.signal.aborted) return;
      if (doc.id !== item.id) throw new Error("Ficha inesperada");
      actual = doc;
      mostrarFicha(doc, enfocar);
      filtrar();
    } catch {
      if (solicitud.signal.aborted) return;
      mostrarError("No se pudo cargar la ficha solicitada.", () => cargarDocumento(item, true));
    }
  }

  function abrirDesdeURL() {
    const id = new URLSearchParams(location.search).get("doc");
    const item = id ? indice.find(x => x.id === id) : indice[0];
    if (item) {
      if (actual?.id !== item.id) cargarDocumento(item);
      return;
    }
    peticion?.abort();
    actual = null;
    acciones.hidden = true;
    porId("aviso-rapida").hidden = true;
    filtrar();
    if (!indice.length) {
      mostrarError("No hay fichas disponibles en el índice.", iniciar);
      return;
    }
    visor.replaceChildren(crear("p", "", "La ficha solicitada no figura en el índice."),
      enlaceFicha(indice[0], "Abrir la primera ficha", "volver-indice"));
  }

  function modoConsulta(consultor) {
    porId("panel-docs").hidden = consultor;
    porId("panel-consultor").hidden = !consultor;
    porId("tab-docs").setAttribute("aria-pressed", !consultor);
    porId("tab-ia").setAttribute("aria-pressed", consultor);
  }

  function actualizarPrompt() {
    const txt = entrada.value;
    const prompt = `; [ESTADO: MOTOR=MASTER_PROMPT_1.0 | REGISTRO=REGAGE26e00100941917 | MODO=PRODUCCION_LIMPIA]\n\n${txt}`;
    salida.textContent = txt.trim() ? prompt : "";
    salida.hidden = !salida.textContent;
    porId("mensaje-ia").textContent = "";
  }

  porId("btn-imprimir").onclick = () => window.print();
  porId("btn-imprimir-ia").onclick = () => window.print();
  porId("btn-vista").onclick = e => {
    rapida = !rapida;
    e.currentTarget.setAttribute("aria-pressed", rapida);
    if (actual) mostrarFicha(actual, false);
  };
  porId("tab-docs").onclick = () => modoConsulta(false);
  porId("tab-ia").onclick = () => modoConsulta(true);
  porId("btn-copiar-ia").onclick = () => {
    modoConsulta(true);
    if (!entrada.value.trim() || entrada.value === ultimoExtracto) {
      ultimoExtracto = [actual.titulo_encabezado, actual.cita_literal_bloque].join("\n\n");
      entrada.value = ultimoExtracto;
      actualizarPrompt();
    } else {
      porId("mensaje-ia").textContent = "Se conserva el borrador anterior. Vacía el campo para traer la ficha actual.";
    }
    entrada.focus();
  };
  entrada.oninput = actualizarPrompt;
  porId("btn-copiar-prompt").onclick = async () => {
    if (!salida.textContent) {
      entrada.focus();
      porId("mensaje-ia").textContent = "Escribe un texto para preparar la consulta.";
      return;
    }
    const texto = salida.textContent;
    const ok = await copiar(texto);
    if (salida.textContent !== texto) return;
    porId("mensaje-ia").textContent = ok ? "Prompt copiado al portapapeles." : "Selecciona el prompt y cópialo manualmente.";
    if (!ok) salida.focus();
  };
  buscador.oninput = () => { acordeon.open = true; filtrar(); };
  filtros.forEach(b => { b.onclick = () => filtrarBloque(b.dataset.bloque); });
  porId("restablecer").onclick = () => {
    buscador.value = "";
    filtrarBloque("todos");
    buscador.focus();
  };
  movil.addEventListener("change", () => { acordeon.open = !movil.matches; });
  window.addEventListener("popstate", () => {
    modoConsulta(false);
    abrirDesdeURL();
  });
  window.addEventListener("scroll", () => {
    if (!pendiente) requestAnimationFrame(sincronizarBarra);
    pendiente = true;
  }, {passive: true});

  async function iniciar() {
    acordeon.open = !movil.matches;
    porId("modos-consulta").hidden = false;
    modoConsulta(false);
    try {
      const fichas = await cargarJSON("./data/search_index.json");
      indice = fichas.map(item => ({
        ...item,
        busqueda: normalizar([item.titulo, item.subtitulo, item.bloque, etiqueta(item)].join(" "))
      })).sort((a, b) => pesoOrden(a.id) - pesoOrden(b.id));
      filtrar();
      abrirDesdeURL();
    } catch {
      mostrarError("No se pudo cargar el índice.", iniciar);
    }
  }
  iniciar();
})();
