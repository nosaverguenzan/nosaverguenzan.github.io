(function(){
  const FK="adb_web_feeds_v8", AK="adb_web_rss_arts_v4", CK="adb_web_cart_v6";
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
  const CARTS=["cerebro_demotico.sqlite (Catálogo + Cerebro CC0)","rss_feed.sqlite (Hemeroteca RSS Local)"];
  const customDbs={};
  const getCart=()=>localStorage.getItem(CK)||CARTS.at(0);
  const setCart=c=>{localStorage.setItem(CK,c);const s=document.getElementById("sel-cart");if(s)s.value=c;};
  const gf=()=>{try{const s=localStorage.getItem(FK);if(s){const p=JSON.parse(s);if(Array.isArray(p)&&p.length)return p;}}catch(e){}localStorage.setItem(FK,JSON.stringify(REAL_RSS));return REAL_RSS;};
  const sf=a=>localStorage.setItem(FK,JSON.stringify(a));
  const ga=()=>{try{return JSON.parse(localStorage.getItem(AK)||"[]");}catch(e){return[];}};
  const sa=a=>localStorage.setItem(AK,JSON.stringify(a.slice(0,300)));
  async function sha256(txt){const b=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(txt));return Array.from(new Uint8Array(b)).map(x=>x.toString(16).padStart(2,"0")).join("");}
  document.addEventListener("change",async e=>{if(!e.target)return;if(e.target.id==="sel-cart"){setCart(e.target.value);return;}if(e.target.type==="file"&&e.target.files&&e.target.files.length){const file=e.target.files.item(0);let buf=await file.arrayBuffer();if(file.name.endsWith(".gz")&&"DecompressionStream" in window){buf=await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();}const SQL=await initSqlJs({locateFile:f=>"/assets/js/"+f});const cname=file.name.replace(/\.gz$/,"")+" (Importado Local)";customDbs[cname]=new SQL.Database(new Uint8Array(buf));if(!CARTS.includes(cname))CARTS.push(cname);setCart(cname);const sel=document.getElementById("sel-cart");if(sel){const o=document.createElement("option");o.value=cname;o.textContent=cname;o.selected=true;sel.appendChild(o);}const st=document.getElementById("imp-st")||document.getElementById("cfg-msg");if(st)st.textContent="Cartucho cargado: "+cname;}},true);
  
  let cerebroP=null;
  const getCerebroDb=()=>cerebroP||(cerebroP=(async()=>{
    const fn=window.createDbWorker||(window.sqljsHttpvfs&&window.sqljsHttpvfs.createDbWorker);
    if(!fn)throw new Error("httpvfs no cargado");
    const urlCerebro="https://huggingface.co"+"/datasets/NosAverguenzan/anarchist-db-corpus/resolve/main/cerebro_demotico.sqlite?download=true";
    const cfg=[{from:"inline",config:{serverMode:"full",requestChunkSize:16384,url:urlCerebro}}];
    const w=await fn(cfg,"/assets/js/sqlite.worker.js","/assets/js/httpvfs.wasm");
    return w.db;
  })());

  let dbP=null;
  const gdb=async()=>{const act=getCart();if(customDbs[act])return customDbs[act];if(!dbP)dbP=(async()=>{const SQL=await initSqlJs({locateFile:f=>"/assets/js/"+f});const r=await fetch("/assets/db/catalogo_obras.sqlite");return new SQL.Database(new Uint8Array(await r.arrayBuffer()));})();return dbP;};
  function normObra(r){const ini=Number(r.frag_inicio||0),fin=Number(r.frag_fin||0),pags=(fin>=ini&&fin>0)?Math.max(1,Math.round((fin-ini+1)/3)):5;return {id:Number(r.id||r.rowid||0),archivo:String(r.archivo||r.file||""),autor:String(r.autor||r.author||"Anónimo").trim()||"Anónimo",titulo:String(r.titulo||r.title||r.archivo||"Sin título").trim(),frag_inicio:ini,frag_fin:fin,pags,leido:false};}
  async function fetchXmlProxy(url){for(const pu of ["https://allorigins.win"+"/raw?url="+encodeURIComponent(url),"https://codetabs.com"+"/v1/proxy?quest="+encodeURIComponent(url)]){try{const c=new AbortController(),t=setTimeout(()=>c.abort(),7000),r=await _f(pu,{signal:c.signal});clearTimeout(t);if(r.ok){const tx=await r.text();if(tx.includes("<item")||tx.includes("<entry"))return tx;}}catch(e){}}return "";}
  const _f=window.fetch.bind(window);
  window.fetch=async function(inp,ini){
    const us=typeof inp==="string"?inp:inp.url;if(!us.startsWith("/api/"))return _f(inp,ini);
    const u=new URL(us,location.origin),p=u.pathname,jr=o=>new Response(JSON.stringify(o),{status:200,headers:{"Content-Type":"application/json"}});
    if(p==="/api/config"){const act=getCart(),sel=document.getElementById("sel-cart");if(sel){sel.innerHTML="";CARTS.forEach(c=>{const o=document.createElement("option");o.value=c;o.textContent=c;if(c===act)o.selected=true;sel.appendChild(o);});}return jr({act,lista:CARTS,cartucho_activo:act,cartuchos:CARTS});}
    if(p==="/api/cartucho"||p==="/api/cambiar_cartucho"){const b=JSON.parse(ini.body||"{}"),s=b.cartucho||b.nombre||b.act;if(s)setCart(s);return jr({ok:true,act:getCart()});}
    if(p==="/api/feeds")return jr({feeds:gf(),last_sync:localStorage.getItem("adb_web_ls")||"Guardado en tu navegador"});
    if(p==="/api/feeds/add"){const b=JSON.parse(ini.body||"{}"),fu=(b.url||"").trim(),fn=(b.nombre||fu).trim(),l=gf();if(fu&&!l.some(x=>x.url.replace(/\/+$/,"").toLowerCase()===fu.replace(/\/+$/,"").toLowerCase())){l.push({nombre:fn,url:fu});sf(l);return jr({ok:true,added:true});}return jr({ok:true,added:false});}
    if(p==="/api/feeds/del"){const fu=(JSON.parse(ini.body||"{}").url||"").trim().replace(/\/+$/,"").toLowerCase();sf(gf().filter(x=>x.url.replace(/\/+$/,"").toLowerCase()!==fu));return jr({ok:true});}
    if(p==="/api/purgar_rss"){const l=gf(),seen=new Set(),clean=[];let elim=0;l.forEach(x=>{const k=x.url.replace(/\/+$/,"").toLowerCase();if(!seen.has(k)){seen.add(k);clean.push(x);}else elim++;});sf(clean);return jr({ok:true,eliminadas:elim});}
    if(p==="/api/feeds/import_xml"){const xml=new DOMParser().parseFromString(ini.body||"","text/xml"),l=gf(),seen=new Set(l.map(x=>x.url.replace(/\/+$/,"").toLowerCase()));let added=0;xml.querySelectorAll("outline[xmlUrl],outline[xmlurl]").forEach(e=>{const xu=(e.getAttribute("xmlUrl")||e.getAttribute("xmlurl")||"").trim(),xn=(e.getAttribute("title")||e.getAttribute("text")||xu).trim(),k=xu.replace(/\/+$/,"").toLowerCase();if(xu&&!seen.has(k)){seen.add(k);l.push({nombre:xn,url:xu});added++;}});sf(l);return jr({ok:true,added});}
    if(p==="/api/sincronizar_rss"){
      const arts=ga(),seen=new Set(arts.map(a=>a.titulo));let nuevos=0;
      await Promise.allSettled(gf().slice(0,15).map(async f=>{
        try{
          const r1=await _f(f.url);
          if(r1.ok){
            const doc=new DOMParser().parseFromString(await r1.text(),"text/xml");
            for(const [idx,it] of Array.from(doc.querySelectorAll("item,entry")).entries()){
              if(idx>=6)break;
              const tit=(it.querySelector("title")?.textContent||"").trim();
              const desc=(it.querySelector("description,summary,content")?.textContent||"").replace(/<[^>]+>/g," ").trim().slice(0,600);
              if(tit&&!seen.has(tit)){seen.add(tit);const h=await sha256(f.nombre+"|"+tit+"|"+desc);arts.unshift({id:Date.now()+nuevos,autor:f.nombre,titulo:tit,texto:desc||tit,sha256:h});nuevos++;}
            }
            return;
          }
        }catch(e){}
        try{
          const r2=await _f("https://://rss2json.com"+"/v1/api.json?rss_url="+encodeURIComponent(f.url));
          if(r2.ok){
            const d2=await r2.json();
            for(const it of (d2.items||[]).slice(0,6)){
              const tit=(it.title||"").trim();
              const desc=(it.description||it.content||"").replace(/<[^>]+>/g," ").trim().slice(0,600);
              if(tit&&!seen.has(tit)){seen.add(tit);const h=await sha256(f.nombre+"|"+tit+"|"+desc);arts.unshift({id:Date.now()+nuevos,autor:f.nombre,titulo:tit,texto:desc||tit,sha256:h});nuevos++;}
            }
          }
        }catch(e){}
      }));
      sa(arts);localStorage.setItem("adb_web_ls",new Date().toLocaleString("es-ES"));return jr({ok:true,nuevos});
    }
    if(false){const arts=ga(),seen=new Set(arts.map(a=>a.titulo));let nuevos=0;await Promise.allSettled(gf().slice(0,15).map(async f=>{const tx=await fetchXmlProxy(f.url);if(tx){const doc=new DOMParser().parseFromString(tx,"text/xml");for(const [idx,it] of Array.from(doc.querySelectorAll("item,entry")).entries()){if(idx>=6)break;const tit=(it.querySelector("title")?.textContent||"").trim(),desc=(it.querySelector("description,summary,content")?.textContent||"").replace(/<[^>]+>/g," ").trim().slice(0,600);if(tit&&!seen.has(tit)){seen.add(tit);const h=await sha256(f.nombre+"|"+tit+"|"+desc);arts.unshift({id:Date.now()+nuevos,autor:f.nombre,titulo:tit,texto:desc||tit,sha256:h});nuevos++;}}}}));sa(arts);localStorage.setItem("adb_web_ls",new Date().toLocaleString("es-ES"));return jr({ok:true,nuevos});}
    if(getCart().startsWith("rss_feed")){const arts=ga(),lt=(u.searchParams.get("letra")||"").trim().toUpperCase(),q=(u.searchParams.get("q")||"").trim().toLowerCase();let res=arts;if(lt)res=res.filter(a=>(a.autor||"").toUpperCase().startsWith(lt));if(q)res=res.filter(a=>(a.autor+" "+a.titulo+" "+a.texto).toLowerCase().includes(q));if(p==="/api/catalogo"){const sl=res.map((a,i)=>({id:i+1,autor:a.autor,titulo:a.titulo,pags:1,leido:false}));return jr({obras:sl,items:sl});}if(p==="/api/buscar")return jr(res.slice(0,60).map((a,i)=>({id:i+1,fuente:a.autor,tomo:"Hemeroteca RSS",titulo:a.titulo,obra:a.titulo,autor:a.autor,texto:a.texto,sha256:a.sha256})));if(p==="/api/obra"||p==="/api/leer"){
      const oid=Number(u.searchParams.get("id")||u.searchParams.get("frag_id")||0);
      const desde=Number(u.searchParams.get("desde")||0);
      if(!customDbs[getCart()]){
        try{
          const db=await gdb(), st=db.prepare("SELECT rowid as id,* FROM obras WHERE rowid=?"); st.bind([oid]);
          const o=st.step()?normObra(st.getAsObject()):null; st.free();
          const cdb=await getCerebroDb();
          let frags=[];
          if(o && o.frag_fin>=o.frag_inicio && o.frag_fin>0){
            const ini=desde>0?desde:o.frag_inicio;
            const fin=Math.min(o.frag_fin, ini+60);
            frags=await cdb.query("SELECT id, contenido as texto, sha256_fragmento as sha256 FROM corpus_doctrinal WHERE id BETWEEN ? AND ? ORDER BY id", [ini, fin]);
          } else if(oid>0){
            frags=await cdb.query("SELECT id, contenido as texto, sha256_fragmento as sha256 FROM corpus_doctrinal WHERE id BETWEEN ? AND ? ORDER BY id", [oid, oid+40]);
          }
          if(frags && frags.length){
            return jr({titulo:o?o.titulo:"Lectura de corpus",autor:o?o.autor:"Corpus CC0",fragmentos:frags});
          }
        }catch(e){ console.warn("Fallback obra:", e); }
      }
      if(false){const idx=Math.max(0,Number(u.searchParams.get("id")||1)-1),a=arts.at(idx)||{titulo:"Sin entrada",autor:"RSS",texto:"Pulsa Sincronizar todas en V. Fuentes RSS.",sha256:"0".repeat(64)};return jr({titulo:a.titulo,autor:a.autor,fragmentos:[{id:idx+1,texto:a.texto,sha256:a.sha256}]});}return jr([]);}
    if(p==="/api/catalogo"){const db=await gdb(),lt=(u.searchParams.get("letra")||"").trim().toUpperCase(),q=(u.searchParams.get("q")||"").trim().toLowerCase(),tbls=[];const ts=db.prepare("SELECT name FROM sqlite_master WHERE type='table'");while(ts.step())tbls.push(ts.getAsObject().name);ts.free();const tName=tbls.includes("obras")?"obras":tbls.at(0),st=db.prepare("SELECT rowid as id,* FROM "+tName),all=[];while(st.step())all.push(normObra(st.getAsObject()));st.free();let res=all;if(lt)res=res.filter(o=>o.autor.toUpperCase().startsWith(lt));if(q)res=res.filter(o=>(o.autor+" "+o.titulo).toLowerCase().includes(q));res.sort((a,b)=>(a.autor+a.titulo).localeCompare(b.autor+b.titulo));const sl=res.slice(0,250);return jr({obras:sl,items:sl});}
    if(p==="/api/capitulos"){const db=await gdb(),oid=Number(u.searchParams.get("obra_id")||0);try{const st=db.prepare("SELECT rowid as id,* FROM capitulos WHERE obra_id=?");st.bind([oid]);const caps=[];while(st.step())caps.push(st.getAsObject());st.free();return jr(caps);}catch(e){return jr([]);}}
    if(p==="/api/buscar"){
      const q=(u.searchParams.get("q")||"").trim();
      if(q && !customDbs[getCart()]){
        try{
          const cdb=await getCerebroDb();
          const ftsQ=q.replace(/["*]/g," ").trim().split(/\s+/).map(w=>'"'+w+'"').join(" AND ");
          const rows=await cdb.query(
            "SELECT d.id, d.archivo_orig, d.indice_fragmento, d.contenido, d.sha256_fragmento, t.fuente, t.sha256_tomo " +
            "FROM corpus_fts f JOIN corpus_doctrinal d ON d.id = f.rowid LEFT JOIN tomos_maestros t ON t.id = d.tomo_id " +
            "WHERE corpus_fts MATCH ? LIMIT 40", [ftsQ]
          );
          if(rows && rows.length){
            return jr(rows.map(r=>({
              id:r.id,
              fuente:r.fuente||r.archivo_orig||"Corpus CC0",
              tomo:r.archivo_orig||"Cerebro Maestro",
              titulo:(r.archivo_orig||"Fragmento")+" #"+r.indice_fragmento,
              obra:r.archivo_orig||"Obra",
              autor:r.fuente||"Corpus CC0",
              texto:r.contenido,
              sha256:r.sha256_fragmento||r.sha256_tomo
            })));
          }
        }catch(e){ console.warn("Fallback catalogo:", e); }
      }
      if(false){const db=await gdb(),q=(u.searchParams.get("q")||"").trim().toLowerCase(),tbls=[];const ts=db.prepare("SELECT name FROM sqlite_master WHERE type='table'");while(ts.step())tbls.push(ts.getAsObject().name);ts.free();const tName=tbls.includes("corpus_doctrinal")?"corpus_doctrinal":(tbls.includes("obras")?"obras":tbls.at(0)),st=db.prepare("SELECT rowid as id,* FROM "+tName),out=[];while(st.step()){const r=st.getAsObject(),txt=String(r.contenido||r.texto||"");if(txt){if(!q||txt.toLowerCase().includes(q)||String(r.archivo_orig||"").toLowerCase().includes(q)){const h=r.sha256_fragmento||await sha256(txt);out.push({id:r.id,fuente:r.archivo_orig||"Corpus",tomo:r.archivo_orig||"Local",titulo:r.archivo_orig||"Fragmento",obra:r.archivo_orig||"Fragmento",autor:"Corpus Local",texto:txt.slice(0,600),sha256:h});if(out.length>=60)break;}}else{const o=normObra(r);if(!q||(o.autor+" "+o.titulo+" "+o.archivo).toLowerCase().includes(q)){const resumen=o.autor+" — "+o.titulo+" ("+o.archivo+" · Fragmentos "+o.frag_inicio+"–"+o.frag_fin+")";const h=await sha256(resumen);out.push({id:o.id,fuente:o.autor,tomo:o.archivo,titulo:o.titulo,obra:o.titulo,autor:o.autor,texto:resumen,sha256:h});if(out.length>=60)break;}}}st.free();return jr(out);}
    if(p==="/api/obra"||p==="/api/leer"){const db=await gdb(),oid=Number(u.searchParams.get("id")||u.searchParams.get("frag_id")||0),st=db.prepare("SELECT rowid as id,* FROM obras WHERE rowid=?");st.bind([oid]);const o=st.step()?normObra(st.getAsObject()):{titulo:"Obra",autor:"Corpus CC0",archivo:"",frag_inicio:0,frag_fin:0};st.free();const cuerpo=o.autor+" — "+o.titulo+"\nArchivo maestro: "+o.archivo+" (Fragmentos "+o.frag_inicio+" a "+o.frag_fin+").\n\nPara lectura íntegra sin conexión de los 2 millones de fragmentos descarga la App Android (.apk) en Descargas e instrucciones.";const h=await sha256(cuerpo);return jr({titulo:o.titulo,autor:o.autor,fragmentos:[{id:o.frag_inicio||1,texto:cuerpo,sha256:h}]});}
    return jr({ok:true});
  };
})();
