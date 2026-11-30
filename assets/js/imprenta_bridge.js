(function(){
  const FK="adb_web_feeds_v7", AK="adb_web_rss_arts_v3", CK="adb_web_cart_v5";
  const REAL_RSS=[
    {nombre:"Ustedes NOS AVERGÜENZAN",url:"https://nosaverguenzan.org"},
    {nombre:"The Anarchist Library (ES)",url:"https://theanarchistlibrary.org"},
    {nombre:"The Anarchist Library (EN)",url:"https://theanarchistlibrary.org"},
    {nombre:"Alasbarricadas",url:"https://alasbarricadas.org"},
    {nombre:"Todo Por Hacer",url:"https://todoporhacer.org"},
    {nombre:"Rojo y Negro (CGT)",url:"https://rojoynegro.info"},
    {nombre:"Briega",url:"https://briega.org"},
    {nombre:"El Salto Diario",url:"https://elsaltodiario.com"},
    {nombre:"CNT",url:"https://cnt.es"},
    {nombre:"Portaloaca",url:"https://portaloaca.com"},
    {nombre:"Regeneración Libertaria",url:"https://regeneracionlibertaria.org"},
    {nombre:"CrimethInc. (ES)",url:"https://crimethinc.com"},
    {nombre:"Libcom.org",url:"https://libcom.org"},
    {nombre:"Freedom News UK",url:"https://freedomnews.org.uk"},
    {nombre:"Roar Magazine",url:"https://roarmag.org"}
  ];
  const CARTS=["cerebro_demotico.sqlite (Catálogo + Cerebro CC0)","rss_feed.sqlite (Hemeroteca RSS Local)"];
  const customDbs={};
  const getCart=()=>localStorage.getItem(CK)||CARTS.at(0);
  const setCart=c=>{localStorage.setItem(CK,c);const s=document.getElementById("sel-cart");if(s)s.value=c;};
  const gf=()=>{try{const s=localStorage.getItem(FK);if(s){const p=JSON.parse(s);if(Array.isArray(p)&&p.length)return p;}}catch(e){}localStorage.setItem(FK,JSON.stringify(REAL_RSS));return REAL_RSS;};
  const sf=a=>localStorage.setItem(FK,JSON.stringify(a));
  const ga=()=>{try{return JSON.parse(localStorage.getItem(AK)||"[]");}catch(e){return[];}};
  const sa=a=>localStorage.setItem(AK,JSON.stringify(a.slice(0,300)));
  document.addEventListener("change",async e=>{
    if(!e.target)return;
    if(e.target.id==="sel-cart"){setCart(e.target.value);return;}
    if(e.target.type==="file"&&e.target.files&&e.target.files.length){
      const file=e.target.files.item(0);let buf=await file.arrayBuffer();
      if(file.name.endsWith(".gz")&&"DecompressionStream" in window){
        buf=await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
      }
      const SQL=await initSqlJs({locateFile:f=>"/assets/js/"+f});
      const cname=file.name.replace(/\.gz$/,"")+" (Importado Local)";
      customDbs[cname]=new SQL.Database(new Uint8Array(buf));
      if(!CARTS.includes(cname))CARTS.push(cname);
      setCart(cname);
      const sel=document.getElementById("sel-cart");
      if(sel){const o=document.createElement("option");o.value=cname;o.textContent=cname;o.selected=true;sel.appendChild(o);}
      const st=document.getElementById("imp-st")||document.getElementById("cfg-msg");
      if(st)st.textContent="Cartucho cargado y activo: "+cname;
    }
  },true);

  let dbP=null;
  const gdb=async()=>{
    const act=getCart();if(customDbs[act])return customDbs[act];
    if(!dbP)dbP=(async()=>{const SQL=await initSqlJs({locateFile:f=>"/assets/js/"+f});const r=await fetch("/assets/db/catalogo_obras.sqlite");return new SQL.Database(new Uint8Array(await r.arrayBuffer()));})();
    return dbP;
  };
  function normObra(r){
    const ini=Number(r.frag_inicio||0),fin=Number(r.frag_fin||0),pags=(fin>=ini&&fin>0)?Math.max(1,Math.round((fin-ini+1)/3)):5;
    return {id:Number(r.id||r.rowid||0),archivo:String(r.archivo||r.file||""),autor:String(r.autor||r.author||"Anónimo").trim()||"Anónimo",titulo:String(r.titulo||r.title||r.archivo||"Sin título").trim(),frag_inicio:ini,frag_fin:fin,pags,leido:false};
  }
  async function fetchXmlProxy(url){
    for(const pu of ["https://allorigins.win"+encodeURIComponent(url),"https://codetabs.com"+encodeURIComponent(url)]){
      try{const c=new AbortController(),t=setTimeout(()=>c.abort(),7000),r=await _f(pu,{signal:c.signal});clearTimeout(t);if(r.ok){const tx=await r.text();if(tx.includes("<item")||tx.includes("<entry"))return tx;}}catch(e){}
    }
    return "";
  }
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
    if(p==="/api/sincronizar_rss"){const arts=ga(),seen=new Set(arts.map(a=>a.titulo));let nuevos=0;await Promise.allSettled(gf().slice(0,15).map(async f=>{const tx=await fetchXmlProxy(f.url);if(tx){const doc=new DOMParser().parseFromString(tx,"text/xml");doc.querySelectorAll("item,entry").forEach((it,idx)=>{if(idx>=6)return;const tit=(it.querySelector("title")?.textContent||"").trim(),desc=(it.querySelector("description,summary,content")?.textContent||"").replace(/<[^>]+>/g," ").trim().slice(0,500);if(tit&&!seen.has(tit)){seen.add(tit);arts.unshift({id:Date.now()+nuevos,autor:f.nombre,titulo:tit,texto:desc||tit});nuevos++;}});}}));sa(arts);localStorage.setItem("adb_web_ls",new Date().toLocaleString("es-ES"));return jr({ok:true,nuevos});}
    if(getCart().startsWith("rss_feed")){const arts=ga(),lt=(u.searchParams.get("letra")||"").trim().toUpperCase(),q=(u.searchParams.get("q")||"").trim().toLowerCase();let res=arts;if(lt)res=res.filter(a=>(a.autor||"").toUpperCase().startsWith(lt));if(q)res=res.filter(a=>(a.autor+" "+a.titulo+" "+a.texto).toLowerCase().includes(q));if(p==="/api/catalogo")return jr(res.map((a,i)=>({id:i+1,autor:a.autor,titulo:a.titulo,pags:1,leido:false})));if(p==="/api/buscar")return jr(res.slice(0,60).map((a,i)=>({id:i+1,obra:a.titulo,autor:a.autor,texto:a.texto,sha256:"rss_local_"+String(i+1).padStart(54,"0")})));if(p==="/api/obra"){const idx=Math.max(0,Number(u.searchParams.get("id")||1)-1),a=arts.at(idx)||{titulo:"Sin entrada",autor:"RSS",texto:"Pulsa Sincronizar todas en V. Fuentes RSS."};return jr({titulo:a.titulo,autor:a.autor,fragmentos:[{id:idx+1,texto:a.texto,sha256:"rss_local_"+String(idx+1).padStart(54,"0")}]});}return jr([]);}
    if(p==="/api/catalogo"){const db=await gdb(),lt=(u.searchParams.get("letra")||"").trim().toUpperCase(),q=(u.searchParams.get("q")||"").trim().toLowerCase(),tbls=[];const ts=db.prepare("SELECT name FROM sqlite_master WHERE type='table'");while(ts.step())tbls.push(ts.getAsObject().name);ts.free();const tName=tbls.includes("obras")?"obras":tbls.at(0),st=db.prepare("SELECT rowid as id,* FROM "+tName),all=[];while(st.step())all.push(normObra(st.getAsObject()));st.free();let res=all;if(lt)res=res.filter(o=>o.autor.toUpperCase().startsWith(lt));if(q)res=res.filter(o=>(o.autor+" "+o.titulo).toLowerCase().includes(q));res.sort((a,b)=>(a.autor+a.titulo).localeCompare(b.autor+b.titulo));return jr(res.slice(0,250));}
    if(p==="/api/capitulos"){const db=await gdb(),oid=Number(u.searchParams.get("obra_id")||0);try{const st=db.prepare("SELECT rowid as id,* FROM capitulos WHERE obra_id=?");st.bind([oid]);const caps=[];while(st.step())caps.push(st.getAsObject());st.free();return jr(caps);}catch(e){return jr([]);}}
    if(p==="/api/buscar"){const db=await gdb(),q=(u.searchParams.get("q")||"").trim().toLowerCase(),tbls=[];const ts=db.prepare("SELECT name FROM sqlite_master WHERE type='table'");while(ts.step())tbls.push(ts.getAsObject().name);ts.free();const tName=tbls.includes("corpus_doctrinal")?"corpus_doctrinal":(tbls.includes("obras")?"obras":tbls.at(0)),st=db.prepare("SELECT rowid as id,* FROM "+tName),out=[];while(st.step()){const r=st.getAsObject(),txt=String(r.contenido||r.texto||"");if(txt){if(!q||txt.toLowerCase().includes(q)||String(r.archivo_orig||"").toLowerCase().includes(q)){out.push({id:r.id,obra:r.archivo_orig||"Fragmento",autor:"Corpus Local",texto:txt.slice(0,600),sha256:r.sha256_fragmento||("loc_"+String(r.id).padStart(60,"0"))});if(out.length>=60)break;}}else{const o=normObra(r);if(!q||(o.autor+" "+o.titulo+" "+o.archivo).toLowerCase().includes(q)){out.push({id:o.id,obra:o.titulo,autor:o.autor,texto:"["+o.autor+"] "+o.titulo+" · Archivo: "+o.archivo+" (Fragmentos "+o.frag_inicio+"–"+o.frag_fin+")",sha256:"cc0_"+String(o.id).padStart(60,"0")});if(out.length>=60)break;}}}st.free();return jr(out);}
    if(p==="/api/obra"){const db=await gdb(),oid=Number(u.searchParams.get("id")||0),st=db.prepare("SELECT rowid as id,* FROM obras WHERE rowid=?");st.bind([oid]);const o=st.step()?normObra(st.getAsObject()):{titulo:"Obra",autor:"Corpus CC0",archivo:"",frag_inicio:0,frag_fin:0};st.free();return jr({titulo:o.titulo,autor:o.autor,fragmentos:[{id:o.frag_inicio||1,texto:"Obra verificada en el Dataset CC0 ("+o.archivo+") · Rango de fragmentos "+o.frag_inicio+"–"+o.frag_fin+". Para lectura íntegra offline descarga la app Android (.apk) en Descargas e instrucciones.",sha256:"cc0_"+String(oid).padStart(60,"0")}]});}
    return jr({ok:true});
  };
})();
