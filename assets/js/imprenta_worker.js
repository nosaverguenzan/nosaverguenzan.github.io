importScripts("/assets/js/sql-wasm.js");

let sqlModP = null, curBNum = -1, curDb = null;
const getSql = () => sqlModP || (sqlModP = initSqlJs({ locateFile: f => "/assets/js/" + f }));
const normTxt = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const cleanMuse = s => String(s || "").replace(/=3D/gi, "=").replace(/([a-záéíóúüñA-ZÁÉÍÓÚÜÑ])=\s+([a-záéíóúüñA-ZÁÉÍÓÚÜÑ])/g, "$1$2").replace(/<[^>]{1,120}>/g, " ").replace(/\*\*([^*]+)\*\*/g, "$1").replace(/\*([^*]+)\*/g, "$1").replace(/\s{2,}/g, " ").trim();

function matchBool(haystack, rawQ) {
  const q = String(rawQ || "").trim();
  if (!q) return true;
  const h = normTxt(haystack);
  return q.split(/\s+OR\s+/i).some(grp => {
    const tokens = grp.match(/"[^"]+"|\S+/g) || [];
    let negNext = false;
    for (const tk of tokens) {
      if (/^AND$/i.test(tk)) continue;
      if (/^NOT$/i.test(tk)) { negNext = true; continue; }
      let neg = negNext; negNext = false; let term = tk;
      if (term.startsWith("-") && term.length > 1) { neg = true; term = term.slice(1); }
      term = normTxt(term.replace(/^"|"$/g, ""));
      if (!term) continue;
      const ok = h.includes(term);
      if (neg && ok) return false;
      if (!neg && !ok) return false;
    }
    return true;
  });
}

async function openBloque(bNum) {
  if (curBNum === bNum && curDb) return curDb;
  if (curDb) { try { curDb.close(); } catch (e) {} curDb = null; curBNum = -1; }
  const pad = String(bNum).padStart(3, "0");
  const url = "https://huggingface.co" + "/datasets/NosAverguenzan/anarchist-db-corpus/resolve/main/bloques_adb/bloque_" + pad + ".sqlite.gz?download=true";
  const r = await fetch(url);
  if (!r.ok) return null;
  let buf = await r.arrayBuffer();
  if ("DecompressionStream" in self) {
    buf = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  }
  const SQL = await getSql();
  const view = new Uint8Array(buf);
  curDb = new SQL.Database(view);
  buf = null;
  curBNum = bNum;
  return curDb;
}

self.onmessage = async e => {
  const { id, bNum, q } = e.data;
  try {
    const db = await openBloque(bNum);
    if (!db) { self.postMessage({ id, items: [] }); return; }
    const st = db.prepare("SELECT rowid as id, obra_id_real, autor_real, titulo_real, cap_real, archivo_origen, indice_fragmento, frag_ini_obra, frag_fin_obra, id_ini_obra, sha256_fragmento, contenido FROM corpus_doctrinal");
    const rows = [];
    while (st.step()) rows.push(st.getAsObject());
    st.free();
    for (let i = rows.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [rows[i], rows[j]] = [rows[j], rows[i]];
    }
    const items = [], extra = [], seenLocal = new Set();
    const t1 = normTxt((q.split(/\s+/).at(0) || "").replace(/[^a-z0-9áéíóúüñ]/gi, ""));
    for (const r of rows) {
      const txt = cleanMuse(r.contenido || "");
      if (!txt) continue;
      const arch = String(r.archivo_origen || "");
      if (!q || matchBool(txt + " " + arch + " " + String(r.autor_real || "") + " " + String(r.titulo_real || ""), q)) {
        const oid = Number(r.obra_id_real || r.id || 1);
        const aut = String(r.autor_real || "Corpus CC0"), tit = String(r.titulo_real || arch || "Documento");
        const oKey = normTxt(aut + "|" + tit);
        const idxF = Number(r.indice_fragmento || r.id || 1), fIni = Number(r.frag_ini_obra || 1), fFin = Number(r.frag_fin_obra || idxF);
        const totPags = Math.max(1, Math.round((fFin - fIni + 1) / 3)), pagAct = Math.min(totPags, Math.max(1, Math.round((idxF - fIni + 1) / 3)));
        const capNom = r.cap_real ? cleanMuse(r.cap_real) : "Sección general";
        const idGlob = Number(r.id || 1), idObraIni = Number(r.id_ini_obra || fIni || idGlob);
        const pos = t1 ? normTxt(txt).indexOf(t1) : -1;
        const snip = (!q || pos <= 140) ? txt.slice(0, 700) : ("…" + txt.slice(Math.max(0, pos - 140), pos + 560));
        const item = { id: idGlob, autor: aut, obra: tit, fuente: arch.replace(/\.md$/i, "").replace(/_/g, " "), capitulo: capNom, pagina: "Pág. " + pagAct + " de " + totPags, texto: snip, sha256: r.sha256_fragmento || "0".repeat(64), obra_id: oid, cap_inicio: idGlob, tiene_cap: true, obra_inicio: idObraIni };
        if (seenLocal.has(oKey)) { if (extra.length < 8) extra.push(item); continue; }
        seenLocal.add(oKey);
        items.push(item);
        if (items.length >= 8) break;
      }
    }
    if (items.length < 8 && extra.length) items.push(...extra.slice(0, 8 - items.length));
    self.postMessage({ id, items });
  } catch (err) {
    self.postMessage({ id, items: [] });
  }
};
