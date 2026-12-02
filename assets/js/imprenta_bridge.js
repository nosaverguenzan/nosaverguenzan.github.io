(function(){
  const FK="adb_web_feeds_v12", AK="adb_web_rss_arts_v9", CK="adb_web_cart_v12", PK="adb_web_progreso_v2";
  const REAL_RSS=[
    {nombre:"Ustedes NOS AVERGÜENZAN",url:"https://nosaverguenzan.org"+"/feed.xml"},
    {nombre:"The Anarchist Library",url:"https://theanarchistlibrary.org"+"/feed"},
    {nombre:"Alasbarricadas",url:"https://alasbarricadas.org"+"/noticias/rss.xml"},
    {nombre:"CNT",url:"https://www.cnt.es"+"/feed/"},
    {nombre:"Rojo y Negro (CGT)",url:"https://rojoynegro.info"+"/feed/"},
    {nombre:"Briega",url:"https://briega.org"+"/rss.xml"},
    {nombre:"El Salto Diario",url:"https://www.elsaltodiario.com"+"/general/feed"},
    {nombre:"Portaloaca",url:"https://portaloaca.com"+"/feed/"},
    {nombre:"Regeneración Libertaria",url:"https://regeneracionlibertaria.org"+"/feed/"},
    {nombre:"CrimethInc.",url:"https://crimethinc.com"+"/feed"},
    {nombre:"Freedom News UK",url:"https://freedompress.org.uk"+"/feed/"},
    {nombre:"Todo Por Hacer",url:"https://www.todoporhacer.org"+"/feed/"},
    {nombre:"Libcom.org",url:"https://libcom.org"+"/rss.xml"},
    {nombre:"Roar Magazine",url:"https://roarmag.org"+"/feed/"},
    // v79: más fuentes anarquistas (se comprueban desde el navegador con «Comprobar fuentes»)
    {nombre:"Fundación Anselmo Lorenzo (CNT)",url:"https://fal.cnt.es"+"/feed/"},
    {nombre:"CGT",url:"https://cgt.org.es"+"/feed/"},
    {nombre:"Libre Pensamiento (CGT)",url:"https://librepensamiento.org"+"/feed/"},
    {nombre:"Embat (Catalunya)",url:"https://embat.info"+"/feed/"},
    {nombre:"Contra Info (ES)",url:"https://es-contrainfo.espiv.net"+"/feed/"},
    {nombre:"Anarquía.info",url:"https://www.anarquia.info"+"/feed/"},
    {nombre:"Federación Anarquista Uruguaya",url:"https://federacionanarquistauruguaya.uy"+"/feed/"},
    {nombre:"Periódico El Libertario (Venezuela)",url:"https://periodicoellibertario.blogspot.com"+"/feeds/posts/default"},
    {nombre:"CrimethInc. (ES)",url:"https://es.crimethinc.com"+"/feed"},
    {nombre:"Anarchist News",url:"https://anarchistnews.org"+"/rss.xml"},
    {nombre:"Enough is Enough",url:"https://enoughisenough14.org"+"/feed/"},
    {nombre:"Black Rose / Rosa Negra",url:"https://blackrosefed.org"+"/feed/"},
    {nombre:"Anarchist Federation (UK)",url:"https://afed.org.uk"+"/feed/"},
    {nombre:"Organise! Magazine",url:"https://organisemagazine.org.uk"+"/feed/"},
    {nombre:"It's Going Down",url:"https://itsgoingdown.org"+"/feed/"},
    {nombre:"The Final Straw Radio",url:"https://thefinalstrawradio.noblogs.org"+"/feed/"},
    {nombre:"Act for Freedom Now!",url:"https://actforfree.noblogs.org"+"/feed/"},
    {nombre:"Insurrection News",url:"https://insurrectionnewsworldwide.com"+"/feed/"},
    {nombre:"Autonomies",url:"https://autonomies.org"+"/feed/"},
    {nombre:"Anarkismo.net",url:"https://www.anarkismo.net"+"/rss.xml"}
  ];
  const NUEVAS_V79=new Set(REAL_RSS.slice(14).map(f=>f.url));
  // Correcciones de URL para listas ya guardadas en el navegador (se aplican una sola vez)
  const FEED_FIX={"elsaltodiario.com/rss":"https://www.elsaltodiario.com"+"/general/feed","freedomnews.org.uk/feed":"https://freedompress.org.uk"+"/feed/","cnt.es/feed":"https://www.cnt.es"+"/feed/"};
  const CARTS=["bloque_001.sqlite (Catálogo + Corpus Web)","rss_feed.sqlite (Hemeroteca RSS Local)"];
  const customDbs={}, blockCache=new Map();
  let maxBloque=999, sqlModP=null, catGlobalP=null;

  const navType=performance.getEntriesByType("navigation").at(0)?.type;
  if(navType==="reload"&&!sessionStorage.getItem("adb_keep_cart"))localStorage.setItem(CK,CARTS.at(0));
  sessionStorage.removeItem("adb_keep_cart");

  const getCart=()=>{const v=localStorage.getItem(CK);return (v&&CARTS.includes(v))?v:CARTS.at(0);};
  const setCart=c=>{localStorage.setItem(CK,c);const s=document.getElementById("sel-cart");if(s)s.value=c;};
  const isRssCart=()=>getCart()===CARTS.at(1);
  const esCustom=()=>Object.prototype.hasOwnProperty.call(customDbs,getCart());

  const keyUrl=u=>String(u||"").trim().replace(/^https?:\/\/(www\.)?/i,"").replace(/\/+$/,"").toLowerCase();
  const gf=()=>{
    let l=null;try{const s=localStorage.getItem(FK);if(s){const p=JSON.parse(s);if(Array.isArray(p)&&p.length)l=p;}}catch(e){}
    if(!l){l=REAL_RSS.slice();localStorage.setItem(FK,JSON.stringify(l));localStorage.setItem("adb_web_feeds_fix","77");localStorage.setItem("adb_web_feeds_add","79");return l;}
    if(localStorage.getItem("adb_web_feeds_fix")!=="77"){
      const seen=new Set(),out=[];
      for(const f of l){const k=keyUrl(f.url),nu=FEED_FIX[k]||f.url,nk=keyUrl(nu);if(seen.has(nk))continue;seen.add(nk);out.push({nombre:f.nombre,url:nu});}
      l=out;localStorage.setItem(FK,JSON.stringify(l));localStorage.setItem("adb_web_feeds_fix","77");
    }
    if(localStorage.getItem("adb_web_feeds_fix2")!=="82"){
      // anarchistfederation.net ya no es de la AF (dominio ocupado por otra web): la AF británica está en afed.org.uk
      const fx={"anarchistfederation.net/feed":"https://afed.org.uk"+"/feed/"},seen=new Set(),out=[];
      for(const f of l){const nu=fx[keyUrl(f.url)]||f.url,k=keyUrl(nu);if(seen.has(k))continue;seen.add(k);out.push({nombre:f.nombre,url:nu});}
      l=out;localStorage.setItem(FK,JSON.stringify(l));localStorage.setItem("adb_web_feeds_fix2","82");
      // y las noticias basura que ya trajo esa fuente
      if(artsCache)sa(artsCache.filter(a=>!/anarchistfederation\.net/i.test(String(a.link||""))));
    }
    if(localStorage.getItem("adb_web_feeds_add")!=="79"){
      const ya=new Set(l.map(f=>keyUrl(f.url)));
      for(const f of REAL_RSS)if(NUEVAS_V79.has(f.url)&&!ya.has(keyUrl(f.url)))l.push({nombre:f.nombre,url:f.url});
      localStorage.setItem(FK,JSON.stringify(l));localStorage.setItem("adb_web_feeds_add","79");
    }
    return l;
  };
  const sf=a=>localStorage.setItem(FK,JSON.stringify(a));
  const EK="adb_web_feeds_estado";
  const gEst=()=>{try{return JSON.parse(localStorage.getItem(EK)||"{}");}catch(e){return {};}};
  const sEst=(url,o)=>{const e=gEst();e[keyUrl(url)]={...(e[keyUrl(url)]||{}),...o,ts:Date.now()};localStorage.setItem(EK,JSON.stringify(e));};
  let artsCache=null,idbP=null;
  const idbOpen=()=>idbP||(idbP=new Promise((res,rej)=>{try{const r=indexedDB.open("adb_hemeroteca",1);r.onupgradeneeded=()=>r.result.createObjectStore("kv");r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);}catch(e){rej(e);}}));
  const idbGet=async k=>{const db=await idbOpen();return new Promise(res=>{const q=db.transaction("kv","readonly").objectStore("kv").get(k);q.onsuccess=()=>res(q.result);q.onerror=()=>res(undefined);});};
  const idbPut=async(k,v)=>{const db=await idbOpen();return new Promise((res,rej)=>{const tx=db.transaction("kv","readwrite");tx.objectStore("kv").put(v,k);tx.oncomplete=()=>res(true);tx.onerror=()=>rej(tx.error);});};
  async function cargarArts(){
    if(artsCache)return artsCache;
    let a;try{a=await idbGet("arts");}catch(e){}
    const viejo=localStorage.getItem(AK);
    if(!Array.isArray(a)){try{a=JSON.parse(viejo||"[]");}catch(e){a=[];}}
    artsCache=Array.isArray(a)?a:[];
    if(viejo){try{await idbPut("arts",artsCache);localStorage.removeItem(AK);}catch(e){}}
    return artsCache;
  }
  const ga=()=>artsCache||[];
  const sa=a=>{artsCache=a;idbPut("arts",a).catch(()=>{try{localStorage.setItem(AK,JSON.stringify(a.slice(0,300).map(x=>({...x,fullTxt:String(x.fullTxt||"").slice(0,4000)}))));}catch(e){}});};
  const gp=()=>{try{return JSON.parse(localStorage.getItem(PK)||'{"obras":{},"ultima":null}');}catch(e){return {obras:{},ultima:null};}};
  const sp=d=>localStorage.setItem(PK,JSON.stringify(d));
  const isObraLeida=oid=>Boolean(gp().obras[String(oid)]?.completado);
  function marcarObraLeida(oid){if(!oid)return;const d=gp(),k=String(oid),prev=d.obras[k]||{};d.obras[k]={ultimo:Number(prev.ultimo||1),completado:true};sp(d);}
  function regLectura(oid,fragId,finObra){if(!oid||!fragId)return;const d=gp(),k=String(oid),prev=d.obras[k]||{};const comp=Boolean(prev.completado||(finObra>0&&fragId>=finObra));d.obras[k]={ultimo:Math.max(Number(prev.ultimo||0),Number(fragId)),completado:comp};d.ultima={oid:Number(oid),fragId:Number(fragId),ts:Date.now()};sp(d);}

  async function sha256(txt){const b=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(txt));return Array.from(new Uint8Array(b)).map(x=>x.toString(16).padStart(2,"0")).join("");}
  const cleanMuse=s=>String(s||"").replace(/=3D/gi,"=").replace(/([a-záéíóúüñA-ZÁÉÍÓÚÜÑ])=\s+([a-záéíóúüñA-ZÁÉÍÓÚÜÑ])/g,"$1$2").replace(/<[^>]{1,120}>/g," ").replace(/\*\*([^*]+)\*\*/g,"$1").replace(/\*([^*]+)\*/g,"$1").replace(/\s{2,}/g," ").trim();
  const normStr=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toUpperCase();
  const normTxt=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
  const matchLetra=(txt,lt)=>{if(!lt)return true;const s=normStr(txt).trim();return lt==="#"?!/^[A-Z]/.test(s):s.startsWith(lt);};

  function matchBool(haystack,rawQ){
    const q=String(rawQ||"").trim();if(!q)return true;
    const h=normTxt(haystack);
    return q.split(/\s+OR\s+/i).some(grp=>{
      const tokens=grp.match(/"[^"]+"|\S+/g)||[];let negNext=false;
      for(const tk of tokens){
        if(/^AND$/i.test(tk))continue;
        if(/^NOT$/i.test(tk)){negNext=true;continue;}
        let neg=negNext;negNext=false;let term=tk;
        if(term.startsWith("-")&&term.length>1){neg=true;term=term.slice(1);}
        term=normTxt(term.replace(/^"|"$/g,""));
        if(!term)continue;
        const ok=h.includes(term);
        if(neg&&ok)return false;
        if(!neg&&!ok)return false;
      }
      return true;
    });
  }

  const _f=window.fetch.bind(window);
  const getSqlMod=()=>sqlModP||(sqlModP=initSqlJs({locateFile:f=>"/assets/js/"+f}));
  const getCatGlobal=()=>{if(!catGlobalP)catGlobalP=_f("/assets/db/catalogo_global.json?v=41").then(r=>r.ok?r.json():[]).catch(()=>[]);return catGlobalP;};

  const getBloqueDb=async(bNum=1)=>{
    const act=getCart();if(customDbs[act])return customDbs[act];
    if(bNum>maxBloque)return null;
    if(blockCache.has(bNum)){const d=blockCache.get(bNum);blockCache.delete(bNum);blockCache.set(bNum,d);return d;}
    const pad=String(bNum).padStart(3,"0");
    const url=bNum===1?"/assets/db/bloque_001.sqlite?v=41":("/assets/db/bloques_adb/bloque_"+pad+".sqlite.gz?v=41");
    try{
      const r=await _f(url);
      if(!r.ok){if(r.status===404)maxBloque=Math.min(maxBloque,bNum-1);return null;}
      let buf=await r.arrayBuffer();
      if(bNum>1&&"DecompressionStream" in window)buf=await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
      const SQL=await getSqlMod();
      const db=new SQL.Database(new Uint8Array(buf));
      if(blockCache.size>=3){const oldest=blockCache.keys().next().value;blockCache.get(oldest)?.close();blockCache.delete(oldest);}
      blockCache.set(bNum,db);return db;
    }catch(e){return null;}
  };
  function normObra(r){const ini=Number(r.frag_inicio||1),fin=Number(r.frag_fin||ini),paginas=(fin>=ini&&fin>0)?Math.max(1,Math.round((fin-ini+1)/3)):5,oid=Number(r.id||r.rowid||0),st=gp().obras[String(oid)]||{};return {id:oid,archivo:String(r.archivo||r.file||""),autor:String(r.autor||r.author||"Anónimo").trim()||"Anónimo",titulo:String(r.titulo||r.title||r.archivo||"Sin título").trim(),frag_inicio:ini,frag_fin:fin,paginas,completado:Boolean(st.completado),ultimo:Number(st.ultimo||ini)};}
  // Normaliza un cartucho importado al esquema de los bloques web (columnas *_real), solo en memoria
  function normalizarCartucho(db){
    const tablas=(db.exec("SELECT name FROM sqlite_master WHERE type='table'")[0]?.values||[]).flat();
    if(!tablas.includes("corpus_doctrinal"))throw new Error("el archivo no contiene la tabla corpus_doctrinal");
    const cols=new Set((db.exec("PRAGMA table_info(corpus_doctrinal)")[0]?.values||[]).map(r=>r[1]));
    const add=(c,t,expr)=>{if(!cols.has(c)){db.run("ALTER TABLE corpus_doctrinal ADD COLUMN "+c+" "+t);db.run("UPDATE corpus_doctrinal SET "+c+"="+expr);cols.add(c);}};
    add("obra_id_real","INTEGER",cols.has("obra_id")?"obra_id":"NULL");
    add("autor_real","TEXT",cols.has("autor")?"autor":"NULL");
    add("titulo_real","TEXT",cols.has("titulo")?"titulo":"archivo_origen");
    add("cap_real","TEXT",cols.has("capitulo")?"capitulo":"NULL");
    db.run("CREATE INDEX IF NOT EXISTS idx_imp_obra ON corpus_doctrinal(obra_id_real)");
    add("id_ini_obra","INTEGER","(SELECT MIN(d.id) FROM corpus_doctrinal d WHERE d.obra_id_real=corpus_doctrinal.obra_id_real)");
    add("frag_ini_obra","INTEGER","id_ini_obra");
    add("frag_fin_obra","INTEGER","(SELECT MAX(d.id) FROM corpus_doctrinal d WHERE d.obra_id_real=corpus_doctrinal.obra_id_real)");
    add("cap_ini_real","INTEGER","(SELECT MIN(d.id) FROM corpus_doctrinal d WHERE d.obra_id_real=corpus_doctrinal.obra_id_real AND d.cap_real IS corpus_doctrinal.cap_real)");
    if(!tablas.includes("obras")){db.run("CREATE TABLE obras(id INTEGER PRIMARY KEY,autor TEXT,titulo TEXT,frag_inicio INTEGER,frag_fin INTEGER,letra TEXT)");db.run("INSERT INTO obras(id,autor,titulo,frag_inicio,frag_fin) SELECT obra_id_real,MAX(autor_real),MAX(titulo_real),MIN(id),MAX(id) FROM corpus_doctrinal WHERE obra_id_real IS NOT NULL GROUP BY obra_id_real");}
  }
  // Catálogo del cartucho activo: el web (catalogo_global.json) o el generado desde el cartucho importado
  const catCustom={};
  const getCat=async()=>{
    const act=getCart();if(!customDbs[act])return getCatGlobal();
    if(catCustom[act])return catCustom[act];
    const out=[],st=customDbs[act].prepare("SELECT obra_id_real AS id,MAX(autor_real) AS autor,MAX(titulo_real) AS titulo,MIN(id) AS inicio,MAX(id) AS fin FROM corpus_doctrinal WHERE obra_id_real IS NOT NULL GROUP BY obra_id_real ORDER BY MIN(id)");
    while(st.step()){const r=st.getAsObject(),aut=String(r.autor||"Anónimo").trim()||"Anónimo";out.push({id:Number(r.id),autor:aut,titulo:String(r.titulo||"Sin título"),letra:normStr(aut).charAt(0)||"#",inicio:Number(r.inicio),paginas:Math.max(1,Math.round((Number(r.fin)-Number(r.inicio)+1)/3)),bloque:1});}
    st.free();return (catCustom[act]=out);
  };

  document.addEventListener("click",e=>{
    const a=e.target&&e.target.closest("a[href*='/api/feeds/export_xml']");
    if(a){
      e.preventDefault();
      const body=gf().map(f=>'<outline text="'+f.nombre.replace(/"/g,"")+'" type="rss" xmlUrl="'+f.url+'"/>').join("");
      const xml='<?xml version="1.0" encoding="UTF-8"?><opml version="1.0"><body>'+body+'</body></opml>';
      const el=document.createElement("a");
      el.href=URL.createObjectURL(new Blob([xml],{type:"text/xml;charset=utf-8"}));
      el.download="feeds_libertarios.opml";el.click();return;
    }
    const btn=e.target&&e.target.closest("#res button");
    if(btn){
      if(btn.textContent.includes("Ir al capítulo")||btn.textContent.includes("Leer desde cita")){
        const card=btn.closest(".cita");
        const cards=Array.from(document.querySelectorAll("#res .cita"));
        const pos=card?cards.indexOf(card):-1;
        if(pos>=0&&Array.isArray(window._adbColaBusqueda)&&window._adbColaBusqueda[pos]){
          window._adbModoAntologia={idx:pos,finCap:null};return;
        }
      }
      window._adbModoAntologia=null;
    }
  },true);

  window.addEventListener("DOMContentLoaded",()=>{
    if(!document.getElementById("adb-perf-css")){
      const st=document.createElement("style");st.id="adb-perf-css";
      st.textContent=".cita,.frag{content-visibility:auto;contain-intrinsic-size:220px}";
      document.head.appendChild(st);
    }

    window._adbPintarPieBus=()=>{
      const box=document.getElementById("res");if(!box)return;
      let pie=document.getElementById("adb-more-bus");
      const quedan=Array.isArray(window._adbBloquesQueue)?window._adbBloquesQueue.length:0;
      if(!quedan){if(pie)pie.remove();return;}
      if(!pie){
        pie=document.createElement("button");pie.id="adb-more-bus";pie.type="button";pie.className="btno";
        pie.style.cssText="display:block;width:100%;margin:14px 0;padding:10px;font-weight:bold";
        pie.onclick=async()=>{
          pie.disabled=true;pie.textContent="Consultando siguiente bloque verificado...";
          try{
            const r=await fetch("/api/buscar?q="+encodeURIComponent(window._adbUltimaQ||"")+"&off="+(window._adbColaBusqueda?.length||20));
            const arr=await r.json();
            if(Array.isArray(arr)&&arr.length){
              const base=box.querySelectorAll(".cita").length;
              arr.forEach((c,idx)=>{
                const d=document.createElement("div");d.className="cita";
                d.innerHTML='<div class="meta"><strong>'+c.autor+'</strong></div><h3>'+(base+idx+1)+'. '+c.obra+'</h3><div class="meta">'+c.fuente+' · '+c.capitulo+' · '+c.pagina+' · SHA-256: '+c.sha256+'</div><p>'+c.texto+'</p><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px"><button type="button" class="btno" onclick="abrirLector('+c.obra_id+','+c.cap_inicio+')">Ir al capítulo</button><button type="button" class="btno" onclick="abrirLector('+c.obra_id+','+c.obra_inicio+')">Leer obra entera</button></div>';
                box.insertBefore(d,pie);
              });
            }
          }finally{pie.disabled=false;window._adbPintarPieBus();}
        };
        box.appendChild(pie);
      }
      pie.textContent="↓ Cargar siguientes 20 ("+quedan+" tomos más · "+(window._adbHilosActivos||2)+" hilos RAM activos)";
    };
  });

  // ===== Motor RSS v77: proxies corregidos, paginación, autodetección, ventana de 30 días =====
  const RSS_DIAS=30,RSS_MAX_PAG=8,RSS_MAX_FULL=60,RSS_TIMEOUT=9000;
  const PROXIES=[
    u=>u,
    u=>"https://corsproxy.io"+"/?url="+encodeURIComponent(u),
    u=>"https://api.allorigins.win"+"/raw?url="+encodeURIComponent(u),
    u=>"https://api.codetabs.com"+"/v1/proxy?quest="+encodeURIComponent(u)
  ];
  const proxyOk={};
  async function traerTexto(url){
    const host=(()=>{try{return new URL(url).host;}catch(e){return url;}})();
    const orden=proxyOk[host]!=null?[proxyOk[host],...PROXIES.keys()].filter((v,i,a)=>a.indexOf(v)===i):[...PROXIES.keys()];
    for(const i of orden){
      try{
        const c=new AbortController(),t=setTimeout(()=>c.abort(),RSS_TIMEOUT);
        const r=await _f(PROXIES[i](url),{signal:c.signal,cache:"no-store"});clearTimeout(t);
        if(!r.ok)continue;const tx=await r.text();if(!tx||tx.length<40)continue;
        proxyOk[host]=i;return tx;
      }catch(e){}
    }
    return "";
  }
  const esFeed=tx=>/<(rss|feed|rdf:RDF)[\s>]/i.test(tx)&&/<(item|entry)[\s>]/i.test(tx);
  function descubrirFeed(html,base){
    const m=html.match(/<link[^>]+type=["']application\/(?:rss|atom)\+xml["'][^>]*>/i);if(!m)return "";
    const h=m[0].match(/href=["']([^"']+)["']/i);if(!h)return "";
    try{return new URL(h[1].replace(/&amp;/g,"&"),base).href;}catch(e){return "";}
  }
  const htmlATexto=h=>{const d=new DOMParser().parseFromString(String(h||"").replace(/<\/(p|div|h[1-6]|li|blockquote|dt|dd|tr|table|section|article|ul|ol|dl)>/gi,"\n\n").replace(/<br\s*\/?>/gi,"\n"),"text/html");return (d.body?.textContent||"").replace(/[ \t]+/g," ").replace(/\n\s*\n\s*/g,"\n\n").trim();};
  function leerItems(tx,feed){
    let doc=new DOMParser().parseFromString(tx,"text/xml");
    if(doc.getElementsByTagName("parsererror").length)doc=new DOMParser().parseFromString(tx,"text/html");
    const tag=(el,n)=>el.getElementsByTagNameNS("*",n)[0]||el.getElementsByTagName(n)[0]||null;
    const out=[];
    for(const it of Array.from(doc.querySelectorAll("item,entry"))){
      const tit=htmlATexto(tag(it,"title")?.textContent||"").slice(0,300);
      let link="";const ls=Array.from(it.getElementsByTagNameNS("*","link")).concat(Array.from(it.getElementsByTagName("link")));
      for(const l of ls){const h=l.getAttribute("href");const rel=l.getAttribute("rel");if(h&&(!rel||rel==="alternate")){link=h;break;}if(!h&&l.textContent.trim()){link=l.textContent.trim();break;}}
      if(!link)link=(tag(it,"guid")?.textContent||"").trim();
      const fTxt=(tag(it,"pubDate")||tag(it,"published")||tag(it,"date")||tag(it,"updated"))?.textContent||"";
      const ts=Date.parse(fTxt.trim())||0;
      const aut=((tag(it,"creator")||tag(it,"author"))?.textContent||"").replace(/\s+/g," ").trim();
      const cuerpo=htmlATexto((tag(it,"encoded")||tag(it,"content")||tag(it,"description")||tag(it,"summary"))?.textContent||"");
      if(tit||cuerpo)out.push({ts,medio:feed.nombre,autor:(aut&&aut.length<80?aut:feed.nombre),titulo:tit||cuerpo.slice(0,90),link,desc:cuerpo});
    }
    return out;
  }
  const siguientePagina=(url,n)=>url+(url.includes("?")?"&":"?")+"paged="+n;
  async function syncOneFeed(f,seen,limite,avisar){
    let url=f.url,tx=await traerTexto(url);
    if(tx&&!esFeed(tx)){
      let alt=descubrirFeed(tx,url);
      if(!alt)alt=url.replace(/\/+$/,"")+"/feed/";
      const tx2=await traerTexto(alt);if(esFeed(tx2)){url=alt;tx=tx2;}else tx="";
    }
    if(!tx)return {nuevos:[],error:true};
    const nuevos=[],vistosPag=new Set();
    for(let pag=1;pag<=RSS_MAX_PAG;pag++){
      if(pag>1){tx=await traerTexto(siguientePagina(url,pag));if(!esFeed(tx))break;}
      const items=leerItems(tx,f);if(!items.length)break;
      const firma=items.map(i=>i.link||i.titulo).join("|");if(vistosPag.has(firma))break;vistosPag.add(firma);
      let masViejo=Infinity;const antes=nuevos.length;
      for(const it of items){
        const ts=it.ts||Date.now();masViejo=Math.min(masViejo,ts);
        if(ts<limite)continue;
        const k=keyUrl(it.link)||it.titulo.toLowerCase();if(seen.has(k))continue;seen.add(k);
        nuevos.push({...it,ts});
      }
      if(avisar)avisar(nuevos.length);
      if(masViejo<limite)break;
      if(pag>1&&nuevos.length===antes)break; // esta página ya estaba en la hemeroteca: lo anterior también
    }
    return {nuevos,error:false};
  }
  async function comprobarFuente(f){
    let url=f.url,tx=await traerTexto(url);
    if(tx&&!esFeed(tx)){const alt=descubrirFeed(tx,url)||url.replace(/\/+$/,"")+"/feed/";const tx2=await traerTexto(alt);if(esFeed(tx2)){url=alt;tx=tx2;}else tx="";}
    if(!tx||!esFeed(tx))return {ok:false,url};
    const items=leerItems(tx,f);const ult=items.reduce((m,i)=>Math.max(m,i.ts||0),0);
    return {ok:items.length>0,url,n:items.length,ult,proxy:proxyOk[(()=>{try{return new URL(url).host;}catch(e){return "";}})()]||0};
  }
  async function textoCompleto(link){
    if(!link||!/^https?:/i.test(link))return "";
    try{
      const c=new AbortController(),t=setTimeout(()=>c.abort(),RSS_TIMEOUT);
      const r=await _f("https://r.jina.ai"+"/"+link,{signal:c.signal});clearTimeout(t);
      if(!r.ok)return "";
      return (await r.text()).split(/Markdown Content:/i).pop().replace(/!\[[^\]]*\]\([^)]*\)/g,"").replace(/\[([^\]]*)\]\([^)]*\)/g,"$1").trim();
    }catch(e){return "";}
  }
  // ===== Ficha de cada noticia (mismo encabezado para todas) =====
  const ETQ_RX=/(^|\s)(Authors?|Autor(?:a|es)?|Auteur|Autore|Title|T[íi]tulo|Titre|Titolo|Subtitle|Subt[íi]tulo|Sous-titre|Sottotitolo|Date|Fecha|Data|Source|Fuente|Fonte|Notes|Notas|Topics|Temas)\s*:\s*/gi;
  const campoDe=k=>{k=k.toLowerCase();if(/^(authors?|autor|autora|autores|auteur|autore)$/.test(k))return "autor";if(/^(title|t[íi]tulo|titre|titolo)$/.test(k))return "titulo";if(/sub|sous|sotto/.test(k))return "subtitulo";if(/^(date|fecha|data)$/.test(k))return "fecha";if(/^(source|fuente|fonte)$/.test(k))return "fuente";if(/^(notes|notas)$/.test(k))return "notas";return "temas";};
  function cortarUltimo(resto){
    const nl=resto.indexOf("\n");if(nl>=0&&nl<=400)return nl;
    const par=resto.slice(10,250).search(/\)\s/);if(par>=0)return par+11;
    const pt=resto.slice(10,250).search(/[.!?]\s/);if(pt>=0)return pt+11;
    const sp=resto.lastIndexOf(" ",150);return sp>0?sp:Math.min(150,resto.length);
  }
  function separarFicha(txt){
    // Fichas tipo «Author : … Title : … Date : … Source : …» al principio del texto (The Anarchist Library y similares)
    const cab=txt.slice(0,2000),ms=[];let m;ETQ_RX.lastIndex=0;
    while((m=ETQ_RX.exec(cab))){ms.push({k:campoDe(m[2]),ini:m.index+m[1].length,fin:m.index+m[0].length});}
    if(!ms.length||ms[0].ini>3)return {campos:{},cuerpo:txt};
    const campos={};let finCab=0;
    for(let i=0;i<ms.length;i++){
      const sig=ms[i+1];
      if(sig&&sig.ini-ms[i].fin<=400){campos[ms[i].k]=campos[ms[i].k]||txt.slice(ms[i].fin,sig.ini).trim();continue;}
      const resto=txt.slice(ms[i].fin),c=cortarUltimo(resto);
      campos[ms[i].k]=campos[ms[i].k]||resto.slice(0,c).trim();finCab=ms[i].fin+c;break;
    }
    return {campos,cuerpo:txt.slice(finCab).replace(/^[\s:;,.·-]+/,"").trim()};
  }
  const fFecha=ts=>ts?new Date(Number(ts)).toLocaleDateString("es-ES",{day:"numeric",month:"long",year:"numeric"}):"";
  function fichaNoticia(a){
    const {campos,cuerpo}=separarFicha(String(a.fullTxt||a.texto||"").replace(/\r/g,"").trim());
    const medio=String(a.medio||"Prensa libre").trim(),pub=fFecha(a.ts);
    const autor=campos.autor||(a.autor&&String(a.autor).trim()!==medio?String(a.autor).trim():"");
    const titulo=campos.titulo||String(a.titulo||"Noticia").trim();
    const f=[["Medio",medio],["Noticia",titulo],["Fecha",pub]];
    if(campos.fecha&&campos.fecha!==pub)f.push(["Fecha del texto",campos.fecha]);
    if(autor)f.push(["Autor",autor]);
    if(campos.subtitulo)f.push(["Subtítulo",campos.subtitulo]);
    if(campos.fuente)f.push(["Fuente original",campos.fuente]);
    if(campos.notas)f.push(["Notas",campos.notas]);
    if(a.link)f.push(["Enlace",String(a.link)]);
    return {ficha:f.filter(x=>x[1]),titulo,autor:autor||medio,medio,pub,cuerpo};
  }
  const parrafos=t=>String(t||"").split(/\n\s*\n+/).map(x=>x.replace(/\s+/g," ").trim()).filter(Boolean).flatMap(x=>{if(x.length<=1500)return [x];const out=[];let cur="";for(const fr of x.split(/(?<=[.!?…»"])\s+/)){if(cur&&(cur+" "+fr).length>900){out.push(cur);cur=fr;}else cur=cur?cur+" "+fr:fr;}if(cur)out.push(cur);return out;});
  // ===== Hemeroteca del servidor: la genera GitHub Actions (tools/hemeroteca_rss.py) y se lee desde el propio dominio =====
  async function leerServidor(){
    const j=async n=>{try{const r=await _f("/assets/rss/"+n+"?t="+Date.now(),{cache:"no-store"});return r.ok?await r.json():null;}catch(e){return null;}};
    const [hem,est]=await Promise.all([j("hemeroteca.json"),j("estado_fuentes.json")]);
    const cubiertas=new Set();
    if(est&&Array.isArray(est.fuentes))for(const f of est.fuentes){cubiertas.add(keyUrl(f.url));if(f.url_final)cubiertas.add(keyUrl(f.url_final));sEst(f.url,{ok:!!f.ok,n:f.n||0,ult:f.ult||0,srv:true,error:f.error||"",generado:est.generado});}
    return {hem,est,cubiertas};
  }
  function mezclar(arts,nuevos){
    // Añade las nuevas y sustituye el texto de las que ya estaban si el servidor tiene una versión más limpia (txtv)
    const pos=new Map(arts.map((a,i)=>[keyUrl(a.link)||String(a.titulo||"").toLowerCase(),i]));let n=0;
    for(const a of nuevos||[]){
      const k=keyUrl(a.link)||String(a.titulo||"").toLowerCase();
      if(pos.has(k)){const v=arts[pos.get(k)];if(Number(a.txtv||0)>Number(v.txtv||0)){v.fullTxt=a.fullTxt;v.texto=a.texto;v.txtv=a.txtv;v.sha256=a.sha256;v._act=1;}continue;}
      pos.set(k,arts.length);arts.push({...a,id:0});n++;
    }
    return n;
  }
  function guardarArts(arts,limite){
    const vivos=arts.filter(a=>Number(a.ts||0)>=limite).sort((a,b)=>(Number(b.ts)||0)-(Number(a.ts)||0)).slice(0,4000);
    vivos.forEach((a,i)=>{a.id=i+1;delete a._act;delete a._tit;delete a._clv;});sa(vivos);return vivos;
  }
  async function cargarDesdeServidor(){
    const limite=Date.now()-RSS_DIAS*864e5,arts=(await cargarArts()).slice(),srv=await leerServidor();
    const n=srv.hem?mezclar(arts,srv.hem.articulos):0,act=arts.some(a=>a._act);arts.forEach(a=>delete a._act);if(n||act)guardarArts(arts,limite);return {n,srv};
  }
  async function sincronizarTodo(){
    const msg=document.getElementById("rss-msg");const avisa=t=>{if(msg)msg.textContent=t;};
    const arts=(await cargarArts()).slice(),limite=Date.now()-RSS_DIAS*864e5;
    const seen=new Set(arts.map(a=>keyUrl(a.link)||String(a.titulo||"").toLowerCase()));
    avisa("Leyendo la hemeroteca del servidor…");
    const srv=await leerServidor(),nSrv=srv.hem?mezclar(arts,srv.hem.articulos):0;
    srv.hem&&srv.hem.articulos.forEach(a=>seen.add(keyUrl(a.link)||String(a.titulo||"").toLowerCase()));
    // Proxies solo para las fuentes propias que el servidor no recoge
    const feeds=gf().filter(f=>!srv.cubiertas.has(keyUrl(f.url))),nuevos=[],fallidas=[];let hechas=0;
    for(let i=0;i<feeds.length;i+=6){
      const lote=feeds.slice(i,i+6);
      const res=await Promise.all(lote.map(f=>syncOneFeed(f,seen,limite,()=>{})));
      res.forEach((r,j)=>{nuevos.push(...r.nuevos);if(r.error){fallidas.push(lote[j].nombre);sEst(lote[j].url,{ok:false});}else sEst(lote[j].url,{ok:true,nuevas:r.nuevos.length});});
      hechas+=lote.length;avisa("Sincronizando fuentes "+hechas+"/"+feeds.length+" · "+nuevos.length+" noticias nuevas…");
    }
    // Texto completo solo para las noticias que llegan resumidas
    const cortas=nuevos.filter(n=>n.desc.length<900&&n.link).sort((a,b)=>b.ts-a.ts).slice(0,RSS_MAX_FULL);
    for(let i=0;i<cortas.length;i+=4){
      avisa("Descargando texto completo "+Math.min(i+4,cortas.length)+"/"+cortas.length+"…");
      await Promise.all(cortas.slice(i,i+4).map(async n=>{const t=await textoCompleto(n.link);if(t.length>n.desc.length)n.full=t.slice(0,30000);}));
    }
    for(const n of nuevos){const full=n.full||n.desc||n.titulo;arts.push({id:0,ts:n.ts,medio:n.medio,autor:n.autor,titulo:n.titulo,link:n.link,texto:n.desc.slice(0,1200),fullTxt:full,sha256:await sha256(n.medio+"|"+n.titulo+"|"+full)});}
    const vivos=guardarArts(arts,limite);
    localStorage.setItem("adb_web_ls",new Date().toLocaleString("es-ES"));
    const caidasSrv=srv.est?srv.est.fuentes.filter(f=>!f.ok).map(f=>f.nombre):[];
    return {ok:true,nuevos:nSrv+nuevos.length,nuevos_servidor:nSrv,nuevos_propias:nuevos.length,propias:feeds.length,total:vivos.length,servidor:srv.hem?{generado:srv.hem.generado,total:srv.hem.total}:null,fuentes_sin_respuesta:[...caidasSrv,...fallidas]};
  }
  const calcMaxWorkers=()=>{
    const ramGb=Number(navigator.deviceMemory||4);
    const cores=Number(navigator.hardwareConcurrency||4);
    const byRam=ramGb<=2?2:(ramGb<=4?4:(ramGb<=6?6:8));
    return Math.max(2,Math.min(byRam,cores));
  };
  let workerPool=null,wSeq=0;
  const wPending=new Map();
  const getWorkerPool=()=>{
    if(workerPool)return workerPool;
    const n=calcMaxWorkers();
    workerPool=Array.from({length:n},()=>{
      const wk=new Worker("/assets/js/imprenta_worker.js?v=41");
      wk.onmessage=ev=>{const cb=wPending.get(ev.data.id);if(cb){wPending.delete(ev.data.id);cb(ev.data);}};
      wk.onerror=()=>{};
      return wk;
    });
    return workerPool;
  };
  const queryBloqueWorker=(wk,bNum,q)=>new Promise(res=>{
    const id=++wSeq;
    const tm=setTimeout(()=>{if(wPending.has(id)){wPending.delete(id);res({items:[],notFound:false});}},12000);
    wPending.set(id,data=>{clearTimeout(tm);res(data);});
    wk.postMessage({id,bNum,q});
  });
  window.fetch=async function(inp,ini){
    const us=typeof inp==="string"?inp:inp.url;
    if(!us.startsWith("/api/"))return _f(inp,ini);
    const u=new URL(us,location.origin),p=u.pathname;
    await cargarArts();
    const jr=o=>new Response(JSON.stringify(o),{status:200,headers:{"Content-Type":"application/json"}});

    if(p==="/api/config"){
      const act=getCart();
      return jr({cfg:{titulo:"LA IMPRENTA",subtitulo:"EMULADOR DE BIBLIOTECAS LIBRES",skin:{bg:"#FFFFFF",fg:"#111111",card:"#F7F7F7",fuente:"Georgia, serif"},url_apoyo:"",cartucho_activo:act},cartucho_activo:act,cartuchos:CARTS});
    }
    if(p==="/api/cambiar_cartucho"||p==="/api/cartucho"){
      let s=u.searchParams.get("c");
      if(!s&&ini?.body){try{const b=JSON.parse(ini.body);s=b.c||b.cartucho||b.nombre||b.act;}catch(e){}}
      if(s){sessionStorage.setItem("adb_keep_cart","1");setCart(s);}
      return jr({ok:true,act:getCart()});
    }
    if(p==="/api/marcapaginas"){const ul=gp().ultima;return jr(ul?{oid:ul.oid,inicio:ul.fragId}:{});}
    if(p==="/api/reset_historial"||p==="/api/reset_progreso"){localStorage.removeItem(PK);window._adbBiblioCompletada=false;return jr({ok:true});}
    if(p==="/api/sig_capitulo"){
      const oid=Number(u.searchParams.get("oid")||0),frag=Number(u.searchParams.get("frag")||0);
      const db=await getBloqueDb(Math.max(1,Math.ceil((frag||1)/15000)));
      if(db){const st=db.prepare("SELECT cap_ini_real FROM corpus_doctrinal WHERE id>? AND cap_ini_real>? ORDER BY id ASC LIMIT 1");st.bind([frag,frag]);const nx=st.step()?Number(st.getAsObject().cap_ini_real):0;st.free();if(nx)return jr({oid,inicio:nx});}
      return jr({});
    }
    if(p==="/api/feeds"){const e=gEst();return jr({feeds:gf().map(f=>({...f,estado:e[keyUrl(f.url)]||null})),last_sync:localStorage.getItem("adb_web_ls")||"Guardado en tu navegador"});}
    if(p==="/api/comprobar_fuentes"){
      const msg=document.getElementById("rss-msg"),todas=gf(),srv=await leerServidor();
      const e0=gEst(),l=todas.filter(f=>!srv.cubiertas.has(keyUrl(f.url)));
      let hechas=0,ok=todas.filter(f=>srv.cubiertas.has(keyUrl(f.url))&&(e0[keyUrl(f.url)]||{}).ok).length;const res=[];
      for(let i=0;i<l.length;i+=6){
        const lote=l.slice(i,i+6);
        const rs=await Promise.all(lote.map(f=>comprobarFuente(f)));
        rs.forEach((r,j)=>{const f=lote[j];if(r.ok&&r.url!==f.url)f.url=r.url;sEst(f.url,{ok:r.ok,n:r.n||0,ult:r.ult||0,proxy:r.proxy||0,srv:false});if(r.ok)ok++;res.push({nombre:f.nombre,...r});});
        hechas+=lote.length;if(msg)msg.textContent="Comprobando tus fuentes propias "+hechas+"/"+l.length+"…";
      }
      sf(todas);return jr({ok:true,total:todas.length,responden:ok,fallan:todas.length-ok,servidor:srv.est?srv.est.generado:null,propias:l.length,resultados:res});
    }
    if(p==="/api/quitar_caidas"){const e=gEst(),l=gf(),vivas=l.filter(f=>(e[keyUrl(f.url)]||{}).ok!==false);sf(vivas);return jr({ok:true,quitadas:l.length-vivas.length});}
    if(p==="/api/feeds/add"){const b=JSON.parse(ini.body||"{}"),fu=(b.url||"").trim(),fn=(b.nombre||fu).trim(),l=gf();if(fu&&!l.some(x=>x.url.replace(/\/+$/,"").toLowerCase()===fu.replace(/\/+$/,"").toLowerCase())){l.push({nombre:fn,url:fu});sf(l);return jr({ok:true,added:true});}return jr({ok:true,added:false});}
    if(p==="/api/feeds/del"){const fu=(JSON.parse(ini.body||"{}").url||"").trim().replace(/\/+$/,"").toLowerCase();sf(gf().filter(x=>x.url.replace(/\/+$/,"").toLowerCase()!==fu));return jr({ok:true});}
    if(p==="/api/purgar_rss"){const l=gf(),seen=new Set(),clean=[];let elim=0;l.forEach(x=>{const k=x.url.replace(/\/+$/,"").toLowerCase();if(!seen.has(k)){seen.add(k);clean.push(x);}else elim++;});sf(clean);return jr({ok:true,eliminadas:elim});}
    if(p==="/api/feeds/import_xml"){const xml=new DOMParser().parseFromString(ini.body||"","text/xml"),l=gf(),seen=new Set(l.map(x=>x.url.replace(/\/+$/,"").toLowerCase()));let added=0;xml.querySelectorAll("outline[xmlUrl],outline[xmlurl]").forEach(e=>{const xu=(e.getAttribute("xmlUrl")||e.getAttribute("xmlurl")||"").trim(),xn=(e.getAttribute("title")||e.getAttribute("text")||xu).trim(),k=xu.replace(/\/+$/,"").toLowerCase();if(xu&&!seen.has(k)){seen.add(k);l.push({nombre:xn,url:xu});added++;}});sf(l);return jr({ok:true,added});}
    if(p==="/api/importar_cartucho"){
      const name=String(u.searchParams.get("name")||"cartucho.sqlite");
      try{
        let buf=await new Response(ini&&ini.body).arrayBuffer();
        if(/\.gz$/i.test(name)){
          if(!("DecompressionStream" in window))throw new Error("este navegador no puede descomprimir .gz; importa el .sqlite");
          buf=await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
        }
        const SQL=await getSqlMod(),db=new SQL.Database(new Uint8Array(buf));
        try{normalizarCartucho(db);}catch(e){db.close();throw e;}
        const cname=name.replace(/\.gz$/i,"")+" (Importado Local)";
        if(customDbs[cname])customDbs[cname].close();
        customDbs[cname]=db;delete catCustom[cname];
        if(!CARTS.includes(cname))CARTS.push(cname);
        setCart(cname);window._adbColaBusqueda=null;window._adbBloquesQueue=null;
        const n=(await getCat()).length;
        return jr({ok:true,archivo:cname,obras:n});
      }catch(e){return new Response(JSON.stringify({ok:false,error:String(e&&e.message||e)}),{status:400,headers:{"Content-Type":"application/json"}});}
    }
    if(p==="/api/sincronizar_rss"){const d=await sincronizarTodo();const m=document.getElementById("rss-msg");if(m)m.textContent="Hemeroteca: "+d.total+" noticias de los últimos 30 días"+(d.fuentes_sin_respuesta.length?" · sin respuesta: "+d.fuentes_sin_respuesta.join(", "):"");return jr(d);}

    // Exportación de libros (EPUB/MD/PDF): debe ir FUERA de la rama RSS, si no el cartucho de libros nunca llega aquí
    if(p==="/api/exportar_obra"&&!isRssCart()){
      const oid=Number(u.searchParams.get("oid"))||0,frag=Number(u.searchParams.get("frag"))||0;
      const titQ=(u.searchParams.get("titulo")||"").trim().toLowerCase();
      const cg=(await getCat()).slice().sort((a,b)=>Number(a.inicio)-Number(b.inicio));
      let idx=-1;
      if(frag>0){
        for(let i=0;i<cg.length;i++){
          const ini=Number(cg[i].inicio)||0;
          const sig=(i+1<cg.length)?Number(cg[i+1].inicio):99999999;
          if(frag>=ini&&frag<sig){idx=i;break;}
        }
      }
      if(idx===-1&&titQ)idx=cg.findIndex(x=>String(x.titulo||"").trim().toLowerCase()===titQ);
      if(idx===-1&&titQ)idx=cg.findIndex(x=>String(x.titulo||"").trim().toLowerCase().includes(titQ));
      if(idx===-1&&oid>0)idx=cg.findIndex(x=>Number(x.id)===oid);
      if(idx===-1)return jr({ok:false});
      const m=cg[idx];
      const fIni=Number(m.inicio)||1;
      const fFin=(idx+1<cg.length)?(Number(cg[idx+1].inicio)-1):60000;
      const bIni=esCustom()?1:Math.max(1,Math.ceil(fIni/15000)),bFin=esCustom()?1:Math.min(4,Math.max(bIni,Math.ceil(fFin/15000)));
      const frags=[];
      for(let k=bIni;k<=bFin;k++){
        const db=await getBloqueDb(k);if(!db)break;
        const stF=db.prepare("SELECT id,indice_fragmento,contenido,sha256_fragmento,cap_real FROM corpus_doctrinal WHERE id>=? AND id<=? ORDER BY id");
        stF.bind([fIni,fFin]);
        while(stF.step()){const x=stF.getAsObject();frags.push({indice:Number(x.indice_fragmento||x.id),cap:String(x.cap_real||""),texto:cleanMuse(x.contenido||""),sha256:String(x.sha256_fragmento||"")});}
        stF.free();
      }
      return jr({ok:true,meta:m,fragmentos:frags});
    }

    if(isRssCart()&&!window._adbSrvCargado&&(!ga().length||ga().some(x=>Number(x.txtv||0)<2))){window._adbSrvCargado=true;try{await cargarDesdeServidor();}catch(e){}}
    if(isRssCart()){
      const arts=ga().slice().sort((a,b)=>(Number(b.ts)||0)-(Number(a.ts)||0));arts.forEach((a,i)=>{a.id=i+1;});
      const lt=(u.searchParams.get("letra")||"").trim().toUpperCase();window._adbLetraCat=lt,q=(u.searchParams.get("q")||"").trim(),off=Number(u.searchParams.get("off")||0);
      let res=arts.filter(a=>!isObraLeida(a.id));
      // Índice de noticias: letra del TÍTULO de la noticia (por defecto) o del MEDIO; se ignoran signos iniciales (¿ ¡ « ")
      const ordRss=["medio","fecha"].includes(u.searchParams.get("orden"))?u.searchParams.get("orden"):"noticia";
      const letraDe=t=>{const k=normStr(t).replace(/^[^A-Z0-9]+/,"");return /^[A-Z]/.test(k)?k[0]:"#";};
      res.forEach(a=>{a._tit=fichaNoticia(a).titulo;a._clv=ordRss==="medio"?String(a.medio||""):a._tit;});
      if(lt)res=res.filter(a=>letraDe(a._clv)===lt);
      if(q)res=res.filter(a=>matchBool(a.autor+" "+a.titulo+" "+(a.fullTxt||a.texto)+" "+(a.medio||""),q));
      const calcPags=t=>Math.max(1,Math.ceil(String(t||"").length/1800));
    if(p==="/api/exportar_obra"){
      // Cada noticia se exporta como un librito con su ficha (Medio, Noticia, Fecha…) y el texto en párrafos
      const oidQ=Number(u.searchParams.get("oid")||0),titQ=(u.searchParams.get("titulo")||"").trim().toLowerCase();
      let a=titQ?arts.find(x=>String(x.titulo||"").trim().toLowerCase()===titQ||fichaNoticia(x).titulo.toLowerCase()===titQ):null;
      if(!a&&oidQ>0)a=arts[oidQ-1];
      if(!a)return jr({ok:false});
      const fn=fichaNoticia(a),pars=parrafos(fn.cuerpo||fn.titulo);
      const muestra=(" "+pars.slice(0,6).join(" ")+" ").toLowerCase(),cuenta=r=>(muestra.match(r)||[]).length;
      const idi=[["es",/ (el|la|los|las|que|de|y|en) /g],["en",/ (the|and|of|to|is|in|that) /g],["de",/ (der|die|und|das|nicht|ist|mit) /g],["fr",/ (le|les|des|et|est|une|dans) /g],["it",/ (il|che|della|di|non|una|per) /g],["pt",/ (não|uma|para|com|os|em|que) /g],["ca",/ (els|les|amb|una|per|que|és) /g]].map(([k,r])=>[k,cuenta(r)]).sort((x,y)=>y[1]-x[1])[0][0];
      const meta={id:a.id,titulo:fn.titulo,autor:fn.medio,anno:fn.pub,idioma:idi,letra:"",licencia:"Copia privada para lectura personal · © "+fn.medio,uso_permitido:"lectura",cita:fn.medio+" — «"+fn.titulo+"»"+(fn.pub?" ("+fn.pub+")":""),ficha:fn.ficha};
      return jr({ok:true,meta,fragmentos:pars.map((x,i)=>({indice:i+1,cap:"",texto:x,sha256:""}))});
    }
    if(p==="/api/catalogo"){window._adbRssState=null;
      const cmp=(x,y)=>String(x).localeCompare(String(y),"es",{sensitivity:"base",ignorePunctuation:true});
      // A–Z por título (por defecto, como el índice de libros), por medio (y dentro, más nuevas primero) o por fecha
      if(ordRss==="medio")res.sort((x,y)=>cmp(x.medio,y.medio)||(Number(y.ts)||0)-(Number(x.ts)||0));
      else if(ordRss==="fecha")res.sort((x,y)=>(Number(y.ts)||0)-(Number(x.ts)||0));
      else res.sort((x,y)=>cmp(x._tit.replace(/^[^\p{L}\p{N}]+/u,""),y._tit.replace(/^[^\p{L}\p{N}]+/u,"")));
      return jr({obras:res.map(a=>{const fStr=a.ts?new Date(Number(a.ts)).toLocaleDateString("es-ES",{day:"2-digit",month:"2-digit",year:"numeric"}):"";return {id:a.id,autor:ordRss==="medio"?String(a.medio||"")+(fStr?" · "+fStr:""):(fStr?fStr+" · ":"")+a.medio,titulo:a._tit,paginas:calcPags(a.fullTxt||a.texto),completado:false,ultimo:1};})});}
      if(p==="/api/buscar"){
        if(isRssCart()){
            // Mismo orden e ids que /api/catalogo y /api/leer_obra del cartucho RSS (más nuevas primero)
            const qR=(u.searchParams.get("q")||"").trim(),offR=Number(u.searchParams.get("off")||0);
            const t1=normTxt((qR.replace(/"/g,"").split(/\s+/).find(w=>!/^(AND|OR|NOT)$/.test(w))||"").replace(/[*-]/g,""));
            const hits=[];
            arts.forEach((a,i)=>{
                const full=String(a.fullTxt||a.texto||"");
                if(!matchBool(String(a.titulo||"")+" "+String(a.medio||"")+" "+String(a.autor||"")+" "+full,qR))return;
                const fStr=a.ts?new Date(Number(a.ts)).toLocaleDateString("es-ES",{day:"2-digit",month:"2-digit",year:"numeric"}):"";
                const pos=t1?normTxt(full).indexOf(t1):-1;
                const snip=(pos<=140)?full.slice(0,700):("…"+full.slice(Math.max(0,pos-140),pos+560));
                hits.push({id:i+1,autor:(fStr?fStr+" · ":"")+String(a.medio||"Hemeroteca RSS"),obra:String(a.titulo||"Noticia RSS"),fuente:String(a.link||a.medio||""),capitulo:String(a.medio||"Prensa"),pagina:"Noticia",texto:snip,sha256:String(a.sha256||""),obra_id:i+1,cap_inicio:1,tiene_cap:false,obra_inicio:1});
            });
            window._adbColaBusqueda=null;
            return jr(hits.slice(offR,offR+180));
        }
      const q=(u.searchParams.get("q")||"").trim(),off=Number(u.searchParams.get("off")||0);
      const reqKey=q+"|"+off;
      if(window._adbBusInFlight&&window._adbBusInFlightKey===reqKey)return jr(await window._adbBusInFlight);
      const runSearch=async()=>{
        const out=[],myReqId=(window._adbBusSeq=(window._adbBusSeq||0)+1);
        const cgAll=await getCatGlobal(),maxEst=cgAll.length?Math.max(...cgAll.map(x=>Number(x.bloque||1))):130,limB=Math.min(maxBloque,maxEst);
        if(off===0||!Array.isArray(window._adbBloquesQueue)||window._adbUltimaQ!==q){
          const rem=[];for(let k=2;k<=limB;k++)rem.push(k);
          for(let i=rem.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[rem[i],rem[j]]=[rem[j],rem[i]];}
          window._adbBloquesQueue=[1,...rem];
          window._adbSeenObras=new Set();
          window._adbColaBusqueda=[];
          window._adbUltimaQ=q;
        }
        const extraPool=[];
        if(customDbs.hasOwnProperty(getCart())){
          if(off===0){
            const db=await getBloqueDb(1);
            if(db){
              const st=db.prepare("SELECT rowid as id,* FROM corpus_doctrinal");
              while(st.step()){
                const r=st.getAsObject(),txt=cleanMuse(r.contenido||"");if(!txt)continue;
                const oid=Number(r.obra_id_real||r.id||1);if(isObraLeida(oid))continue;
                const arch=String(r.archivo_origen||"");
                if(matchBool(txt+" "+arch+" "+String(r.autor_real||"")+" "+String(r.titulo_real||""),q)){
                  out.push({id:Number(r.id||1),autor:String(r.autor_real||"Local"),obra:String(r.titulo_real||arch),fuente:arch,capitulo:String(r.cap_real||"Sección"),pagina:"Pág. 1",texto:txt.slice(0,700),sha256:r.sha256_fragmento||"0".repeat(64),obra_id:oid,cap_inicio:Number(r.id||1),tiene_cap:true,obra_inicio:Number(r.id_ini_obra||1)});
                  if(out.length>=20)break;
                }
              }
              st.free();
            }
          }
          window._adbBloquesQueue=[];
        }else{
          const pool=getWorkerPool(),nHilos=pool.length;
          let rondas=0;
          while(window._adbBloquesQueue.length>0&&out.length<20&&(rondas<3||out.length===0)){
            if(window._adbBusSeq!==myReqId)return [];
            rondas++;
            const lote=window._adbBloquesQueue.splice(0,nHilos);
            const resLote=await Promise.all(lote.map((bNum,idx)=>queryBloqueWorker(pool[idx],bNum,q)));
            for(const resp of resLote){
              for(const item of (resp.items||[])){
                if(isObraLeida(item.obra_id))continue;
                const oKey=normTxt(item.autor+"|"+item.obra);
                if(window._adbSeenObras.has(oKey)){if(extraPool.length<20)extraPool.push(item);continue;}
                window._adbSeenObras.add(oKey);out.push(item);
                if(out.length>=20)break;
              }
              if(out.length>=20)break;
            }
          }
        }
        if(out.length<20&&extraPool.length)out.push(...extraPool.slice(0,20-out.length));
        for(let i=out.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[out[i],out[j]]=[out[j],out[i]];}
        for(let i=1;i<out.length;i++){if(normTxt(out[i].autor)===normTxt(out[i-1].autor)){const sw=out.findIndex((x,k)=>k>i&&normTxt(x.autor)!==normTxt(out[i-1].autor));if(sw!==-1)[out[i],out[sw]]=[out[sw],out[i]];}}
        window._adbColaBusqueda.push(...out);
        window._adbModoAntologia=null;
        return out;
      };
      window._adbBusInFlightKey=reqKey;
      window._adbBusInFlight=runSearch().finally(()=>{if(window._adbBusInFlightKey===reqKey)window._adbBusInFlight=null;});
      return jr(await window._adbBusInFlight);
    }

    if(p==="/api/leer_obra"){
        const oid=Number(u.searchParams.get("oid")||1),ini=Math.max(1,Number(u.searchParams.get("inicio")||1));
        let idx=Math.max(0,oid-1),esSig=false;
        if(window._adbRssState&&window._adbRssState.baseOid===oid&&ini>1){idx=window._adbRssState.curIdx+1;esSig=true;}
        if(idx>=arts.length)return jr({fragmentos:[]});
        window._adbRssState={baseOid:oid,curIdx:idx};
        const a=arts.at(idx),fn=fichaNoticia(a),allC=[fn.ficha.map(([k,v])=>k+": "+v).join("\n"),...parrafos(fn.cuerpo)];
        const startC=esSig?0:Math.min(allC.length-1,Math.max(0,ini-1)),chunks=allC.slice(startC);
        const frags=await Promise.all(chunks.map(async(pt,k)=>{const pref=(esSig&&k===0)?("\n══════════════════════════════\n"+fn.medio.toUpperCase()+" — "+fn.titulo+(fn.pub?" · "+fn.pub:"")+"\n══════════════════════════════\n\n"):"";return {indice:startC+k+1,texto:pref+pt,sha256:await sha256(a.titulo+"|"+k+"|"+pt)};}));
        const base=esSig&&arts[oid-1]?fichaNoticia(arts[oid-1]):fn; // el visor (y la exportación) siguen en la noticia que se abrió
        return jr({titulo:base.titulo,autor:base.medio,fragmentos:frags});
      }
      return jr([]);
    }
    if(p==="/api/catalogo"){
      const lt=(u.searchParams.get("letra")||"").trim().toUpperCase(),q=(u.searchParams.get("q")||"").trim(),prog=gp().obras||{},all=await getCat(),seenO=new Set();window._adbLetraCat=lt;
      let res=all.filter(o=>{const k=normTxt(o.autor+"|"+o.titulo);if(seenO.has(k))return false;seenO.add(k);return true;}).map(o=>{const st=prog[String(o.id)]||{};return {id:o.id,autor:o.autor,titulo:o.titulo,paginas:o.paginas,completado:Boolean(st.completado),ultimo:Number(st.ultimo||o.inicio)};});
      if(lt)res=res.filter(o=>matchLetra(o.autor,lt));
      if(q)res=res.filter(o=>matchBool(o.autor+" "+o.titulo,q));
      return jr({obras:res.slice(0,1000)});
    }
    if(p==="/api/capitulos"){
      const oid=Number(u.searchParams.get("obra_id")||u.searchParams.get("oid")||0),cg=await getCat(),ob=cg.find(x=>Number(x.id)===oid),db=await getBloqueDb(ob?ob.bloque:1);
      try{const st=db.prepare("SELECT c.rowid as id,c.obra_id,c.titulo_cap,COALESCE((SELECT MIN(d.id) FROM corpus_doctrinal d WHERE d.obra_id_real=c.obra_id AND d.indice_fragmento>=c.frag_inicio),c.frag_inicio) as frag_inicio FROM capitulos c WHERE c.obra_id=? ORDER BY c.frag_inicio");st.bind([oid]);const caps=[];while(st.step()){const x=st.getAsObject();x.inicio=x.frag_inicio;x.titulo=x.titulo_cap;caps.push(x);}st.free();return jr(caps);}catch(e){return jr([]);}
    }
    if(p==="/api/buscar"){
      const q=(u.searchParams.get("q")||"").trim(),off=Number(u.searchParams.get("off")||0),out=[];
      const cgAll=await getCatGlobal(),maxEst=cgAll.length?Math.max(...cgAll.map(x=>Number(x.bloque||1))):130,limB=Math.min(maxBloque,maxEst);
      const todos=[];for(let k=1;k<=limB;k++)todos.push(k);
      for(let i=todos.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[todos[i],todos[j]]=[todos[j],todos[i]];}
      const ordenBloques=q?todos:todos.slice(0,8),cuotaBloque=q?8:7;
      let skip=0;const seenObraGlobal=new Set(),extraPool=[];
      for(const b of ordenBloques){
        const db=await getBloqueDb(b);if(!db)continue;
        const st=db.prepare("SELECT rowid as id,* FROM corpus_doctrinal ORDER BY RANDOM()");let enEste=0;
        while(st.step()){
          const r=st.getAsObject(),txt=cleanMuse(r.contenido||"");if(!txt)continue;
          const oid=Number(r.obra_id_real||r.id||1);if(isObraLeida(oid))continue;
          const arch=String(r.archivo_origen||"");
          if(matchBool(txt+" "+arch+" "+String(r.autor_real||"")+" "+String(r.titulo_real||""),q)){
            const obraKey=normTxt(String(r.autor_real||"")+"|"+String(r.titulo_real||arch));
            const aut=String(r.autor_real||"Corpus CC0"),tit=String(r.titulo_real||arch||"Documento"),h=r.sha256_fragmento||await sha256(txt);
            const idxF=Number(r.indice_fragmento||r.id||1),fIni=Number(r.frag_ini_obra||1),fFin=Number(r.frag_fin_obra||idxF);
            const totPags=Math.max(1,Math.round((fFin-fIni+1)/3)),pagAct=Math.min(totPags,Math.max(1,Math.round((idxF-fIni+1)/3)));
            const capNom=r.cap_real?cleanMuse(r.cap_real):"Sección general",fuenteNom=arch.replace(/\.md$/i,"").replace(/_/g," ");
            const idGlob=Number(r.id||1),idObraIni=Number(r.id_ini_obra||fIni||idGlob);
            const t1=normTxt((q.split(/\s+/).at(0)||"").replace(/[^a-z0-9áéíóúüñ]/gi,""));
            const pos=t1?normTxt(txt).indexOf(t1):-1;
            const snip=(!q||pos<=140)?txt.slice(0,700):("…"+txt.slice(Math.max(0,pos-140),pos+560));
            const item={id:idGlob,autor:aut,obra:tit,fuente:fuenteNom,capitulo:capNom,pagina:"Pág. "+pagAct+" de "+totPags,texto:snip,sha256:h,obra_id:oid,cap_inicio:idGlob,tiene_cap:true,obra_inicio:idObraIni};
            if(seenObraGlobal.has(obraKey)){if(extraPool.length<50)extraPool.push(item);continue;}
            if(skip++<off)continue;
            seenObraGlobal.add(obraKey);out.push(item);
            enEste++;if(enEste>=cuotaBloque||out.length>=50)break;
          }
        }
        st.free();if(out.length>=50||customDbs.hasOwnProperty(getCart()))break;
      }
      if(out.length<50&&extraPool.length)out.push(...extraPool.slice(0,50-out.length));
      for(let i=out.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[out[i],out[j]]=[out[j],out[i]];}
      for(let i=1;i<out.length;i++){if(normTxt(out[i].autor)===normTxt(out[i-1].autor)){const sw=out.findIndex((x,k)=>k>i&&normTxt(x.autor)!==normTxt(out[i-1].autor));if(sw!==-1)[out[i],out[sw]]=[out[sw],out[i]];}}
      if(off===0||!Array.isArray(window._adbColaBusqueda)){window._adbColaBusqueda=out.slice();window._adbUltimaQ=q;}
      else window._adbColaBusqueda.push(...out);
      window._adbModoAntologia=null;
      return jr(out);
    }
    if(p==="/api/leer_obra"){
      const oid=Number(u.searchParams.get("oid")||0),ini=Number(u.searchParams.get("inicio")||0);
      if(window._adbModoAntologia&&Array.isArray(window._adbColaBusqueda)){
        const ant=window._adbModoAntologia,item=window._adbColaBusqueda[ant.idx];
        if(!item)return jr({fragmentos:[]});
        const esSalto=(ini>1&&ant.finCap&&ini>ant.finCap);
        let curIdx=ant.idx,startF=ini>0?ini:Number(item.cap_inicio);
        if(esSalto){
          curIdx=ant.idx+1;
          if(curIdx>=window._adbColaBusqueda.length){
            const mas=await (await fetch("/api/buscar?q="+encodeURIComponent(window._adbUltimaQ||"")+"&off="+window._adbColaBusqueda.length)).json();
            if(Array.isArray(mas)&&mas.length)window._adbColaBusqueda.push(...mas);
          }
          const nextIt=window._adbColaBusqueda[curIdx];
          if(!nextIt){window._adbModoAntologia=null;return jr({fragmentos:[{indice:ini,texto:"Fin de los capítulos encontrados en esta búsqueda.",sha256:"0".repeat(64)}]});}
          ant.idx=curIdx;ant.finCap=null;startF=Number(nextIt.cap_inicio);
        }
        const actIt=window._adbColaBusqueda[curIdx],dbA=await getBloqueDb(Math.max(1,Math.ceil(startF/15000)));
        if(dbA){
          const stC=dbA.prepare("SELECT id,contenido,sha256_fragmento,autor_real,titulo_real,cap_real FROM corpus_doctrinal WHERE id BETWEEN ? AND ? ORDER BY id");stC.bind([startF,startF+35]);
          const fragsA=[];let capBase=null,lastIdA=startF;
          while(stC.step()){
            const r=stC.getAsObject();if(capBase===null)capBase=String(r.cap_real||"");
            if(capBase&&String(r.cap_real||"")!==capBase){ant.finCap=lastIdA;break;}
            let txt=cleanMuse(r.contenido||"");
            if(fragsA.length===0&&(curIdx>0||esSalto))txt="\n══════════════════════════════\n["+(curIdx+1)+"/"+window._adbColaBusqueda.length+"] "+String(r.autor_real||actIt.autor).toUpperCase()+" — "+String(r.titulo_real||actIt.obra)+(capBase?" · "+capBase:"")+"\n══════════════════════════════\n\n"+txt;
            lastIdA=Number(r.id);fragsA.push({indice:lastIdA,texto:txt,sha256:String(r.sha256_fragmento||"0".repeat(64))});
          }
          stC.free();if(!ant.finCap)ant.finCap=lastIdA;
          if(fragsA.length)return jr({titulo:actIt.obra,autor:actIt.autor,fragmentos:fragsA});
        }
      }
      if(window._adbBiblioCompletada&&ini>1)return jr({fragmentos:[]});
      window._adbBiblioCompletada=false;
      const cg=await getCat(),obMeta=cg.find(x=>Number(x.id)===oid||(ini>1&&Number(x.inicio)===ini));
      let startId=(ini<=1&&obMeta)?Number(obMeta.inicio):(ini>0?ini:(obMeta?Number(obMeta.inicio):1));
      let bNum=Math.max(1,Math.ceil(startId/15000)),db=await getBloqueDb(bNum);
      if(!db&&ini>1){
        const db1=await getBloqueDb(1),prog=gp().obras||{};let nextUnreadId=null;
        if(db1){const sU=db1.prepare("SELECT DISTINCT obra_id_real,id_ini_obra FROM corpus_doctrinal WHERE obra_id_real IS NOT NULL ORDER BY id ASC");while(sU.step()){const rw=sU.getAsObject();if(!prog[String(rw.obra_id_real)]?.completado){nextUnreadId=Number(rw.id_ini_obra||1);break;}}sU.free();}
        if(nextUnreadId){startId=nextUnreadId;bNum=1;db=db1;}
        else{window._adbBiblioCompletada=true;return jr({titulo:"Biblioteca completada",autor:"The Anarchist Database",fragmentos:[{indice:startId,texto:"Has leído toda la biblioteca anarquista, resetea los libros leídos para volver a empezar.",sha256:"0".repeat(64)}]});}
      }
      if(db){
        const stO=db.prepare("SELECT rowid as id,* FROM obras WHERE rowid=?");stO.bind([oid]);const o=stO.step()?normObra(stO.getAsObject()):null;stO.free();
        const SQL_FR="SELECT id,indice_fragmento,contenido,sha256_fragmento,autor_real,titulo_real,obra_id_real,frag_fin_obra FROM corpus_doctrinal WHERE id BETWEEN ? AND ? ORDER BY id";
        const leerRango=(dbX)=>{const st=dbX.prepare(SQL_FR);st.bind([startId,startId+44]);const rs=[];while(st.step())rs.push(st.getAsObject());st.free();return rs;};
        const rowsAll=leerRango(db);
        // Si el tramo de 45 párrafos cruza al bloque siguiente (15.000 párrafos por bloque), completarlo desde ese bloque
        if(Math.ceil((startId+44)/15000)>bNum){const dbNext=await getBloqueDb(bNum+1);if(dbNext)rowsAll.push(...leerRango(dbNext));}
        // Acumular TODOS los párrafos del tramo que pertenecen a la obra en curso (NO declarar frags dentro del bucle: devolvía 1 párrafo por petición)
        const frags=[];let fAut=null,fTit=null,prevOid=o?o.id:null,lastId=startId,lastFin=o?o.frag_fin:0;
        for(const r of rowsAll){
          if(!fAut&&r.autor_real)fAut=r.autor_real;if(!fTit&&r.titulo_real)fTit=r.titulo_real;
          const curOid=Number(r.obra_id_real||prevOid||0);
          if(prevOid&&curOid&&curOid!==prevOid)break;
          prevOid=curOid;lastId=Number(r.id||lastId);lastFin=Number(r.frag_fin_obra||lastFin);
          frags.push({indice:Number(r.id),texto:cleanMuse(r.contenido||""),sha256:String(r.sha256_fragmento||"0".repeat(64))});
        }
        if(frags.length){
          regLectura(prevOid||oid,lastId,lastFin);
          return jr({titulo:o?o.titulo:(fTit||"Lectura de corpus"),autor:o?o.autor:(fAut||"Corpus CC0"),fragmentos:frags});
        }
      }
        const ltAct=(window._adbLetraCat||"").trim().toUpperCase();
        const sigOb=cg.find(x=>Number(x.id)>oid&&(!ltAct||String(x.letra||"").toUpperCase()===ltAct));
        if(sigOb){
            return jr({titulo:sigOb.titulo,autor:sigOb.autor,fragmentos:[],siguiente_oid:Number(sigOb.id),siguiente_inicio:Number(sigOb.inicio)});
        }
        return jr({fragmentos:[]});
    }
    return jr({ok:true});
  };
})();
