/* Sección Escuchar: el buscador de la portada y la voz de cada obra. Usa la voz del dispositivo si la hay en español. */
(() => {
  const $ = i => document.getElementById(i);
  const llano = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  const filtro = $('filtro');
  if (filtro) {
    $('caja').hidden = false;
    const autores = [...document.querySelectorAll('.autor')].map(seccion => ({
      seccion,
      autor: llano(seccion.querySelector('h2').textContent),
      libros: [...seccion.querySelectorAll('li')].map(li => ({li, titulo: llano(li.querySelector('a').textContent)}))
    }));
    function filtra() {
      const q = llano(filtro.value.trim());
      let n = 0;
      for (const {seccion, autor, libros} of autores) {
        const deAutor = autor.includes(q);
        let quedan = 0;
        for (const {li, titulo} of libros) {
          li.hidden = !(deAutor || titulo.includes(q));
          if (!li.hidden) quedan++;
        }
        seccion.hidden = !quedan;
        n += quedan;
      }
      $('nada').textContent = !q ? '' : n === 1 ? '1 obra' : n ? n + ' obras' : 'Ninguna obra con esas palabras.';
    }
    filtro.addEventListener('input', filtra);
    addEventListener('pageshow', filtra);
  }

  const obra = $('obra');
  if (!obra) return;
  const S = window.speechSynthesis, oir = $('oir'), aviso = $('aviso'), ritmo = $('ritmo'), clave = 'escuchar:' + obra.dataset.obra;
  $('mando').hidden = false;
  if (!S || !window.SpeechSynthesisUtterance) {
    ['oir', 'atras', 'alante', 'ritmo'].forEach(i => { $(i).disabled = true; });
    aviso.textContent = 'Este navegador no puede leer en voz alta. Pruebe con Chrome, Edge o Safari.';
    return;
  }
  const P = [...obra.querySelectorAll('h2, p, [data-voz]')];
  /* Frases cortas: hay móviles que cortan la voz cuando el trozo es largo. */
  const corta = f => f.length <= 220 ? [f] : (f.match(/[\s\S]{1,220}(?=\s|$)[,\s]*/g) || [f]).flatMap(x => { const k = x.lastIndexOf(', '); return k > 60 && x.length > 120 ? [x.slice(0, k + 1), x.slice(k + 1)] : [x]; });
  const frases = t => (t.match(/[.;:?!»)…\s]*[^.;:?!]+[.;:?!»)…]*\s*/g) || [t]).flatMap(corta).map(f => f.trim()).filter(Boolean);
  const lee = () => {
    try {
      const indice = JSON.parse(localStorage.getItem(clave));
      return Number.isInteger(indice) && indice >= 0 && indice < P.length ? indice : 0;
    } catch { return 0; }
  };
  const apunta = () => { try { localStorage.setItem(clave, JSON.stringify(i)); } catch {} };
  let i = lee(), j = 0, vivo = false, turno = 0, luz = null, marcado = null;
  oir.textContent = i ? 'Seguir por donde iba' : 'Escuchar';

  /* Primero una voz instalada en el dispositivo: algunas del navegador mandan el texto a un servidor. */
  const voz = V => [v => v.localService && /^es[-_]ES/i.test(v.lang), v => v.localService && /^es/i.test(v.lang), v => /^es[-_]ES/i.test(v.lang), v => /^es/i.test(v.lang)].map(f => V.find(f)).find(Boolean) || null;
  // Un libro puede tener miles de párrafos. Solo cambia el anterior y el actual.
  function marca(p) {
    if (marcado !== p) {
      marcado?.classList.remove('suena');
      marcado = p;
      marcado?.classList.add('suena');
    }
    p?.scrollIntoView({block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
  }
  async function pantalla(si) {
    if (!navigator.wakeLock) return;
    try {
      if (!si) {
        const anterior = luz;
        luz = null;
        await anterior?.release();
      } else if (!luz || luz.released) {
        const nueva = await navigator.wakeLock.request('screen');
        if (!vivo || (luz && !luz.released)) await nueva.release();
        else luz = nueva;
      }
    } catch { /* La lectura sigue disponible si el dispositivo deniega mantener la pantalla encendida. */ }
  }
  function para(texto) { vivo = false; turno++; S.cancel(); pantalla(false); oir.textContent = texto; }
  function sigue() {
    if (!vivo) return;
    if (i >= P.length) { i = 0; j = 0; apunta(); para('Escuchar otra vez'); marca(null); return; }
    const p = P[i], F = frases(p.dataset.voz || p.textContent);
    if (j >= F.length) { i++; j = 0; apunta(); sigue(); return; }
    if (!j) marca(p);
    const u = new SpeechSynthesisUtterance(F[j]), n = turno, V = S.getVoices();
    u.lang = 'es-ES'; u.rate = +ritmo.value; u.voice = voz(V);
    u.onstart = () => { aviso.textContent = ''; };
    u.onend = () => { if (n === turno) { j++; sigue(); } };
    u.onerror = e => { if (n === turno && e.error !== 'canceled' && e.error !== 'interrupted') { para('Escuchar'); aviso.textContent = 'La voz ha fallado (' + e.error + '). Pulse otra vez.'; } };
    S.speak(u);
  }
  function habla() {
    vivo = true; turno++; S.cancel(); oir.textContent = 'Parar'; pantalla(true); sigue();
    const n = turno; setTimeout(() => { if (vivo && n === turno && !S.speaking && !S.pending) aviso.textContent = 'No suena. Mire el volumen, y que el dispositivo tenga una voz en español.'; }, 4000);
  }
  const salta = k => { i = Math.max(0, Math.min(P.length - 1, k)); j = 0; apunta(); if (vivo) habla(); else { marca(P[i]); oir.textContent = 'Escuchar desde aquí'; } };
  oir.addEventListener('click', () => { if (vivo) para('Seguir'); else habla(); });
  $('atras').addEventListener('click', () => salta(i - 1));
  $('alante').addEventListener('click', () => salta(i + 1));
  ritmo.addEventListener('change', () => { if (vivo) habla(); });
  document.querySelectorAll('.obra-indice a').forEach(a => a.addEventListener('click', () => salta(P.indexOf(document.getElementById(a.hash.slice(1))))));
  addEventListener('pagehide', () => { if (vivo) para('Seguir'); });
})();
