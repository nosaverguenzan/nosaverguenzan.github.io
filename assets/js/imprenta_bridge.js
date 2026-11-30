(function(){
  const FK="adb_web_feeds_v11", AK="adb_web_rss_arts_v8", CK="adb_web_cart_v10";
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
  const CARTS=["cerebro_web.sqlite (Catálogo + Corpus Web)","rss_feed.sqlite (Hemeroteca RSS Local)"];
  const customDbs={};
  const isReload=(performance.getEntriesByType("navigation").at(0)?.type==="reload");if(isReload)localStorage.setItem(CK,CARTS.at(0));const getCart=()=>{const v=localStorage.getItem(CK);return (v&&CARTS.includes(v))?v:CARTS.at(0);};
  const setCart=c=>{localStorage.setItem(CK,c);const s=document.getElementById("sel-cart");if(s)s.value=c;};
  const isRssCart=()=>getCart().toLowerCase().includes("rss");
  const gf=()=>{try{const s=localStorage.getItem(FK);if(s){const p=JSON.parse(s);if(Array.isArray(p)&&p.length)return p;}}catch(e){}localStorage.setItem(FK,JSON.stringify(REAL_RSS));return REAL_RSS;};
  const sf=a=>localStorage.setItem(FK,JSON.stringify(a));
  const ga=()=>{try{return JSON.parse(localStorage.getItem(AK)||"[]");}catch(e){return[];}};
  const sa=a=>localStorage.setItem(AK,JSON.stringify(a.slice(0,400)));
  async function sha256(txt){const b=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(txt));return Array.from(new Uint8Array(b)).map(x=>x.toString(16).padStart(2,"0")).join("");}
  document.addEventListener("change",async e=>{if(!e.target)return;if(e.target.id==="sel-cart"){setCart(e.target.value);return;}if(e.target.type==="file"&&e.target.files&&e.target.files.length){const file=e.target.files.item(0);let buf=await file.arrayBuffer();if(file.name.endsWith(".gz")&&"DecompressionStream" in window){buf=await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();}const SQL=await initSqlJs({locateFile:f=>"/assets/js/"+f});const cname=file.name.replace(/\.gz$/,"")+" (Importado Local)";customDbs[cname]=new SQL.Database(new Uint8Array(buf));if(!CARTS.includes(cname))CARTS.push(cname);setCart(cname);const sel=document.getElementById("sel-cart");if(sel){const o=document.createElement("option");o.value=cname;o.textContent=cname;o.selected=true;sel.appendChild(o);}const st=document.getElementById("imp-st")||document.getElementById("cfg-msg");if(st)st.textContent="Cartucho cargado: "+cname;}},true);
  const blockCache=new Map();let maxBloque=999,sqlModP=null;
  const getSqlMod=()=>sqlModP||(sqlModP=initSqlJs({locateFile:f=>"/assets/js/"+f}));
  const getBloqueDb=async(bNum=1)=>{
    const act=getCart();if(customDbs[act])return customDbs[act];
    if(bNum>maxBloque)return null;
    if(blockCache.has(bNum)){const d=blockCache.get(bNum);blockCache.delete(bNum);blockCache.set(bNum,d);return d;}
    const pad=String(bNum).padStart(3,"0");
    const url=bNum===1?"/assets/db/bloque_001.sqlite?v=8":("https://huggingface.co"+"/datasets/NosAverguenzan/anarchist-db-corpus/resolve/main/bloques_adb/bloque_"+pad+".sqlite?download=true");
    try{
      const r=await _f(url);
      if(!r.ok){if(r.status===404)maxBloque=Math.min(maxBloque,bNum-1);return null;}
      const SQL=await getSqlMod();
      const db=new SQL.Database(new Uint8Array(await r.arrayBuffer()));
      if(blockCache.size>=2){const oldest=blockCache.keys().next().value;blockCache.get(oldest)?.close();blockCache.delete(oldest);}
      blockCache.set(bNum,db);return db;
    }catch(e){return null;}
  };
  const gdb=()=>getBloqueDb(1);
  function normObra(r){const ini=Number(r.frag_inicio||1),fin=Number(r.frag_fin||ini),paginas=(fin>=ini&&fin>0)?Math.max(1,Math.round((fin-ini+1)/3)):5;return {id:Number(r.id||r.rowid||0),archivo:String(r.archivo||r.file||""),autor:String(r.autor||r.author||"Anónimo").trim()||"Anónimo",titulo:String(r.titulo||r.title||r.archivo||"Sin título").trim(),frag_inicio:ini,frag_fin:fin,paginas,completado:Boolean(gp().obras[String(r.id||r.rowid||0)]?.completado),ultimo:Number(gp().obras[String(r.id||r.rowid||0)]?.ultimo||ini)};}
  
  function normTxt(s){return String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();}
  function matchBool(haystack, rawQ){
    const q=String(rawQ||"").trim();if(!q)return true;
    const h=normTxt(haystack);
    const orGroups=q.split(/\s+OR\s+/i);
    return orGroups.some(grp=>{
      const tokens=grp.match(/"[^"]+"|\S+/g)||[];
      let negNext=false;
      for(const tk of tokens){
        if(/^AND$/i.test(tk))continue;
        if(/^NOT$/i.test(tk)){negNext=true;continue;}
        let neg=negNext;negNext=false;
        let term=tk;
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

  function normStr(s){return String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toUpperCase();}
  window.addEventListener("DOMContentLoaded",()=>{
    window.expObra=function(fmt){
      const tit=(document.getElementById("ltit")?.textContent||"obra").trim();
      const frags=Array.from(document.querySelectorAll("#ltxt .frag")).map(el=>{const c=el.cloneNode(true);const m=c.querySelector(".fmeta,small,div:first-child");if(m&&m.textContent.trim().startsWith("#"))m.remove();return c.innerText.trim();}).filter(Boolean).join("\n\n");
      if(!frags)return;
      if(fmt==="print"){
        let ifr=document.getElementById("adb-print-ifr");
        if(!ifr){ifr=document.createElement("iframe");ifr.id="adb-print-ifr";ifr.style.cssText="position:fixed;right:0;bottom:0;width:0;height:0;border:0";document.body.appendChild(ifr);}
        const doc=ifr.contentWindow.document;
        doc.open();doc.write("<!doctype html><html><head><meta charset='utf-8'><title>"+tit+"</title><style>body{font-family:Georgia,serif;max-width:720px;margin:40px auto;line-height:1.65;color:#111}h1{border-bottom:2px solid #000;padding-bottom:8px}</style></head><body><h1>"+tit+"</h1><pre style='white-space:pre-wrap;font-family:inherit'>"+frags.replace(/</g,"&lt;")+"</pre></body></html>");
        doc.close();ifr.contentWindow.focus();setTimeout(()=>ifr.contentWindow.print(),250);return;
      }
      const blob=new Blob(["# "+tit+"\n\n"+frags],{type:"text/markdown;charset=utf-8"});
      const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=tit.replace(/[^a-z0-9_-]/gi,"_").slice(0,50)+(fmt==="epub"?".html":".md");a.click();
    };
  });
  async function syncOneFeed(f,arts,seen){
    let added=0;
    const urls=[f.url,"https://allorigins.win"+"/raw?url="+encodeURIComponent(f.url),"https://corsproxy.io"+"/?url="+encodeURIComponent(f.url)];
    for(const target of urls){
      try{
        const c=new AbortController(),t=setTimeout(()=>c.abort(),8500),r=await _f(target,{signal:c.signal});clearTimeout(t);
        if(r.ok){
          const tx=await r.text();
          if(tx.includes("<item")||tx.includes("<entry")){
            const doc=new DOMParser().parseFromString(tx,"text/xml");
            for(const [idx,it] of Array.from(doc.querySelectorAll("item,entry")).entries()){
              if(idx>=6)break;
              const tit=(it.querySelector("title")?.textContent||"").trim();const link=(it.querySelector("link")?.textContent||it.querySelector("link")?.getAttribute("href")||"").trim();const rawDt=(it.querySelector("pubDate,published,updated")?.textContent||"").trim();const ts=Date.parse(rawDt)||Date.now();
              const rawCreator=(it.querySelector("creator,author > name,author")?.textContent||"").trim();
              const autorNoticia=rawCreator&&rawCreator.length<80?rawCreator:tit;
              const rawBody=(it.getElementsByTagNameNS("*","encoded")?.textContent||it.querySelector("content,description,summary")?.textContent||"");const desc=rawBody.replace(/<[^>]+>/g," ").replace(/\s+/g," ").trim().slice(0,15000);
              if(tit&&!seen.has(tit)){seen.add(tit);const h=await sha256(f.nombre+"|"+tit+"|"+desc);arts.push({id:0,ts,medio:f.nombre,autor:autorNoticia,titulo:tit,link,texto:desc||tit,sha256:h});added++;}
            }
            return added;
          }
        }
      }catch(e){}
    }
    try{
      const r2=await _f("https://rss2json.com"+"/v1/api.json?rss_url="+encodeURIComponent(f.url));
      if(r2.ok){
        const d2=await r2.json();
        for(const it of (d2.items||[]).slice(0,6)){
          const tit=(it.title||"").trim();
          const autorNoticia=(it.author&&it.author.trim())?it.author.trim():tit;
          const desc=(it.description||it.content||"").replace(/<[^>]+>/g," ").trim().slice(0,700);
          if(tit&&!seen.has(tit)){seen.add(tit);const h=await sha256(f.nombre+"|"+tit+"|"+desc);arts.push({id:0,ts:Date.parse(it.pubDate||"")||Date.now(),medio:f.nombre,autor:autorNoticia,titulo:tit,link:(it.link||"").trim(),texto:desc||tit,sha256:h});added++;}
        }
      }
    }catch(e){}
    return added;
  }
  const _f=window.fetch.bind(window);
  window.fetch=async function(inp,ini){
    const us=typeof inp==="string"?inp:inp.url;if(!us.startsWith("/api/"))return _f(inp,ini);
    const u=new URL(us,location.origin),p=u.pathname,jr=o=>new Response(JSON.stringify(o),{status:200,headers:{"Content-Type":"application/json"}});
    if(p==="/api/progreso"||p==="/api/marcar_leido"){const b=JSON.parse(ini?.body||"{}");const d=gp(),k=String(b.oid||b.obra_id||b.id||"");if(k){d.obras[k]={ultimo:Number(b.ultimo||b.frag_id||1),completado:b.completado!==undefined?Boolean(b.completado):true};sp(d);}return jr({ok:true,progreso:gp()});}
    if(p==="/api/reset_progreso"||p==="/api/resetear"||p==="/api/reset"){localStorage.removeItem(PK);return jr({ok:true});}
    if(p==="/api/config"){const act=getCart(),sel=document.getElementById("sel-cart");if(sel){sel.innerHTML="";CARTS.forEach(c=>{const o=document.createElement("option");o.value=c;o.textContent=c;if(c===act)o.selected=true;sel.appendChild(o);});}return jr({act,lista:CARTS,cartucho_activo:act,cartuchos:CARTS});}
    if(p==="/api/cartucho"||p==="/api/cambiar_cartucho"||p==="/api/set_cartucho"){const b=JSON.parse(ini.body||"{}"),s=b.cartucho||b.nombre||b.act;if(s)setCart(s);return jr({ok:true,act:getCart()});}
    if(p==="/api/feeds")return jr({feeds:gf(),last_sync:localStorage.getItem("adb_web_ls")||"Guardado en tu navegador"});
    if(p==="/api/feeds/add"){const b=JSON.parse(ini.body||"{}"),fu=(b.url||"").trim(),fn=(b.nombre||fu).trim(),l=gf();if(fu&&!l.some(x=>x.url.replace(/\/+$/,"").toLowerCase()===fu.replace(/\/+$/,"").toLowerCase())){l.push({nombre:fn,url:fu});sf(l);return jr({ok:true,added:true});}return jr({ok:true,added:false});}
    if(p==="/api/feeds/del"){const fu=(JSON.parse(ini.body||"{}").url||"").trim().replace(/\/+$/,"").toLowerCase();sf(gf().filter(x=>x.url.replace(/\/+$/,"").toLowerCase()!==fu));return jr({ok:true});}
    if(p==="/api/purgar_rss"){const l=gf(),seen=new Set(),clean=[];let elim=0;l.forEach(x=>{const k=x.url.replace(/\/+$/,"").toLowerCase();if(!seen.has(k)){seen.add(k);clean.push(x);}else elim++;});sf(clean);return jr({ok:true,eliminadas:elim});}
    if(p==="/api/feeds/import_xml"){const xml=new DOMParser().parseFromString(ini.body||"","text/xml"),l=gf(),seen=new Set(l.map(x=>x.url.replace(/\/+$/,"").toLowerCase()));let added=0;xml.querySelectorAll("outline[xmlUrl],outline[xmlurl]").forEach(e=>{const xu=(e.getAttribute("xmlUrl")||e.getAttribute("xmlurl")||"").trim(),xn=(e.getAttribute("title")||e.getAttribute("text")||xu).trim(),k=xu.replace(/\/+$/,"").toLowerCase();if(xu&&!seen.has(k)){seen.add(k);l.push({nombre:xn,url:xu});added++;}});sf(l);return jr({ok:true,added});}
    if(p==="/api/sincronizar_rss"){const arts=ga(),seen=new Set(arts.map(a=>a.titulo)),allFeeds=gf();let nuevos=0;for(let i=0;i<allFeeds.length;i+=4){const batch=allFeeds.slice(i,i+4);const counts=await Promise.all(batch.map(f=>syncOneFeed(f,arts,seen)));nuevos+=counts.reduce((a,b)=>a+b,0);}arts.sort((a,b)=>(b.ts||0)-(a.ts||0));arts.forEach((a,i)=>{a.id=i+1;});sa(arts);localStorage.setItem("adb_web_ls",new Date().toLocaleString("es-ES"));return jr({ok:true,nuevos});}
    if(isRssCart()){
      const arts=ga();arts.forEach((a,i)=>{a.id=i+1;});
      const lt=(u.searchParams.get("letra")||"").trim().toUpperCase(),q=(u.searchParams.get("q")||"").trim().toLowerCase();
      let res=arts;
      if(lt)res=res.filter(a=>normStr(a.autor||a.titulo).startsWith(lt));
      res=res.filter(a=>!isObraLeida(a.id));if(q)res=res.filter(a=>matchBool(a.autor+" "+a.titulo+" "+a.texto+" "+(a.medio||""),q));
      const calcPags=t=>Math.max(1,Math.ceil(String(t||"").length/1800));
      if(p==="/api/catalogo"){window._adbRssState=null;return jr({obras:res.map(a=>({id:a.id,autor:a.autor,titulo:a.titulo,paginas:calcPags(a.texto),completado:false,ultimo:1}))});}
      if(p==="/api/buscar"){window._adbRssState=null;const off=Number(u.searchParams.get("off")||0);return jr(res.slice(off,off+40).map(a=>{const body=a.fullTxt||a.texto||"",tp=calcPags(body),pos=q?normTxt(body).indexOf(normTxt(q.replace(/"/g,""))):0,chunkStart=pos>0?Math.floor(pos/950)+1:1,snip=pos>120?body.slice(Math.max(0,pos-120),pos+580):body.slice(0,700);return {id:a.id,autor:a.autor,obra:a.titulo,fuente:a.medio||"Hemeroteca RSS",capitulo:"Sección general",pagina:"Pág. "+Math.min(tp,Math.ceil(chunkStart/2))+" de "+tp,texto:snip,sha256:a.sha256,obra_id:a.id,cap_inicio:chunkStart,tiene_cap:false,obra_inicio:1};}));}
      if(p==="/api/leer_obra"||p==="/api/obra"||p==="/api/leer"){
        const oid=Number(u.searchParams.get("oid")||u.searchParams.get("id")||1),ini=Math.max(1,Number(u.searchParams.get("inicio")||1));
        let idx=Math.max(0,oid-1), esSiguiente=false;
        if(window._adbRssState && window._adbRssState.baseOid===oid && ini>1){
          idx=window._adbRssState.curIdx+1; esSiguiente=true;
        }
        if(idx>=arts.length)return jr({fragmentos:[]});
        window._adbRssState={baseOid:oid,curIdx:idx};
        const a=arts.at(idx);
        let fullTxt=a.fullTxt||a.texto||"";
        if(!a.fullTxt && a.link && a.link.startsWith("http")){
          try{
            const c=new AbortController(),t=setTimeout(()=>c.abort(),8500);
            const r=await _f("https://jina.ai"+a.link,{signal:c.signal});clearTimeout(t);
            if(r.ok){
              const md=await r.text();
              const body=md.split(/Markdown Content:/i).pop().replace(/!\[[^\]]*\]\([^)]*\)/g,"").replace(/\[([^\]]+)\]\([^)]*\)/g,"$1").replace(/\n{3,}/g,"\n\n").trim();
              if(body.length>fullTxt.length){fullTxt=body.slice(0,22000);a.fullTxt=fullTxt;sa(arts);}
            }
          }catch(e){}
        }
        const allChunks=[];for(let pos=0;pos<fullTxt.length;pos+=950)allChunks.push(fullTxt.slice(pos,pos+950));
        if(!allChunks.length)allChunks.push(fullTxt);
        const startChunk=esSiguiente?0:Math.min(allChunks.length-1,Math.max(0,ini-1));
        const chunks=allChunks.slice(startChunk);
        const frags=await Promise.all(chunks.map(async(pt,k)=>{
          const pref=(esSiguiente&&k===0)?("\n══════════════════════════════\n"+String(a.medio||"Prensa Libre").toUpperCase()+" — "+a.titulo+"\n══════════════════════════════\n\n"):"";
          return {indice:startChunk+k+1,texto:pref+pt,sha256:await sha256(a.titulo+"|"+k+"|"+pt)};
        }));
        return jr({titulo:a.titulo,autor:a.autor,fragmentos:frags});
      }
      return jr([]);
    }
    if(p==="/api/catalogo"){
      const lt=(u.searchParams.get("letra")||"").trim().toUpperCase(),q=(u.searchParams.get("q")||"").trim().toLowerCase();
      let res=[];
      for(let b=1;b<=maxBloque;b++){
        const db=await getBloqueDb(b);if(!db)break;
        const tbls=[];const ts=db.prepare("SELECT name FROM sqlite_master WHERE type='table'");while(ts.step())tbls.push(ts.getAsObject().name);ts.free();
        const sqlCat=tbls.includes("corpus_doctrinal")?"SELECT o.rowid as id,o.archivo,o.autor,o.titulo,MIN(d.id) as frag_inicio,MAX(d.id) as frag_fin FROM obras o JOIN corpus_doctrinal d ON d.obra_id_real=o.id GROUP BY o.id":"SELECT rowid as id,* FROM obras";
        const st=db.prepare(sqlCat),all=[];while(st.step())all.push(normObra(st.getAsObject()));st.free();
        let filt=all;
        if(lt)filt=filt.filter(o=>normStr(o.autor).startsWith(lt));
        if(q)filt=filt.filter(o=>matchBool(o.autor+" "+o.titulo,q));
        if(filt.length){res=filt;break;}
        if(customDbs.hasOwnProperty(getCart()))break;
      }
      res.sort((a,b)=>(a.autor+a.titulo).localeCompare(b.autor+b.titulo));
      return jr({obras:res.slice(0,250)});
    }
    if(p==="/api/capitulos"){const db=await gdb(),oid=Number(u.searchParams.get("obra_id")||0);try{const st=db.prepare("SELECT c.rowid as id,c.obra_id,c.titulo_cap,COALESCE((SELECT MIN(d.id) FROM corpus_doctrinal d WHERE d.obra_id_real=c.obra_id AND d.indice_fragmento>=c.frag_inicio),c.frag_inicio) as frag_inicio FROM capitulos c WHERE c.obra_id=? ORDER BY c.frag_inicio");st.bind([oid]);const caps=[];while(st.step())caps.push(st.getAsObject());st.free();return jr(caps);}catch(e){return jr([]);}}
    if(p==="/api/buscar"){
      const q=(u.searchParams.get("q")||"").trim(),off=Number(u.searchParams.get("off")||0),out=[];
      for(let b=1;b<=maxBloque;b++){
        const db=await getBloqueDb(b);if(!db)break;
        const tbls=[];const ts=db.prepare("SELECT name FROM sqlite_master WHERE type='table'");while(ts.step())tbls.push(ts.getAsObject().name);ts.free();
        const tName=tbls.includes("corpus_doctrinal")?"corpus_doctrinal":(tbls.includes("obras")?"obras":tbls.at(0));
        const st=db.prepare("SELECT rowid as id,* FROM "+tName+" ORDER BY RANDOM()");let skip=0;
        while(st.step()){
          const r=st.getAsObject(),txt=String(r.contenido||r.texto||"");
          if(txt){
            const arch=String(r.archivo_origen||"");
            if(matchBool(txt+" "+arch+" "+String(r.autor_real||"")+" "+String(r.titulo_real||""),q)){
              if(skip++<off)continue;
              const aut=String(r.autor_real||"Corpus CC0"),tit=String(r.titulo_real||arch||"Documento"),oid=Number(r.obra_id_real||r.id||1);if(isObraLeida(oid))continue;
              const h=r.sha256_fragmento||await sha256(txt);
              const idxF=Number(r.indice_fragmento||r.id||1),fIni=Number(r.frag_ini_obra||1),fFin=Number(r.frag_fin_obra||idxF);
              const totPags=Math.max(1,Math.round((fFin-fIni+1)/3)),pagAct=Math.min(totPags,Math.max(1,Math.round((idxF-fIni+1)/3)));
              const capNom=r.cap_real?String(r.cap_real):"Sección general",fuenteNom=String(r.archivo_origen||"Corpus CC0").replace(/\.md$/i,"").replace(/_/g," ");
              const idGlob=Number(r.id||1),idObraIni=Number(r.id_ini_obra||fIni||idGlob),tieneCap=Boolean(r.cap_real&&r.cap_ini_real);
              out.push({id:idGlob,autor:aut,obra:tit,fuente:fuenteNom,capitulo:capNom,pagina:"Pág. "+pagAct+" de "+totPags,texto:txt.slice(0,700),sha256:h,obra_id:oid,cap_inicio:idGlob,tiene_cap:tieneCap,obra_inicio:idObraIni});
              if(out.length>=40)break;
            }
          }
        }
        st.free();
        if(out.length||customDbs.hasOwnProperty(getCart()))break;
      }
      return jr(out);
    }
    if(p==="/api/leer_obra"||p==="/api/obra"||p==="/api/leer"){
      const oid=Number(u.searchParams.get("oid")||u.searchParams.get("id")||0),ini=Number(u.searchParams.get("inicio")||u.searchParams.get("desde")||0);
      if(window._adbBiblioCompletada&&ini>1)return jr({fragmentos:[]});
      window._adbBiblioCompletada=false;
      let startId=ini>0?ini:(oid>0?oid:1);
      let bNum=Math.max(1,Math.ceil(startId/15000));
      let db=await getBloqueDb(bNum);
      if(!db&&ini>1){
        const db1=await getBloqueDb(1);
        const prog=gp().obras||{};
        let nextUnreadId=null;
        if(db1){
          const sU=db1.prepare("SELECT DISTINCT obra_id_real,id_ini_obra FROM corpus_doctrinal WHERE obra_id_real IS NOT NULL ORDER BY id ASC");
          while(sU.step()){const rw=sU.getAsObject();if(!prog.hasOwnProperty(String(rw.obra_id_real))||!prog.valueOf()[String(rw.obra_id_real)]?.completado){nextUnreadId=Number(rw.id_ini_obra||1);break;}}
          sU.free();
        }
        if(nextUnreadId){startId=nextUnreadId;bNum=1;db=db1;}
        else{window._adbBiblioCompletada=true;return jr({titulo:"Biblioteca completada",autor:"The Anarchist Database",fragmentos:[{indice:startId,texto:"Has leído toda la biblioteca anarquista, resetea los libros leídos para volver a empezar.",sha256:"0".repeat(64)}]});}
      }
      if(db){
        try{
          const stO=db.prepare("SELECT rowid as id,* FROM obras WHERE rowid=?");stO.bind([oid]);const o=stO.step()?normObra(stO.getAsObject()):null;stO.free();
          const endId=startId+44;
          const stF=db.prepare("SELECT id,indice_fragmento,contenido,sha256_fragmento,autor_real,titulo_real,obra_id_real,frag_fin_obra FROM corpus_doctrinal WHERE id BETWEEN ? AND ? ORDER BY id");
          stF.bind([startId,endId]);
          const frags=[];let fAut=null,fTit=null,prevOid=o?o.id:null,lastId=startId,lastFin=o?o.frag_fin:0;
          while(stF.step()){
            const r=stF.getAsObject();if(!fAut&&r.autor_real)fAut=r.autor_real;if(!fTit&&r.titulo_real)fTit=r.titulo_real;
            const curOid=Number(r.obra_id_real||prevOid||0);let txt=String(r.contenido||"");
            if((prevOid&&curOid&&curOid!==prevOid&&r.titulo_real)||(ini>1&&Number(r.id)===startId&&startId===1&&r.titulo_real)){
              txt="\n══════════════════════════════\n"+String(r.autor_real||"Corpus CC0").toUpperCase()+" — "+String(r.titulo_real)+"\n══════════════════════════════\n\n"+txt;
            }
            prevOid=curOid;lastId=Number(r.id||lastId);lastFin=Number(r.frag_fin_obra||lastFin);
            frags.push({indice:Number(r.id),texto:txt,sha256:String(r.sha256_fragmento||"0".repeat(64))});
          }
          stF.free();
          if(frags.length){regLectura(prevOid||oid,lastId,lastFin);return jr({titulo:o?o.titulo:(fTit||"Lectura de corpus"),autor:o?o.autor:(fAut||"Corpus CC0"),fragmentos:frags});}
        }catch(e){}
      }
      return jr({fragmentos:[]});
    }
    return jr({ok:true});
    if(p==="/api/config"){const act=getCart(),sel=document.getElementById("sel-cart");if(sel){sel.innerHTML="";CARTS.forEach(c=>{const o=document.createElement("option");o.value=c;o.textContent=c;if(c===act)o.selected=true;sel.appendChild(o);});}return jr({act,lista:CARTS,cartucho_activo:act,cartuchos:CARTS});}
    if(p==="/api/cartucho"||p==="/api/cambiar_cartucho"||p==="/api/set_cartucho"){const b=JSON.parse(ini.body||"{}"),s=b.cartucho||b.nombre||b.act;if(s)setCart(s);return jr({ok:true,act:getCart()});}
    if(p==="/api/feeds")return jr({feeds:gf(),last_sync:localStorage.getItem("adb_web_ls")||"Guardado en tu navegador"});
    if(p==="/api/feeds/add"){const b=JSON.parse(ini.body||"{}"),fu=(b.url||"").trim(),fn=(b.nombre||fu).trim(),l=gf();if(fu&&!l.some(x=>x.url.replace(/\/+$/,"").toLowerCase()===fu.replace(/\/+$/,"").toLowerCase())){l.push({nombre:fn,url:fu});sf(l);return jr({ok:true,added:true});}return jr({ok:true,added:false});}
    if(p==="/api/feeds/del"){const fu=(JSON.parse(ini.body||"{}").url||"").trim().replace(/\/+$/,"").toLowerCase();sf(gf().filter(x=>x.url.replace(/\/+$/,"").toLowerCase()!==fu));return jr({ok:true});}
    if(p==="/api/purgar_rss"){const l=gf(),seen=new Set(),clean=[];let elim=0;l.forEach(x=>{const k=x.url.replace(/\/+$/,"").toLowerCase();if(!seen.has(k)){seen.add(k);clean.push(x);}else elim++;});sf(clean);return jr({ok:true,eliminadas:elim});}
    if(p==="/api/feeds/import_xml"){const xml=new DOMParser().parseFromString(ini.body||"","text/xml"),l=gf(),seen=new Set(l.map(x=>x.url.replace(/\/+$/,"").toLowerCase()));let added=0;xml.querySelectorAll("outline[xmlUrl],outline[xmlurl]").forEach(e=>{const xu=(e.getAttribute("xmlUrl")||e.getAttribute("xmlurl")||"").trim(),xn=(e.getAttribute("title")||e.getAttribute("text")||xu).trim(),k=xu.replace(/\/+$/,"").toLowerCase();if(xu&&!seen.has(k)){seen.add(k);l.push({nombre:xn,url:xu});added++;}});sf(l);return jr({ok:true,added});}
    if(p==="/api/sincronizar_rss"){const arts=ga(),seen=new Set(arts.map(a=>a.titulo)),allFeeds=gf();let nuevos=0;for(let i=0;i<allFeeds.length;i+=4){const batch=allFeeds.slice(i,i+4);const counts=await Promise.all(batch.map(f=>syncOneFeed(f,arts,seen)));nuevos+=counts.reduce((a,b)=>a+b,0);}arts.sort((a,b)=>(b.ts||0)-(a.ts||0));arts.forEach((a,i)=>{a.id=i+1;});sa(arts);localStorage.setItem("adb_web_ls",new Date().toLocaleString("es-ES"));return jr({ok:true,nuevos});}
    if(isRssCart()){
      const arts=ga();arts.forEach((a,i)=>{a.id=i+1;});
      const lt=(u.searchParams.get("letra")||"").trim().toUpperCase(),q=(u.searchParams.get("q")||"").trim().toLowerCase();
      let res=arts;
      if(lt)res=res.filter(a=>normStr(a.autor||a.titulo).startsWith(lt));
      if(q)res=res.filter(a=>matchBool(a.autor+" "+a.titulo+" "+a.texto+" "+(a.medio||""),q));
      const calcPags=t=>Math.max(1,Math.ceil(String(t||"").length/1800));
      if(p==="/api/catalogo"){window._adbRssState=null;return jr({obras:res.map(a=>({id:a.id,autor:a.autor,titulo:a.titulo,paginas:calcPags(a.texto),completado:false,ultimo:1}))});}
      if(p==="/api/buscar"){window._adbRssState=null;const off=Number(u.searchParams.get("off")||0);return jr(res.slice(off,off+40).map(a=>{const body=a.fullTxt||a.texto||"",tp=calcPags(body),pos=q?normTxt(body).indexOf(normTxt(q.replace(/"/g,""))):0,chunkStart=pos>0?Math.floor(pos/950)+1:1,snip=pos>120?body.slice(Math.max(0,pos-120),pos+580):body.slice(0,700);return {id:a.id,autor:a.autor,obra:a.titulo,fuente:a.medio||"Hemeroteca RSS",capitulo:"Sección general",pagina:"Pág. "+Math.min(tp,Math.ceil(chunkStart/2))+" de "+tp,texto:snip,sha256:a.sha256,obra_id:a.id,cap_inicio:chunkStart,tiene_cap:false,obra_inicio:1};}));}
      if(p==="/api/leer_obra"||p==="/api/obra"||p==="/api/leer"){
        const oid=Number(u.searchParams.get("oid")||u.searchParams.get("id")||1),ini=Math.max(1,Number(u.searchParams.get("inicio")||1));
        let idx=Math.max(0,oid-1), esSiguiente=false;
        if(window._adbRssState && window._adbRssState.baseOid===oid && ini>1){
          idx=window._adbRssState.curIdx+1; esSiguiente=true;
        }
        if(idx>=arts.length)return jr({fragmentos:[]});
        window._adbRssState={baseOid:oid,curIdx:idx};
        const a=arts.at(idx);
        let fullTxt=a.fullTxt||a.texto||"";
        if(!a.fullTxt && a.link && a.link.startsWith("http")){
          try{
            const c=new AbortController(),t=setTimeout(()=>c.abort(),8500);
            const r=await _f("https://jina.ai"+a.link,{signal:c.signal});clearTimeout(t);
            if(r.ok){
              const md=await r.text();
              const body=md.split(/Markdown Content:/i).pop().replace(/!\[[^\]]*\]\([^)]*\)/g,"").replace(/\[([^\]]+)\]\([^)]*\)/g,"$1").replace(/\n{3,}/g,"\n\n").trim();
              if(body.length>fullTxt.length){fullTxt=body.slice(0,22000);a.fullTxt=fullTxt;sa(arts);}
            }
          }catch(e){}
        }
        const allChunks=[];for(let pos=0;pos<fullTxt.length;pos+=950)allChunks.push(fullTxt.slice(pos,pos+950));
        if(!allChunks.length)allChunks.push(fullTxt);
        const startChunk=esSiguiente?0:Math.min(allChunks.length-1,Math.max(0,ini-1));
        const chunks=allChunks.slice(startChunk);
        const frags=await Promise.all(chunks.map(async(pt,k)=>{
          const pref=(esSiguiente&&k===0)?("\n══════════════════════════════\n"+String(a.medio||"Prensa Libre").toUpperCase()+" — "+a.titulo+"\n══════════════════════════════\n\n"):"";
          return {indice:startChunk+k+1,texto:pref+pt,sha256:await sha256(a.titulo+"|"+k+"|"+pt)};
        }));
        return jr({titulo:a.titulo,autor:a.autor,fragmentos:frags});
      }
      return jr([]);
    }
    if(p==="/api/catalogo"){
      const lt=(u.searchParams.get("letra")||"").trim().toUpperCase(),q=(u.searchParams.get("q")||"").trim().toLowerCase();
      let res=[];
      for(let b=1;b<=maxBloque;b++){
        const db=await getBloqueDb(b);if(!db)break;
        const tbls=[];const ts=db.prepare("SELECT name FROM sqlite_master WHERE type='table'");while(ts.step())tbls.push(ts.getAsObject().name);ts.free();
        const sqlCat=tbls.includes("corpus_doctrinal")?"SELECT o.rowid as id,o.archivo,o.autor,o.titulo,MIN(d.id) as frag_inicio,MAX(d.id) as frag_fin FROM obras o JOIN corpus_doctrinal d ON d.obra_id_real=o.id GROUP BY o.id":"SELECT rowid as id,* FROM obras";
        const st=db.prepare(sqlCat),all=[];while(st.step())all.push(normObra(st.getAsObject()));st.free();
        let filt=all;
        if(lt)filt=filt.filter(o=>normStr(o.autor).startsWith(lt));
        if(q)filt=filt.filter(o=>matchBool(o.autor+" "+o.titulo,q));
        if(filt.length){res=filt;break;}
        if(customDbs.hasOwnProperty(getCart()))break;
      }
      res.sort((a,b)=>(a.autor+a.titulo).localeCompare(b.autor+b.titulo));
      return jr({obras:res.slice(0,250)});
    }
    if(p==="/api/capitulos"){const db=await gdb(),oid=Number(u.searchParams.get("obra_id")||0);try{const st=db.prepare("SELECT c.rowid as id,c.obra_id,c.titulo_cap,COALESCE((SELECT MIN(d.id) FROM corpus_doctrinal d WHERE d.obra_id_real=c.obra_id AND d.indice_fragmento>=c.frag_inicio),c.frag_inicio) as frag_inicio FROM capitulos c WHERE c.obra_id=? ORDER BY c.frag_inicio");st.bind([oid]);const caps=[];while(st.step())caps.push(st.getAsObject());st.free();return jr(caps);}catch(e){return jr([]);}}
    if(p==="/api/buscar"){const db=await gdb(),q=(u.searchParams.get("q")||"").trim().toLowerCase(),off=Number(u.searchParams.get("off")||0),tbls=[];const ts=db.prepare("SELECT name FROM sqlite_master WHERE type='table'");while(ts.step())tbls.push(ts.getAsObject().name);ts.free();const tName=tbls.includes("corpus_doctrinal")?"corpus_doctrinal":(tbls.includes("obras")?"obras":tbls.at(0)),st=db.prepare("SELECT rowid as id,* FROM "+tName+" ORDER BY RANDOM()"),out=[];let skip=0;while(st.step()){const r=st.getAsObject(),txt=String(r.contenido||r.texto||"");if(txt){const arch=String(r.archivo_origen||"");if(matchBool(txt+" "+arch+" "+String(r.autor_real||"")+" "+String(r.titulo_real||""),q)){if(skip++<off)continue;const aut=String(r.autor_real||"Corpus CC0"),tit=String(r.titulo_real||arch||"Documento"),oid=Number(r.obra_id_real||r.id||1);const h=r.sha256_fragmento||await sha256(txt);const idxF=Number(r.indice_fragmento||r.id||1),fIni=Number(r.frag_ini_obra||1),fFin=Number(r.frag_fin_obra||idxF);const totPags=Math.max(1,Math.round((fFin-fIni+1)/3)),pagAct=Math.min(totPags,Math.max(1,Math.round((idxF-fIni+1)/3)));const capNom=r.cap_real?String(r.cap_real):"Sección general",fuenteNom=String(r.archivo_origen||"Corpus CC0").replace(/\.md$/i,"").replace(/_/g," "),idGlob=Number(r.id||1),idObraIni=Number(r.id_ini_obra||fIni||idGlob),tieneCap=Boolean(r.cap_real&&r.cap_ini_real),capIni=idGlob;out.push({id:idGlob,autor:aut,obra:tit,fuente:fuenteNom,capitulo:capNom,pagina:"Pág. "+pagAct+" de "+totPags,texto:txt.slice(0,700),sha256:h,obra_id:oid,cap_inicio:capIni,tiene_cap:tieneCap,obra_inicio:idObraIni});if(out.length>=40)break;}}else{const o=normObra(r);if(!q||(o.autor+" "+o.titulo+" "+o.archivo).toLowerCase().includes(q)){if(skip++<off)continue;const resTxt=o.autor+" — "+o.titulo+" ("+o.archivo+")";const h=await sha256(resTxt);out.push({id:o.id,autor:o.autor,obra:o.titulo,fuente:"Catálogo CC0",capitulo:"Obra completa",pagina:"Págs. "+o.paginas,texto:resTxt,sha256:h,obra_id:o.id,cap_inicio:o.frag_inicio,tiene_cap:false,obra_inicio:o.frag_inicio});if(out.length>=40)break;}}}st.free();return jr(out);}
    if(p==="/api/leer_obra"||p==="/api/obra"||p==="/api/leer"){const db=await gdb(),oid=Number(u.searchParams.get("oid")||u.searchParams.get("id")||0),ini=Number(u.searchParams.get("inicio")||u.searchParams.get("desde")||0);try{const stO=db.prepare("SELECT rowid as id,* FROM obras WHERE rowid=?");stO.bind([oid]);const o=stO.step()?normObra(stO.getAsObject()):null;stO.free();let startId=ini>0?ini:(o?o.frag_inicio:oid);if(!startId||startId<1)startId=1;const endId=startId+44;const stF=db.prepare("SELECT id,indice_fragmento,contenido,sha256_fragmento,autor_real,titulo_real,obra_id_real,frag_fin_obra FROM corpus_doctrinal WHERE id BETWEEN ? AND ? ORDER BY id");stF.bind([startId,endId]);const frags=[];let fAut=null,fTit=null,prevOid=o?o.id:null,lastId=startId,lastFin=o?o.frag_fin:0;while(stF.step()){const r=stF.getAsObject();if(!fAut&&r.autor_real)fAut=r.autor_real;if(!fTit&&r.titulo_real)fTit=r.titulo_real;const curOid=Number(r.obra_id_real||prevOid||0);let txt=String(r.contenido||"");if(prevOid&&curOid&&curOid!==prevOid&&r.titulo_real){txt="\n══════════════════════════════\n"+String(r.autor_real||"Corpus CC0").toUpperCase()+" — "+String(r.titulo_real)+"\n══════════════════════════════\n\n"+txt;}prevOid=curOid;lastId=Number(r.id||lastId);lastFin=Number(r.frag_fin_obra||lastFin);frags.push({indice:Number(r.id),texto:txt,sha256:String(r.sha256_fragmento||"0".repeat(64))});}stF.free();if(frags.length){regLectura(prevOid||oid,lastId,lastFin);return jr({titulo:o?o.titulo:(fTit||"Lectura de corpus"),autor:o?o.autor:(fAut||"Corpus CC0"),fragmentos:frags});}}catch(e){}if(ini>1)return jr({fragmentos:[]});return jr({titulo:"Obra en el Dataset CC0 completo",autor:"Corpus CC0",fragmentos:[{indice:1,texto:"Esta obra pertenece a un tomo posterior al bloque web inicial. Descarga la App Android (.apk) o el cartucho completo en Descargas e instrucciones para lectura íntegra offline.",sha256:"0".repeat(64)}]});}
    return jr({ok:true});
  };
})();
