(function(){
  const FK="adb_web_feeds_v6", AK="adb_web_rss_arts_v2", CK="adb_web_cart_v4";
  const CARTS=["cerebro_demotico.sqlite (Catálogo + Cerebro CC0)","rss_feed.sqlite (Hemeroteca RSS Local)"];
  const getCart=()=>localStorage.getItem(CK)||CARTS.at(0);
  const setCart=c=>{localStorage.setItem(CK,c);const s=document.getElementById("sel-cart");if(s)s.value=c;};
  const gf=()=>{try{const s=localStorage.getItem(FK);if(s){const p=JSON.parse(s);if(Array.isArray(p)&&p.length)return p;}}catch(e){}const d=window.ADB_DEFAULT_FEEDS||[];localStorage.setItem(FK,JSON.stringify(d));return d;};
  const sf=a=>localStorage.setItem(FK,JSON.stringify(a));
  const ga=()=>{try{return JSON.parse(localStorage.getItem(AK)||"[]");}catch(e){return[];}};
  const sa=a=>localStorage.setItem(AK,JSON.stringify(a.slice(0,300)));

  document.addEventListener("change",e=>{if(e.target&&e.target.id==="sel-cart")setCart(e.target.value);},true);

  let dbP=null;
  const gdb=()=>dbP||(dbP=(async()=>{
    const SQL=await initSqlJs({locateFile:f=>"/assets/js/"+f});
    const r=await fetch("/assets/db/catalogo_obras.sqlite");
    if(!r.ok)throw new Error("HTTP "+r.status);
    return new SQL.Database(new Uint8Array(await r.arrayBuffer()));
  })());

  function normObra(r){
    const ini=Number(r.frag_inicio||0), fin=Number(r.frag_fin||0);
    const pags=(fin>=ini && fin>0)?Math.max(1,Math.round((fin-ini+1)/3)):5;
    return {
      id:Number(r.id||r.rowid||0), archivo:String(r.archivo||r.file||""),
      autor:String(r.autor||r.author||"Anónimo").trim()||"Anónimo",
      titulo:String(r.titulo||r.title||r.archivo||"Sin título").trim(),
      frag_inicio:ini, frag_fin:fin, pags, leido:false
    };
  }

  async function fetchXmlProxy(url){
    const proxies=[
      "https://codetabs.com"+encodeURIComponent(url),
      "https://allorigins.win"+encodeURIComponent(url)
    ];
    for(const pu of proxies){
      try{
        const ctrl=new AbortController(), tm=setTimeout(()=>ctrl.abort(),7000);
        const r=await _f(pu,{signal:ctrl.signal});
        clearTimeout(tm);
        if(r.ok){const t=await r.text();if(t.includes("<item")||t.includes("<entry"))return t;}
      }catch(e){}
    }
    return "";
  }

  const _f=window.fetch.bind(window);
  window.fetch=async function(inp,ini){
    const us=typeof inp==="string"?inp:inp.url;
    if(!us.startsWith("/api/"))return _f(inp,ini);
    const u=new URL(us,location.origin), p=u.pathname;
    const jr=o=>new Response(JSON.stringify(o),{status:200,headers:{"Content-Type":"application/json"}});

    if(p==="/api/config"){
      const act=getCart(), sel=document.getElementById("sel-cart");
      if(sel){sel.innerHTML="";CARTS.forEach(c=>{const o=document.createElement("option");o.value=c;o.textContent=c;if(c===act)o.selected=true;sel.appendChild(o);});}
      return jr({act,lista:CARTS,cartucho_activo:act,cartuchos:CARTS});
    }
    if(p==="/api/cartucho"||p==="/api/cambiar_cartucho"){
      const b=JSON.parse(ini.body||"{}"), selC=b.cartucho||b.nombre||b.act;
      if(selC)setCart(selC);
      return jr({ok:true,act:getCart()});
    }
    if(p==="/api/feeds")return jr({feeds:gf(),last_sync:localStorage.getItem("adb_web_ls")||"Guardado en tu navegador"});
    if(p==="/api/feeds/add"){
      const b=JSON.parse(ini.body||"{}"),fu=(b.url||"").trim(),fn=(b.nombre||fu).trim(),l=gf();
      if(fu&&!l.some(x=>x.url.replace(/\/+$/,"").toLowerCase()===fu.replace(/\/+$/,"").toLowerCase())){l.push({nombre:fn,url:fu});sf(l);return jr({ok:true,added:true});}
      return jr({ok:true,added:false});
    }
    if(p==="/api/feeds/del"){
      const fu=(JSON.parse(ini.body||"{}").url||"").trim().replace(/\/+$/,"").toLowerCase();
      sf(gf().filter(x=>x.url.replace(/\/+$/,"").toLowerCase()!==fu));return jr({ok:true});
    }
    if(p==="/api/purgar_rss"){
      const l=gf(),seen=new Set(),clean=[];let elim=0;
      l.forEach(x=>{const k=x.url.replace(/\/+$/,"").toLowerCase();if(!seen.has(k)){seen.add(k);clean.push(x);}else elim++;});
      sf(clean);return jr({ok:true,eliminadas:elim});
    }
    if(p==="/api/feeds/import_xml"){
      const xml=new DOMParser().parseFromString(ini.body||"","text/xml"),l=gf(),seen=new Set(l.map(x=>x.url.replace(/\/+$/,"").toLowerCase()));let added=0;
      xml.querySelectorAll("outline[xmlUrl],outline[xmlurl]").forEach(e=>{
        const xu=(e.getAttribute("xmlUrl")||e.getAttribute("xmlurl")||"").trim(),xn=(e.getAttribute("title")||e.getAttribute("text")||xu).trim(),k=xu.replace(/\/+$/,"").toLowerCase();
        if(xu&&!seen.has(k)){seen.add(k);l.push({nombre:xn,url:xu});added++;}
      });
      sf(l);return jr({ok:true,added});
    }
    if(p==="/api/sincronizar_rss"){
      const arts=ga(),seen=new Set(arts.map(a=>a.titulo));let nuevos=0;
      await Promise.allSettled(gf().slice(0,14).map(async f=>{
        const xmlTxt=await fetchXmlProxy(f.url);
        if(xmlTxt){
          const doc=new DOMParser().parseFromString(xmlTxt,"text/xml");
          doc.querySelectorAll("item,entry").forEach((it,idx)=>{
            if(idx>=6)return;
            const tit=(it.querySelector("title")?.textContent||"").trim();
            const desc=(it.querySelector("description,summary,content")?.textContent||"").replace(/<[^>]+>/g," ").trim().slice(0,500);
            if(tit&&!seen.has(tit)){seen.add(tit);arts.unshift({id:Date.now()+nuevos,autor:f.nombre,titulo:tit,texto:desc||tit});nuevos++;}
          });
        }
      }));
      sa(arts);localStorage.setItem("adb_web_ls",new Date().toLocaleString("es-ES"));return jr({ok:true,nuevos});
    }
    if(getCart().startsWith("rss_feed")){
      const arts=ga(),lt=(u.searchParams.get("letra")||"").trim().toUpperCase(),q=(u.searchParams.get("q")||"").trim().toLowerCase();
      let res=arts;
      if(lt)res=res.filter(a=>(a.autor||"").toUpperCase().startsWith(lt));
      if(q)res=res.filter(a=>(a.autor+" "+a.titulo+" "+a.texto).toLowerCase().includes(q));
      if(p==="/api/catalogo")return jr({obras:res.map((a,i)=>({id:i+1,autor:a.autor,titulo:a.titulo,pags:1,leido:false}))});
      if(p==="/api/buscar")return jr({resultados:res.slice(0,60).map((a,i)=>({id:i+1,obra:a.titulo,autor:a.autor,texto:a.texto,sha256:"rss_local_"+String(i+1).padStart(54,"0")}))});
      if(p==="/api/obra"){
        const idx=Math.max(0,Number(u.searchParams.get("id")||1)-1), a=arts.at(idx)||{titulo:"Sin entrada",autor:"RSS",texto:"Pulsa Sincronizar todas en V. Fuentes RSS."};
        return jr({titulo:a.titulo,autor:a.autor,fragmentos:[{id:idx+1,texto:a.texto,sha256:"rss_local_"+String(idx+1).padStart(54,"0")}]});
      }
      return jr({capitulos:[]});
    }
    if(p==="/api/catalogo"){
      const db=await gdb(),lt=(u.searchParams.get("letra")||"").trim().toUpperCase(),q=(u.searchParams.get("q")||"").trim().toLowerCase();
      const st=db.prepare("SELECT rowid as id,* FROM obras");const all=[];while(st.step())all.push(normObra(st.getAsObject()));st.free();
      let res=all;
      if(lt)res=res.filter(o=>o.autor.toUpperCase().startsWith(lt));
      if(q)res=res.filter(o=>(o.autor+" "+o.titulo).toLowerCase().includes(q));
      res.sort((a,b)=>(a.autor+a.titulo).localeCompare(b.autor+b.titulo));
      return jr({obras:res.slice(0,250)});
    }
    if(p==="/api/capitulos"){
      const db=await gdb(),oid=Number(u.searchParams.get("obra_id")||0);
      const st=db.prepare("SELECT rowid as id,* FROM capitulos WHERE obra_id=?");st.bind([oid]);
      const caps=[];while(st.step())caps.push(st.getAsObject());st.free();return jr({capitulos:caps});
    }
    if(p==="/api/buscar"){
      const db=await gdb(),q=(u.searchParams.get("q")||"").trim().toLowerCase();
      const st=db.prepare("SELECT rowid as id,* FROM obras");const out=[];
      while(st.step()){
        const o=normObra(st.getAsObject());
        if(!q||(o.autor+" "+o.titulo+" "+o.archivo).toLowerCase().includes(q)){
          out.push({id:o.id,obra:o.titulo,autor:o.autor,texto:"["+o.autor+"] "+o.titulo+" · Archivo: "+o.archivo+" (Fragmentos "+o.frag_inicio+"–"+o.frag_fin+")",sha256:"cc0_"+String(o.id).padStart(60,"0")});
          if(out.length>=60)break;
        }
      }
      st.free();return jr({resultados:out});
    }
    if(p==="/api/obra"){
      const db=await gdb(),oid=Number(u.searchParams.get("id")||0);
      const st=db.prepare("SELECT rowid as id,* FROM obras WHERE rowid=?");st.bind([oid]);
      const o=st.step()?normObra(st.getAsObject()):{titulo:"Obra",autor:"Corpus CC0",archivo:"",frag_inicio:0,frag_fin:0};st.free();
      return jr({titulo:o.titulo,autor:o.autor,fragmentos:[{id:o.frag_inicio||1,texto:"Obra verificada en el Dataset CC0 ("+o.archivo+") · Rango de fragmentos "+o.frag_inicio+"–"+o.frag_fin+". Para lectura íntegra offline descarga la app Android (.apk) en Descargas e instrucciones.",sha256:"cc0_"+String(oid).padStart(60,"0")}]});
    }
    return jr({ok:true});
  };
})();
