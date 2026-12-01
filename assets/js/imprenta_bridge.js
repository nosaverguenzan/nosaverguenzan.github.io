(function(){
  const FK="adb_web_feeds_v12", AK="adb_web_rss_arts_v9", CK="adb_web_cart_v12", PK="adb_web_progreso_v2";
  const REAL_RSS=[
    {nombre:"Ustedes NOS AVERGÜENZAN",url:"https://nosaverguenzan.org"+"/feed.xml"},
    {nombre:"The Anarchist Library (ES)",url:"https://theanarchistlibrary.org"+"/feed"},
    {nombre:"The Anarchist Library (EN)",url:"https://theanarchistlibrary.org"+"/feed"},
    {nombre:"Alasbarricadas",url:"https://alasbarricadas.org"+"/noticias/rss.xml"},
    {nombre:"Todo Por Hacer",url:"https://todoporhacer.org"+"/feed/"},
    {nombre:"Rojo y Negro (CGT)",url:"https://rojoynegro.info"+"/feed/"},
    {nombre:"Briega",url:"https://briega.org"+"/rss.xml"},
    {nombre:"El Salto Diario",url:"https://elsaltodiario.com"+"/rss"},
    {nombre:"CNT",url:"https://cnt.es"+"/feed/"},
    {nombre:"Portaloaca",url:"https://portaloaca.com"+"/feed/"},
    {nombre:"Regeneración Libertaria",url:"https://regeneracionlibertaria.org"+"/feed/"},
    {nombre:"CrimethInc. (ES)",url:"https://crimethinc.com"+"/feed"},
    {nombre:"Libcom.org",url:"https://libcom.org"+"/rss.xml"},
    {nombre:"Freedom News UK",url:"https://freedomnews.org.uk"+"/feed/"},
    {nombre:"Roar Magazine",url:"https://roarmag.org"+"/feed/"}
  ];
  const CARTS=["bloque_001.sqlite (Catálogo + Corpus Web)","rss_feed.sqlite (Hemeroteca RSS Local)"];
  const customDbs={}, blockCache=new Map();
  let maxBloque=999, sqlModP=null, catGlobalP=null;

  const navType=performance.getEntriesByType("navigation").at(0)?.type;
  if(navType==="reload"&&!sessionStorage.getItem("adb_keep_cart"))localStorage.setItem(CK,CARTS.at(0));
  sessionStorage.removeItem("adb_keep_cart");

  const getCart=()=>{const v=localStorage.getItem(CK);return (v&&CARTS.includes(v))?v:CARTS.at(0);};
  const setCart=c=>{localStorage.setItem(CK,c);const s=document.getElementById("sel-cart");if(s)s.value=c;};
  const isRssCart=()=>getCart().toLowerCase().includes("rss");

  const gf=()=>{try{const s=localStorage.getItem(FK);if(s){const p=JSON.parse(s);if(Array.isArray(p)&&p.length)return p;}}catch(e){}localStorage.setItem(FK,JSON.stringify(REAL_RSS));return REAL_RSS;};
  const sf=a=>localStorage.setItem(FK,JSON.stringify(a));
  const ga=()=>{try{return JSON.parse(localStorage.getItem(AK)||"[]");}catch(e){return[];}};
  const sa=a=>localStorage.setItem(AK,JSON.stringify(a.slice(0,1000)));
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
  const getCatGlobal=()=>{if(!catGlobalP)catGlobalP=_f("/assets/db/catalogo_global.json?v=30").then(r=>r.ok?r.json():[]).catch(()=>[]);return catGlobalP;};

  const getBloqueDb=async(bNum=1)=>{
    const act=getCart();if(customDbs[act])return customDbs[act];
    if(bNum>maxBloque)return null;
    if(blockCache.has(bNum)){const d=blockCache.get(bNum);blockCache.delete(bNum);blockCache.set(bNum,d);return d;}
    const pad=String(bNum).padStart(3,"0");
    const url=bNum===1?"/assets/db/bloque_001.sqlite?v=30":("https://huggingface.co"+"/datasets/NosAverguenzan/anarchist-db-corpus/resolve/main/bloques_adb/bloque_"+pad+".sqlite.gz?download=true");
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
  document.addEventListener("change",async e=>{
    if(!e.target||e.target.type!=="file"||!e.target.files?.length)return;
    const file=e.target.files.item(0);
    let buf=await file.arrayBuffer();
    if(file.name.endsWith(".gz")&&"DecompressionStream" in window){
      buf=await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
    }
    const SQL=await getSqlMod();
    const cname=file.name.replace(/\.gz$/,"")+" (Importado Local)";
    customDbs[cname]=new SQL.Database(new Uint8Array(buf));
    if(!CARTS.includes(cname))CARTS.push(cname);
    setCart(cname);
    const sel=document.getElementById("sel-cart");
    if(sel){
      const o=document.createElement("option");
      o.value=cname;o.textContent=cname;o.selected=true;
      sel.appendChild(o);
    }
  },true);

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
    let busCargando=false;
    const cargarMasBus=async()=>{
      if(busCargando||!Array.isArray(window._adbBloquesQueue)||!window._adbBloquesQueue.length)return;
      const box=document.getElementById("res");
      if(!box||box.offsetParent===null||!box.querySelector('.cita'))return;
      busCargando=true;
      const prevBtn=document.getElementById("adb-more-bus");
      if(prevBtn)prevBtn.textContent="Buscando siguientes 20 en "+window._adbBloquesQueue.length+" tomos restantes...";
      try{
        if(typeof buscar==="function"){await buscar(true);}
        else{
          const r=await fetch("/api/buscar?q="+encodeURIComponent(window._adbUltimaQ||"")+"&off="+(window._adbColaBusqueda?.length||20));
          const arr=await r.json();
          if(Array.isArray(arr)&&arr.length){
            const base=box.querySelectorAll(".cita").length;
            arr.forEach((c,idx)=>{
              const d=document.createElement("div");d.className="cita";
              d.innerHTML='<div class="meta"><strong>'+c.autor+'</strong></div><h3>'+(base+idx+1)+'. '+c.obra+'</h3><div class="meta">'+c.fuente+' · '+c.capitulo+' · '+c.pagina+' · SHA-256: '+c.sha256+'</div><p>'+c.texto+'</p><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px"><button type="button" class="btno" onclick="abrirLector('+c.obra_id+','+c.cap_inicio+')">Ir al capítulo</button><button type="button" class="btno" onclick="abrirLector('+c.obra_id+','+c.obra_inicio+')">Leer obra entera</button></div>';
              box.appendChild(d);
            });
          }
        }
      }finally{busCargando=false;pintarPieBus();}
    };
    const pintarPieBus=()=>{
      const box=document.getElementById("res");if(!box)return;
      let pie=document.getElementById("adb-more-bus");
      const quedan=Array.isArray(window._adbBloquesQueue)?window._adbBloquesQueue.length:0;
      if(!quedan){if(pie)pie.textContent="Fin de resultados: todos los tomos revisados.";return;}
      if(!pie){
        pie=document.createElement("button");pie.id="adb-more-bus";pie.type="button";pie.className="btno";
        pie.style.cssText="display:block;width:100%;margin:14px 0;padding:10px;font-weight:bold";
        pie.onclick=cargarMasBus;
      }
      pie.textContent="↓ Cargar siguientes 20 resultados ("+quedan+" tomos por revisar)";
      if(box.lastElementChild!==pie)box.appendChild(pie);
    };
    const resBox=document.getElementById("res");
    if(resBox)new MutationObserver(pintarPieBus).observe(resBox,{childList:true});
    window.addEventListener("scroll",()=>{
      if((window.innerHeight+window.scrollY)>=document.body.offsetHeight-220)cargarMasBus();
    },{passive:true});

    window.expObra=function(fmt){
      const tit=(document.getElementById("ltit")?.textContent||"obra").trim();
      const frags=Array.from(document.querySelectorAll("#ltxt .frag")).map(el=>{
        const c=el.cloneNode(true),m=c.querySelector(".meta");if(m)m.remove();return c.innerText.trim();
      }).filter(Boolean).join("\n\n");
      if(!frags)return;
      if(fmt==="print"){
        let ifr=document.getElementById("adb-print-ifr");
        if(!ifr){ifr=document.createElement("iframe");ifr.id="adb-print-ifr";ifr.style.display="none";document.body.appendChild(ifr);}
        const doc=ifr.contentWindow.document;
        doc.open();
        doc.write("<!doctype html><html><head><meta charset='utf-8'><title>"+tit+"</title></head><body><h1>"+tit+"</h1><pre style='white-space:pre-wrap'>"+frags.replace(/</g,"&lt;")+"</pre></body></html>");
        doc.close();ifr.contentWindow.focus();setTimeout(()=>ifr.contentWindow.print(),250);return;
      }
      const blob=new Blob(["# "+tit+"\n\n"+frags],{type:"text/markdown;charset=utf-8"});
      const a=document.createElement("a");a.href=URL.createObjectURL(blob);
      a.download=tit.replace(/[^a-z0-9_-]/gi,"_").slice(0,50)+(fmt==="epub"?".html":".md");a.click();
    };
    const addHashBtn=()=>{
      const zBtn=Array.from(document.querySelectorAll("button")).find(b=>b.textContent.trim()==="Z");
      if(zBtn&&zBtn.parentElement&&!Array.from(zBtn.parentElement.querySelectorAll("button")).some(b=>b.textContent.trim()==="#")){
        const hb=zBtn.cloneNode(true);hb.textContent="#";hb.title="Números y símbolos";
        hb.onclick=()=>{if(typeof filCat==="function")filCat("#");else if(typeof setLetra==="function")setLetra("#");};
        zBtn.parentElement.appendChild(hb);
      }
    };
    addHashBtn();new MutationObserver(addHashBtn).observe(document.body,{childList:true,subtree:true});
    const ltxt=document.getElementById("ltxt");
    if(ltxt)new MutationObserver(()=>{const fs=ltxt.querySelectorAll(".frag");if(fs.length>120)for(let i=0;i<40;i++)fs[i].remove();}).observe(ltxt,{childList:true});
    ["res","cat-box"].forEach(rid=>{
      const box=document.getElementById(rid);if(!box)return;
      new MutationObserver(()=>{
        box.querySelectorAll(".cita,.card,.item").forEach(card=>{
          if(card.dataset.adbX)return;
          const btn=card.querySelector("button[onclick*='abrirLector']");
          const parts=String(btn?.getAttribute("onclick")||"").split("abrirLector(");
          if(parts.length<2)return;
          const oid=Number(parts.at(1).split(",").at(0));if(!oid)return;
          card.dataset.adbX="1";card.style.position="relative";
          const xb=document.createElement("button");xb.type="button";xb.textContent="✕";xb.title="Ocultar leído";
          xb.style.cssText="position:absolute;top:6px;right:6px;padding:1px 6px;font-size:.72rem;border:1px solid #999;background:#fff;color:#444;cursor:pointer";
          xb.onclick=ev=>{ev.stopPropagation();marcarObraLeida(oid);card.remove();};
          card.appendChild(xb);
        });
      }).observe(box,{childList:true,subtree:true});
    });
    const host=document.getElementById("rss-last-sync");
    if(host&&!document.getElementById("adb-rss-arch-bar")){
      const bar=document.createElement("div");bar.id="adb-rss-arch-bar";
      bar.style.cssText="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:10px 0;padding:10px;border:1px solid #000;background:#f8f8f8;font-size:.82rem";
      bar.innerHTML='<strong>Hemeroteca:</strong><select id="adb-rss-dias" style="padding:4px;border:1px solid #000"><option value="7">7 días</option><option value="15">15 días</option><option value="30" selected>30 días</option><option value="0">Todas</option></select><button type="button" class="btno" id="adb-rss-clean-old">Purgar antiguas</button><button type="button" class="btno" id="adb-rss-dl-all">↓ Descargar (.MD)</button><span id="adb-rss-arch-msg" style="font-weight:bold"></span>';
      host.parentNode.insertBefore(bar,host.nextSibling);
      document.getElementById("adb-rss-clean-old").onclick=()=>{
        const dias=Number(document.getElementById("adb-rss-dias").value),arts=ga();
        if(dias===0){sa([]);document.getElementById("adb-rss-arch-msg").textContent="Vaciada.";return;}
        const keep=arts.filter(a=>(a.ts||Date.now())>=Date.now()-(dias*86400000));sa(keep);
        document.getElementById("adb-rss-arch-msg").textContent=(arts.length-keep.length)+" eliminadas.";
      };
      document.getElementById("adb-rss-dl-all").onclick=()=>{
        const arts=ga();if(!arts.length)return;
        const md="# Hemeroteca Libre\n\n"+arts.map((a,i)=>"## "+(i+1)+". "+a.titulo+"\n"+(a.fullTxt||a.texto)).join("\n\n---\n\n");
        const el=document.createElement("a");el.href=URL.createObjectURL(new Blob([md],{type:"text/markdown;charset=utf-8"}));
        el.download="hemeroteca_rss.md";el.click();
      };
    }
  });

  async function fetchFullRssBody(link,fallback){
    if(!link||!link.startsWith("http"))return fallback;
    try{
      const c=new AbortController(),t=setTimeout(()=>c.abort(),7000);
      const r=await _f("https://jina.ai"+link,{signal:c.signal});clearTimeout(t);
      if(r.ok){
        const body=(await r.text()).split(/Markdown Content:/i).pop().replace(/!\[[^\]]*\]\([^)]*\)/g,"").trim();
        if(body.length>fallback.length)return body.slice(0,22000);
      }
    }catch(e){}
    return fallback;
  }
  async function syncOneFeed(f,arts,seen){
    let added=0;
    const proxies=[f.url,"https://allorigins.win"+"/raw?url="+encodeURIComponent(f.url),"https://corsproxy.io"+"/?url="+encodeURIComponent(f.url),"https://codetabs.com"+"/v1/proxy?quest="+encodeURIComponent(f.url)];
    for(const target of proxies){
      try{
        const c=new AbortController(),t=setTimeout(()=>c.abort(),10000);
        const r=await _f(target,{signal:c.signal});clearTimeout(t);
        if(!r.ok)continue;
        const tx=await r.text();if(!tx.includes("<item")&&!tx.includes("<entry"))continue;
        const doc=new DOMParser().parseFromString(tx,"text/xml"),nuevos=[];
        for(const [idx,it] of Array.from(doc.querySelectorAll("item,entry")).entries()){
          if(idx>=20)break;
          const tit=(it.querySelector("title")?.textContent||"").trim();
          const link=(it.querySelector("link")?.textContent||it.querySelector("link")?.getAttribute("href")||"").trim();
          const ts=Date.parse((it.querySelector("pubDate,published,updated")?.textContent||"").trim())||Date.now();
          const rc=(it.querySelector("creator,author > name,author")?.textContent||"").trim();
          const desc=(it.getElementsByTagNameNS("*","encoded")?.textContent||it.querySelector("content,description,summary")?.textContent||"").replace(/<[^>]+>/g," ").replace(/\s+/g," ").trim().slice(0,18000);
          if(tit&&!seen.has(tit)){seen.add(tit);nuevos.push({ts,medio:f.nombre,autor:(rc&&rc.length<80?rc:tit),titulo:tit,link,desc:desc||tit});}
        }
        for(let i=0;i<nuevos.length;i+=4){
          const batch=await Promise.all(nuevos.slice(i,i+4).map(async n=>{
            const full=n.desc.length<900?await fetchFullRssBody(n.link,n.desc):n.desc;
            const h=await sha256(n.medio+"|"+n.titulo+"|"+full);
            return {id:0,ts:n.ts,medio:n.medio,autor:n.autor,titulo:n.titulo,link:n.link,texto:n.desc,fullTxt:full,sha256:h};
          }));
          arts.push(...batch);added+=batch.length;
        }
        return added;
      }catch(e){}
    }
    return added;
  }
  window.fetch=async function(inp,ini){
    const us=typeof inp==="string"?inp:inp.url;
    if(!us.startsWith("/api/"))return _f(inp,ini);
    const u=new URL(us,location.origin),p=u.pathname;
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
    if(p==="/api/feeds")return jr({feeds:gf(),last_sync:localStorage.getItem("adb_web_ls")||"Guardado en tu navegador"});
    if(p==="/api/feeds/add"){const b=JSON.parse(ini.body||"{}"),fu=(b.url||"").trim(),fn=(b.nombre||fu).trim(),l=gf();if(fu&&!l.some(x=>x.url.replace(/\/+$/,"").toLowerCase()===fu.replace(/\/+$/,"").toLowerCase())){l.push({nombre:fn,url:fu});sf(l);return jr({ok:true,added:true});}return jr({ok:true,added:false});}
    if(p==="/api/feeds/del"){const fu=(JSON.parse(ini.body||"{}").url||"").trim().replace(/\/+$/,"").toLowerCase();sf(gf().filter(x=>x.url.replace(/\/+$/,"").toLowerCase()!==fu));return jr({ok:true});}
    if(p==="/api/purgar_rss"){const l=gf(),seen=new Set(),clean=[];let elim=0;l.forEach(x=>{const k=x.url.replace(/\/+$/,"").toLowerCase();if(!seen.has(k)){seen.add(k);clean.push(x);}else elim++;});sf(clean);return jr({ok:true,eliminadas:elim});}
    if(p==="/api/feeds/import_xml"){const xml=new DOMParser().parseFromString(ini.body||"","text/xml"),l=gf(),seen=new Set(l.map(x=>x.url.replace(/\/+$/,"").toLowerCase()));let added=0;xml.querySelectorAll("outline[xmlUrl],outline[xmlurl]").forEach(e=>{const xu=(e.getAttribute("xmlUrl")||e.getAttribute("xmlurl")||"").trim(),xn=(e.getAttribute("title")||e.getAttribute("text")||xu).trim(),k=xu.replace(/\/+$/,"").toLowerCase();if(xu&&!seen.has(k)){seen.add(k);l.push({nombre:xn,url:xu});added++;}});sf(l);return jr({ok:true,added});}
    if(p==="/api/sincronizar_rss"){const arts=ga(),seen=new Set(arts.map(a=>a.titulo)),allFeeds=gf();let nuevos=0;for(let i=0;i<allFeeds.length;i+=4){const counts=await Promise.all(allFeeds.slice(i,i+4).map(f=>syncOneFeed(f,arts,seen)));nuevos+=counts.reduce((a,b)=>a+b,0);}arts.sort((a,b)=>(b.ts||0)-(a.ts||0));arts.forEach((a,i)=>{a.id=i+1;});sa(arts);localStorage.setItem("adb_web_ls",new Date().toLocaleString("es-ES"));return jr({ok:true,nuevos});}

    if(isRssCart()){
      const arts=ga();arts.forEach((a,i)=>{a.id=i+1;});
      const lt=(u.searchParams.get("letra")||"").trim().toUpperCase(),q=(u.searchParams.get("q")||"").trim(),off=Number(u.searchParams.get("off")||0);
      let res=arts.filter(a=>!isObraLeida(a.id));
      if(lt)res=res.filter(a=>matchLetra(a.autor||a.titulo,lt));
      if(q)res=res.filter(a=>matchBool(a.autor+" "+a.titulo+" "+(a.fullTxt||a.texto)+" "+(a.medio||""),q));
      const calcPags=t=>Math.max(1,Math.ceil(String(t||"").length/1800));
      if(p==="/api/catalogo"){window._adbRssState=null;return jr({obras:res.map(a=>({id:a.id,autor:a.autor,titulo:a.titulo,paginas:calcPags(a.texto),completado:false,ultimo:1}))});}
      if(p==="/api/buscar"){
      const q=(u.searchParams.get("q")||"").trim(),off=Number(u.searchParams.get("off")||0),out=[];
      const cgAll=await getCatGlobal(),maxEst=cgAll.length?Math.max(...cgAll.map(x=>Number(x.bloque||1))):130,limB=Math.min(maxBloque,maxEst);
      if(off===0||!Array.isArray(window._adbBloquesQueue)||window._adbUltimaQ!==q){
        const todos=[];for(let k=1;k<=limB;k++)todos.push(k);
        for(let i=todos.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[todos[i],todos[j]]=[todos[j],todos[i]];}
        window._adbBloquesQueue=todos;window._adbSeenObras=new Set();window._adbColaBusqueda=[];window._adbUltimaQ=q;
      }
      const extraPool=[];let bloquesLeidos=0;
      while(window._adbBloquesQueue.length>0&&out.length<20&&bloquesLeidos<1){
        const b=window._adbBloquesQueue.shift();bloquesLeidos++;
        const db=await getBloqueDb(b);if(!db)continue;
        const rndOff=Math.floor(Math.random()*9000);const st=db.prepare("SELECT rowid as id,* FROM corpus_doctrinal LIMIT 6000 OFFSET "+rndOff);let enEste=0;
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
            if(window._adbSeenObras.has(obraKey)){if(extraPool.length<20)extraPool.push(item);continue;}
            window._adbSeenObras.add(obraKey);out.push(item);
            enEste++;if(enEste>=7||out.length>=20)break;
          }
        }
        st.free();if(customDbs.hasOwnProperty(getCart()))break;
      }
      if(out.length<20&&extraPool.length)out.push(...extraPool.slice(0,20-out.length));
      for(let i=out.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[out[i],out[j]]=[out[j],out[i]];}
      for(let i=1;i<out.length;i++){if(normTxt(out[i].autor)===normTxt(out[i-1].autor)){const sw=out.findIndex((x,k)=>k>i&&normTxt(x.autor)!==normTxt(out[i-1].autor));if(sw!==-1)[out[i],out[sw]]=[out[sw],out[i]];}}
      window._adbColaBusqueda.push(...out);
      window._adbModoAntologia=null;
      return jr(out);
    }

    if(p==="/api/leer_obra"){
        const oid=Number(u.searchParams.get("oid")||1),ini=Math.max(1,Number(u.searchParams.get("inicio")||1));
        let idx=Math.max(0,oid-1),esSig=false;
        if(window._adbRssState&&window._adbRssState.baseOid===oid&&ini>1){idx=window._adbRssState.curIdx+1;esSig=true;}
        if(idx>=arts.length)return jr({fragmentos:[]});
        window._adbRssState={baseOid:oid,curIdx:idx};
        const a=arts.at(idx),fullTxt=a.fullTxt||a.texto||"",allC=[];for(let pos=0;pos<fullTxt.length;pos+=950)allC.push(fullTxt.slice(pos,pos+950));if(!allC.length)allC.push(fullTxt);
        const startC=esSig?0:Math.min(allC.length-1,Math.max(0,ini-1)),chunks=allC.slice(startC);
        const frags=await Promise.all(chunks.map(async(pt,k)=>{const pref=(esSig&&k===0)?("\n══════════════════════════════\n"+String(a.medio||"Prensa Libre").toUpperCase()+" — "+a.titulo+"\n══════════════════════════════\n\n"):"";return {indice:startC+k+1,texto:pref+pt,sha256:await sha256(a.titulo+"|"+k+"|"+pt)};}));
        return jr({titulo:a.titulo,autor:a.autor,fragmentos:frags});
      }
      return jr([]);
    }
    if(p==="/api/catalogo"){
      const lt=(u.searchParams.get("letra")||"").trim().toUpperCase(),q=(u.searchParams.get("q")||"").trim(),prog=gp().obras||{},all=await getCatGlobal(),seenO=new Set();
      let res=all.filter(o=>{const k=normTxt(o.autor+"|"+o.titulo);if(seenO.has(k))return false;seenO.add(k);return true;}).map(o=>{const st=prog[String(o.id)]||{};return {id:o.id,autor:o.autor,titulo:o.titulo,paginas:o.paginas,completado:Boolean(st.completado),ultimo:Number(st.ultimo||o.inicio)};});
      if(lt)res=res.filter(o=>matchLetra(o.autor,lt));
      if(q)res=res.filter(o=>matchBool(o.autor+" "+o.titulo,q));
      return jr({obras:res.slice(0,300)});
    }
    if(p==="/api/capitulos"){
      const oid=Number(u.searchParams.get("obra_id")||0),cg=await getCatGlobal(),ob=cg.find(x=>Number(x.id)===oid),db=await getBloqueDb(ob?ob.bloque:1);
      try{const st=db.prepare("SELECT c.rowid as id,c.obra_id,c.titulo_cap,COALESCE((SELECT MIN(d.id) FROM corpus_doctrinal d WHERE d.obra_id_real=c.obra_id AND d.indice_fragmento>=c.frag_inicio),c.frag_inicio) as frag_inicio FROM capitulos c WHERE c.obra_id=? ORDER BY c.frag_inicio");st.bind([oid]);const caps=[];while(st.step())caps.push(st.getAsObject());st.free();return jr(caps);}catch(e){return jr([]);}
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
      const cg=await getCatGlobal(),obMeta=cg.find(x=>Number(x.id)===oid||(ini>1&&Number(x.inicio)===ini));
      let startId=(ini<=1&&obMeta)?Number(obMeta.inicio):(ini>0?ini:(oid>0?oid:1));
      let bNum=Math.max(1,Math.ceil(startId/15000)),db=await getBloqueDb(bNum);
      if(!db&&ini>1){
        const db1=await getBloqueDb(1),prog=gp().obras||{};let nextUnreadId=null;
        if(db1){const sU=db1.prepare("SELECT DISTINCT obra_id_real,id_ini_obra FROM corpus_doctrinal WHERE obra_id_real IS NOT NULL ORDER BY id ASC");while(sU.step()){const rw=sU.getAsObject();if(!prog[String(rw.obra_id_real)]?.completado){nextUnreadId=Number(rw.id_ini_obra||1);break;}}sU.free();}
        if(nextUnreadId){startId=nextUnreadId;bNum=1;db=db1;}
        else{window._adbBiblioCompletada=true;return jr({titulo:"Biblioteca completada",autor:"The Anarchist Database",fragmentos:[{indice:startId,texto:"Has leído toda la biblioteca anarquista, resetea los libros leídos para volver a empezar.",sha256:"0".repeat(64)}]});}
      }
      if(db){
        const stO=db.prepare("SELECT rowid as id,* FROM obras WHERE rowid=?");stO.bind([oid]);const o=stO.step()?normObra(stO.getAsObject()):null;stO.free();
        const stF=db.prepare("SELECT id,indice_fragmento,contenido,sha256_fragmento,autor_real,titulo_real,obra_id_real,frag_fin_obra FROM corpus_doctrinal WHERE id BETWEEN ? AND ? ORDER BY id");stF.bind([startId,startId+44]);
        const frags=[];let fAut=null,fTit=null,prevOid=o?o.id:null,lastId=startId,lastFin=o?o.frag_fin:0;
        while(stF.step()){
          const r=stF.getAsObject();if(!fAut&&r.autor_real)fAut=r.autor_real;if(!fTit&&r.titulo_real)fTit=r.titulo_real;
          const curOid=Number(r.obra_id_real||prevOid||0);let txt=cleanMuse(r.contenido||"");
          if((prevOid&&curOid&&curOid!==prevOid&&r.titulo_real)||(ini>1&&Number(r.id)===startId&&startId===1&&r.titulo_real))txt="\n══════════════════════════════\n"+String(r.autor_real||"Corpus CC0").toUpperCase()+" — "+String(r.titulo_real)+"\n══════════════════════════════\n\n"+txt;
          prevOid=curOid;lastId=Number(r.id||lastId);lastFin=Number(r.frag_fin_obra||lastFin);
          frags.push({indice:Number(r.id),texto:txt,sha256:String(r.sha256_fragmento||"0".repeat(64))});
        }
        stF.free();if(frags.length){regLectura(prevOid||oid,lastId,lastFin);return jr({titulo:o?o.titulo:(fTit||"Lectura de corpus"),autor:o?o.autor:(fAut||"Corpus CC0"),fragmentos:frags});}
      }
      return jr({fragmentos:[]});
    }
    return jr({ok:true});
  };
})();
