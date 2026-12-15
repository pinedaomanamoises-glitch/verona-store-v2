import{cargar,guardar,pedidoExtras}from"./store.js";
import{dinero,totalesPedido,consolidado,reportePanadero,promoValida}from"./verona.js";
import{interpretar}from"./parser.js";

let estado=cargar(),actual={},editando=null,promoSel="automatica";
let extrasTemp={},catModal=null,preview=null,confirmarCb=null;
const $=id=>document.getElementById(id);
const prod=id=>estado.productos.find(p=>p.id===id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

function toast(t){const e=$("toast");e.textContent=t;e.classList.add("show");
  setTimeout(()=>e.classList.remove("show"),2600);}
function cerrar(id){$(id).close();}
function persistir(){guardar(estado);renderTodo();}

window.ver=function(v){
  for(const x of["pedidos","panadero","catalogo"]){
    $("v-"+x).classList.toggle("hide",x!==v);
    $("t-"+x).classList.toggle("on",x===v);
  }
  $("bar").style.display=v==="pedidos"?"block":"none";
  if(v==="panadero")renderPanadero();
  if(v==="catalogo")renderCatalogo();
};
window.menu=function(){$("menu").classList.toggle("hide");};
document.addEventListener("click",e=>{
  if(!e.target.closest("#menu")&&!e.target.closest("#btn-menu"))$("menu").classList.add("hide");
});

function renderCategorias(){
  const iconos={};
  $("categorias").innerHTML=estado.categorias.map(c=>{
    const n=estado.productos.filter(p=>p.categoria===c).length;
    const sel=Object.entries(actual).filter(([id])=>prod(id)&&prod(id).categoria===c)
      .reduce((s,[,q])=>s+q,0);
    return`<button class="cat" onclick="abrirCategoria(decodeURIComponent('${encodeURIComponent(c)}'))">
      <span class="ic">🌾</span><b>${esc(c)}</b>
      <span>${n} productos${sel?` · <b style="color:#d8b4fe">${sel} en la orden</b>`:""}</span></button>`;
  }).join("");
}
window.abrirCategoria=function(c){
  catModal=c;$("cat-titulo").textContent=c;renderModalCat();$("dlg-cat").showModal();
};
function renderModalCat(){
  const lista=estado.productos.filter(p=>p.categoria===catModal);
  $("cat-lista").innerHTML=lista.length?lista.map(p=>`
    <div class="row"><span><b>${esc(p.sabor||p.nombre)}</b><br>
      <span class="mut">${dinero(p.precio)} · costo ${dinero(p.costo)}</span></span>
      <span class="step"><button onclick="cambiar('${p.id}',-1)">−</button>
      <b>${actual[p.id]||0}</b><button onclick="cambiar('${p.id}',1)">+</button></span></div>`).join("")
    :'<p class="mut">Sin productos en esta categoría. Agrégalos en Catálogo.</p>';
}
window.cambiar=function(id,d){
  actual[id]=Math.max(0,(actual[id]||0)+d);if(!actual[id])delete actual[id];
  renderResumen();if($("dlg-cat").open)renderModalCat();
};
function itemsActuales(){
  return Object.entries(actual).map(([id,q])=>{const p=prod(id);
    return{productoId:id,nombre:p.nombre,categoria:p.categoria,qty:q,precio:p.precio,costo:p.costo};});
}
function renderResumen(){
  renderCategorias();
  const items=itemsActuales();
  $("resumen").innerHTML=items.length?items.map(i=>`
    <div class="row"><span><b>${esc(prod(i.productoId).sabor||i.nombre)}</b>
      <span class="mut">${i.qty} × ${dinero(i.precio)}</span></span>
      <span class="step"><button onclick="cambiar('${i.productoId}',-1)">−</button>
      <b>${i.qty}</b><button onclick="cambiar('${i.productoId}',1)">+</button></span></div>`).join("")
    :'<p class="mut" style="text-align:center;font-style:italic;padding:14px 0">No se han añadido productos aún.</p>';
  renderPromos();
  const t=totalesPedido({items,promocion:promoSel},estado);
  $("resumen-pzas").textContent=`${t.piezas} pzas`;
  $("promo-aplicada").textContent=t.ahorro>0
    ?`✓ Promoción aplicada: ${t.detalle.join(" + ")} · ahorras ${dinero(t.ahorro)}`
    :(t.piezas>0?"Sin promoción aplicada":"");
  $("total").textContent=dinero(t.total);
  $("bar-pzas").textContent=`TOTAL · ${t.piezas} PZAS`;
  $("bar-total").textContent=dinero(t.total);
}
function renderPromos(){
  const items=itemsActuales();
  let html=`<option value="automatica" ${promoSel==="automatica"?"selected":""}>Automática · mejor promoción</option>
    <option value="sin" ${promoSel==="sin"?"selected":""}>Sin promoción</option>`;
  for(const pr of estado.promociones){
    // Elegible solo con piezas/monto de la categoría de la promoción.
    const deCat=items.filter(i=>i.categoria===pr.categoria);
    const piezas=deCat.reduce((s,i)=>s+i.qty,0);
    const subtotal=deCat.reduce((s,i)=>s+i.qty*i.precio,0);
    const elegible=promoValida(pr)&&(pr.tipo==="cantidad_precio"?piezas>=pr.cantidad:subtotal>=pr.minimo);
    html+=`<option value="${pr.id}" ${promoSel===pr.id?"selected":""} ${elegible?"":"disabled"}>${esc(pr.nombre)}${elegible?"":" (no aplica aún)"}</option>`;
  }
  $("promo-select").innerHTML=html;
}
window.promoSelSet=function(v){promoSel=v;renderResumen();};
Object.defineProperty(window,"promoSel",{get:()=>promoSel,set:v=>promoSel=v});

window.guardarPedido=function(){
  const cliente=$("cliente").value.trim(),items=itemsActuales();
  if(!cliente)return toast("Escribe el nombre del cliente");
  if(!items.length)return toast("Agrega al menos un producto");
  if(editando){
    const p=estado.pedidos.find(x=>x.id===editando);
    p.cliente=cliente;p.items=items;p.promocion=promoSel;editando=null;
    $("titulo-form").textContent="Nuevo Pedido";toast("Pedido actualizado");
  }else{
    estado.pedidos.push({id:Date.now().toString(),cliente,entregado:false,items,promocion:promoSel,hora:new Date().toLocaleTimeString("es-MX",{hour:"2-digit",minute:"2-digit"})});
    toast("Pedido guardado");
  }
  actual={};promoSel="automatica";$("cliente").value="";
  persistir();renderResumen();
};
window.editarPedido=function(id){
  const p=estado.pedidos.find(x=>x.id===id);editando=id;promoSel=p.promocion||"automatica";
  $("cliente").value=p.cliente;
  actual=Object.fromEntries(p.items.map(i=>[i.productoId,i.qty]));
  $("titulo-form").textContent="Editar Pedido";cerrar("dlg-ticket");
  ver("pedidos");renderResumen();window.scrollTo({top:0,behavior:"smooth"});
};
window.entregar=function(id){
  const p=estado.pedidos.find(x=>x.id===id);p.entregado=!p.entregado;persistir();
  toast(p.entregado?"Pedido entregado":"Pedido reabierto");
};
window.borrarPedido=function(id){
  confirmar("Eliminar pedido","¿Seguro que quieres eliminar este pedido?",()=>{
    estado.pedidos=estado.pedidos.filter(x=>x.id!==id);persistir();toast("Pedido eliminado");
  });
};
function confirmar(titulo,texto,cb){
  $("conf-titulo").textContent=titulo;$("conf-texto").textContent=texto;
  confirmarCb=cb;$("dlg-confirmar").showModal();
}
window.confirmarSi=function(){cerrar("dlg-confirmar");if(confirmarCb)confirmarCb();};
window.reiniciarDia=function(){
  $("menu").classList.add("hide");
  confirmar("Reiniciar día","Se borran los pedidos de hoy. Extras vuelve a sus cantidades por defecto y se conservan catálogo, categorías, promociones y plantilla.",()=>{
    estado.pedidos=[pedidoExtras(estado)];
    actual={};editando=null;promoSel="automatica";$("cliente").value="";
    persistir();renderResumen();toast("Día reiniciado · Extras por defecto");
  });
};

function renderPedidos(){
  $("badge-panadero").textContent=estado.pedidos.length;
  $("conteo").textContent=estado.pedidos.length;
  const ex=estado.pedidos.find(p=>p.esExtras);
  if(ex){const t=totalesPedido(ex,estado);
    $("extras-card").innerHTML=`<div class="extrascard">
      <div style="flex:1"><h3>Extras por defecto · ${t.piezas} pzas · ${dinero(t.total)}</h3>
      <div class="mut">A $25 sin promoción.</div></div>
      <button class="btnamber" onclick="abrirExtras()">✎ Editar Extras</button></div>`;
  }else $("extras-card").innerHTML="";
  $("lista").innerHTML=estado.pedidos.map(p=>{
    const t=totalesPedido(p,estado);
    return`<div class="orderwrap">
      <div class="swbg"><span class="l">✓ Entregar</span><span class="r">Eliminar 🗑</span></div>
      <div class="order ${p.entregado?"done":""}" data-id="${p.id}" onclick="verTicket('${p.id}')">
        <span class="precio">${dinero(t.total)}</span>
        <h3>${esc(p.cliente)}</h3>
        ${p.esExtras?' <span class="badge amber">Por defecto</span>':""}
        <div style="margin:9px 0"><span class="badge pend">${p.entregado?"Entregado":"Pendiente"}</span></div>
        <div class="mut">${p.hora?esc(p.hora)+" · ":""}${t.piezas} pzas${t.detalle.length&&!p.esExtras?" · "+esc(t.detalle.join(" + ")):""}</div>
        <div class="actions" onclick="event.stopPropagation()">
        ${p.esExtras?`<button class="btnghost" onclick="verTicket('${p.id}')">Ticket</button>`
          :`<button class="btnghost" onclick="verTicket('${p.id}')">Ticket</button>
            <button class="btn2" onclick="editarPedido('${p.id}')">Editar</button>
            <button class="btn2" onclick="entregar('${p.id}')">${p.entregado?"Reabrir":"Entregar"}</button>
            <button class="btnbad" onclick="borrarPedido('${p.id}')">Eliminar</button>`}
        </div>
      </div></div>`;}).join("")||'<p class="mut">Sin pedidos guardados.</p>';
  for(const el of document.querySelectorAll(".order"))activarSwipe(el);
}
function activarSwipe(el){
  let x0=null;
  el.addEventListener("touchstart",e=>x0=e.touches[0].clientX,{passive:true});
  el.addEventListener("touchmove",e=>{
    if(x0===null)return;
    const dx=e.touches[0].clientX-x0;
    el.style.transform=`translateX(${Math.max(-110,Math.min(110,dx))}px)`;
  },{passive:true});
  el.addEventListener("touchend",e=>{
    const dx=e.changedTouches[0].clientX-(x0||0);x0=null;
    el.style.transform="";
    const p=estado.pedidos.find(x=>x.id===el.dataset.id);
    if(!p||p.esExtras)return;
    if(dx>85)entregar(p.id);else if(dx<-85)borrarPedido(p.id);
  });
}
window.verTicket=function(id){
  const p=estado.pedidos.find(x=>x.id===id),t=totalesPedido(p,estado);
  $("ticket").innerHTML=`<div class="ticket">
    <div style="text-align:center"><b style="font-size:21px">VERONA</b><br>
    <span style="color:#78716c">${new Date().toLocaleDateString("es-MX",{weekday:"long",day:"numeric",month:"long"})}</span></div>
    <hr><div>Cliente: <b>${esc(p.cliente)}</b>${p.entregado?" · ENTREGADO":""}</div><hr>
    ${p.items.map(i=>`<div class="row"><span>${i.qty} × ${esc(prod(i.productoId)?.sabor||i.nombre)}</span><span>${dinero(i.qty*i.precio)}</span></div>`).join("")}
    ${t.ahorro?`<div class="row"><span>Ahorro promociones</span><span>−${dinero(t.ahorro)}</span></div>`:""}
    <div class="row"><span>Promoción</span><span>${t.detalle.join(" + ")||"—"}</span></div>
    <hr><div class="row"><b>TOTAL</b><b style="font-size:20px">${dinero(t.total)}</b></div>
    <div style="text-align:center;color:#78716c">¡Gracias por tu compra!</div></div>
    ${p.esExtras?"":`<div style="height:11px"></div><button class="btn2" style="width:100%" onclick="editarPedido('${p.id}')">Editar pedido</button>`}`;
  $("dlg-ticket").showModal();
};
window.abrirExtras=function(){
  const ex=estado.pedidos.find(p=>p.esExtras);
  extrasTemp=Object.fromEntries(estado.productos.map(p=>[p.id,0]));
  if(ex)for(const i of ex.items)extrasTemp[i.productoId]=i.qty;
  $("extras-def").checked=false;renderExtras();$("dlg-extras").showModal();
};
function renderExtras(){
  $("extras-editor").innerHTML=estado.productos.map(p=>`
    <div class="row"><span><b>${esc(p.sabor||p.nombre)}</b></span>
    <span class="step"><button onclick="extrasCambiar('${p.id}',-1)">−</button>
    <b>${extrasTemp[p.id]||0}</b><button onclick="extrasCambiar('${p.id}',1)">+</button></span></div>`).join("");
  const n=Object.values(extrasTemp).reduce((s,q)=>s+q,0);
  $("extras-total").textContent=`${n} pzas · ${dinero(n*25)} sin promoción`;
}
window.extrasCambiar=function(id,d){extrasTemp[id]=Math.max(0,(extrasTemp[id]||0)+d);renderExtras();};
window.guardarExtras=function(){
  if($("extras-def").checked)estado.extrasDefault={...extrasTemp};
  const nuevo=pedidoExtras({...estado,extrasDefault:extrasTemp});
  const i=estado.pedidos.findIndex(p=>p.esExtras);
  if(i>=0)estado.pedidos[i]=nuevo;else estado.pedidos.unshift(nuevo);
  cerrar("dlg-extras");persistir();
  const t=totalesPedido(nuevo,estado);
  toast(`Extras guardados · ${t.piezas} pzas · ${dinero(t.total)}`);
};

window.configurarGroq=function(){
  $("menu").classList.add("hide");
  $("groq-key").value=localStorage.getItem("verona_groq_key")||"";
  $("dlg-groq").showModal();
};
window.guardarGroq=function(){
  localStorage.setItem("verona_groq_key",$("groq-key").value.trim());
  cerrar("dlg-groq");toast("Clave de Groq guardada en este navegador");
};
async function interpretarGroq(texto){
  const key=(localStorage.getItem("verona_groq_key")||"").trim();
  const catalogo=estado.productos.map(p=>({id:p.id,nombre:p.nombre,categoria:p.categoria}));
  const modelos=["llama-3.3-70b-versatile","llama-3.1-8b-instant","openai/gpt-oss-120b","openai/gpt-oss-20b"];
  let ultimoError=null;
  for(const model of modelos){
    try{
      const r=await fetch("https://api.groq.com/openai/v1/chat/completions",{
        method:"POST",
        headers:{"Content-Type":"application/json","Authorization":"Bearer "+key},
        body:JSON.stringify({model,temperature:0,
          messages:[
            {role:"system",content:"Extrae pedidos de pastes de mensajes de clientes. Responde SOLO JSON: {\"cliente\":string,\"items\":[{\"id\":string,\"qty\":number}],\"avisos\":[string]}. Usa solo ids del catálogo. Cantidades en palabra y docena=12. Lo que no esté en el catálogo va en avisos, no lo inventes."},
            {role:"user",content:"Catálogo: "+JSON.stringify(catalogo)+"\nMensaje: "+texto}
          ]})
      });
      const data=await r.json().catch(()=>({}));
      if(!r.ok)throw new Error("Groq "+r.status+": "+(data.error?.message||"sin detalle"));
      const textoJson=data.choices[0].message.content;
      const parsed=JSON.parse(textoJson.slice(textoJson.indexOf("{"),textoJson.lastIndexOf("}")+1));
      const items={};
      for(const i of parsed.items||[]){
        if(prod(String(i.id)))items[String(i.id)]=Math.min(99,Math.max(1,Number(i.qty)||1));
      }
      return{cliente:parsed.cliente||"",items,avisos:parsed.avisos||[]};
    }catch(e){ultimoError=e;}
  }
  throw ultimoError||new Error("Groq no respondió");
}
window.interpretarMensaje=async function(){
  const texto=$("mensaje").value.trim();
  if(!texto)return toast("Pega primero el mensaje del cliente");
  if(localStorage.getItem("verona_groq_key")){
    toast("Interpretando con Groq…");
    try{preview=await interpretarGroq(texto);}
    catch(e){preview=interpretar(texto,estado.productos);
      preview.avisos=[...(preview.avisos||[]),"Groq no respondió ("+e.message+"); se usó el intérprete local."];}
  }else{
    preview=interpretar(texto,estado.productos);
    preview.avisos=[...(preview.avisos||[]),"Sin clave de Groq: intérprete local. Configúrala en el menú ⋮."];
  }
  const filas=Object.entries(preview.items).map(([id,q])=>
    `<div class="row"><span>${esc(prod(id).sabor||prod(id).nombre)}</span><b>${q}</b></div>`).join("");
  const hayPedido=Object.keys(actual).length>0||!!editando;
  if(!hayPedido){
    if(preview.cliente)$("cliente").value=preview.cliente;
    actual={...preview.items};renderResumen();
    toast(preview.avisos.length?preview.avisos[preview.avisos.length-1]:"Pedido cargado");
    return;
  }
  $("preview").innerHTML=`
    <p class="mut">Cliente detectado: <b style="color:var(--ink)">${esc(preview.cliente||"—")}</b></p>
    ${filas||'<p class="mut">Sin productos detectados.</p>'}
    ${preview.avisos.map(a=>`<p class="mut">⚠️ ${esc(a)}</p>`).join("")}`;
  $("dlg-preview").showModal();
};
window.aplicarPreview=function(modo){
  if(!preview)return;
  if(preview.cliente)$("cliente").value=preview.cliente;
  actual=modo==="reemplazar"?{...preview.items}:{...actual,...preview.items};
  cerrar("dlg-preview");renderResumen();
  toast(modo==="reemplazar"?"Pedido reemplazado":"Productos fusionados");
};

function renderPanadero(){
  const c=consolidado(estado);
  $("m-venta").textContent=dinero(c.venta);
  $("m-costo").textContent=dinero(c.costo);
  $("m-ganancia").textContent=dinero(c.ganancia);
  const filas=Object.values(c.porProducto);
  $("tabla").innerHTML=filas.length?filas.map(p=>`
    <div class="prodrow">
      <span class="badge" style="float:right;text-transform:none;font-size:14px">${p.qty} pzas</span>
      <h3>${esc(p.nombre)}</h3>
      <div class="mut">${esc(p.categoria)}</div>
      <div class="cols">
        <div><small>Costo unit.</small><b>${dinero(p.qty?p.costo/p.qty:0)}</b></div>
        <div><small>Costo total</small><b>${dinero(p.costo)}</b></div>
        <div><small>Venta acum.</small><b>${dinero(p.venta)}</b></div>
      </div></div>`).join("")
    :'<p class="mut">No hay pedidos guardados hoy.</p>';
  $("reporte").textContent=reportePanadero(estado);
}
window.copiarReporte=function(){
  const texto=reportePanadero(estado);
  if(navigator.clipboard)navigator.clipboard.writeText(texto).then(()=>toast("Mensaje copiado para WhatsApp"));
  else toast("No se pudo copiar");
};
window.editarPlantilla=function(){
  $("menu").classList.add("hide");$("plantilla").value=estado.plantilla;
  $("dlg-plantilla").showModal();
};
window.administrarCategorias=function(){
  $("menu").classList.add("hide");renderCatalogo();$("dlg-categorias").showModal();
};
let promosTemp=[];
window.configurarPromos=function(){
  promosTemp=JSON.parse(JSON.stringify(estado.promociones));
  renderPromosEditor();$("dlg-promos").showModal();
};
function renderPromosEditor(){
  $("promos-editor").innerHTML=promosTemp.map((pr,i)=>`
   <div class="prodcard">
    <div class="row" style="border:0;padding-top:0">
      <b style="font-size:16px">Promoción ${i+1}</b>
      <span style="display:flex;gap:14px;align-items:center">
        <label style="display:flex;gap:7px;align-items:center;margin:0;text-transform:none;letter-spacing:0;color:var(--ink);font-size:14px">
          <input type="checkbox" ${pr.activa?"checked":""} style="width:20px;height:20px;accent-color:#e879f9"
            onchange="promosTemp[${i}].activa=this.checked"> Activa</label>
        <button class="link" style="color:var(--bad);font-size:18px" onclick="promosTemp.splice(${i},1);renderPromosEditor()">🗑</button>
      </span>
    </div>
    <input value="${esc(pr.nombre)}" oninput="promosTemp[${i}].nombre=this.value" style="margin:8px 0">
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:11px">
      <select onchange="promosTemp[${i}].tipo=this.value;renderPromosEditor()">
        <option value="cantidad_precio" ${pr.tipo==="cantidad_precio"?"selected":""}>Precio por cant</option>
        <option value="porcentaje" ${pr.tipo==="porcentaje"?"selected":""}>Porcentaje</option>
      </select>
      <select onchange="promosTemp[${i}].categoria=this.value">
        ${estado.categorias.map(c=>`<option ${pr.categoria===c?"selected":""}>${esc(c)}</option>`).join("")}
      </select>
    </div>
    ${pr.tipo==="cantidad_precio"?`
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:11px">
      <div><label>Piezas</label><input type="number" value="${pr.cantidad}" oninput="promosTemp[${i}].cantidad=Number(this.value)"></div>
      <div><label>Precio total $</label><input type="number" value="${pr.precio}" oninput="promosTemp[${i}].precio=Number(this.value)"></div>
    </div>`:`
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:11px">
      <div><label>Porcentaje %</label><input type="number" value="${pr.porcentaje}" oninput="promosTemp[${i}].porcentaje=Number(this.value)"></div>
      <div><label>Monto mínimo $</label><input type="number" value="${pr.minimo}" oninput="promosTemp[${i}].minimo=Number(this.value)"></div>
    </div>`}
   </div>`).join("");
}
window.renderPromosEditor=renderPromosEditor;
Object.defineProperty(window,"promosTemp",{get:()=>promosTemp,set:v=>promosTemp=v});
window.agregarPromoTemp=function(){
  promosTemp.push({id:"promo_"+Date.now(),nombre:"",tipo:"cantidad_precio",categoria:estado.categorias[0]||"Pastes",cantidad:3,precio:70,porcentaje:10,minimo:250,activa:true});
  renderPromosEditor();
};
window.restablecerPromos=function(){
  promosTemp=[
    {id:"promo_1",nombre:"4 pastes por $90",tipo:"cantidad_precio",categoria:"Pastes",cantidad:4,precio:90,porcentaje:0,minimo:0,activa:true},
    {id:"promo_2",nombre:"5 pastes por $110",tipo:"cantidad_precio",categoria:"Pastes",cantidad:5,precio:110,porcentaje:0,minimo:0,activa:true},
    {id:"promo_3",nombre:"6 Pastes por $130",tipo:"cantidad_precio",categoria:"Pastes",cantidad:6,precio:130,porcentaje:0,minimo:0,activa:true}
  ];
  renderPromosEditor();
};
window.guardarPromos=function(){
  const conNombre=promosTemp.filter(pr=>pr.nombre.trim());
  const invalida=conNombre.find(pr=>pr.activa&&!promoValida(pr));
  if(invalida)return toast(`Revisa "${invalida.nombre.trim()}": piezas y precio deben ser mayores que cero`);
  estado.promociones=conNombre;
  cerrar("dlg-promos");persistir();renderResumen();toast("Promociones guardadas");
};
window.guardarPlantilla=function(){
  estado.plantilla=$("plantilla").value;cerrar("dlg-plantilla");persistir();renderPanadero();toast("Plantilla guardada");
};

let filtroCat="Todos";
window.filtrarCat=function(c){filtroCat=c;renderCatalogo();};
function renderCatalogo(){
  if(filtroCat!=="Todos"&&!estado.categorias.includes(filtroCat))filtroCat="Todos";
  $("conteo-prod").textContent=`${estado.productos.length} productos`;
  $("filtros").innerHTML=["Todos",...estado.categorias].map(c=>
    `<button class="chip ${filtroCat===c?"on":""}" onclick="filtrarCat(decodeURIComponent('${encodeURIComponent(c)}'))">${esc(c)}</button>`).join("");
  const lista=estado.productos.filter(p=>filtroCat==="Todos"||p.categoria===filtroCat);
  $("catalogo").innerHTML=lista.map(p=>`
    <div class="prodcard">
      <span class="badge" style="float:right">${esc(p.categoria)}</span>
      <h3>${esc(p.nombre)}</h3>
      <div class="row"><span class="mut">Costo:</span><span>${dinero(p.costo)}</span></div>
      <div class="row"><span class="mut">Venta:</span><b>${dinero(p.precio)}</b></div>
      <div class="row"><span class="mut">Ganancia por pieza:</span><b style="color:var(--ok)">${dinero(p.precio-p.costo)}</b></div>
      <div class="actions">
        <button class="btn2" onclick="editarProducto('${p.id}')">✎ Editar</button>
        <button class="btnbad" onclick="borrarProducto('${p.id}')">🗑 Eliminar</button>
      </div></div>`).join("")||'<p class="mut">Sin productos en esta categoría.</p>';
  $("categorias-lista").innerHTML=estado.categorias.map(c=>`
    <div class="row"><span><b>${esc(c)}</b> <span class="mut">${estado.productos.filter(p=>p.categoria===c).length} productos</span></span>
    <button class="btnbad" onclick="borrarCategoria(decodeURIComponent('${encodeURIComponent(c)}'))">Eliminar</button></div>`).join("");
  const opciones=estado.categorias.map(c=>`<option value="${esc(c)}">${esc(c)}</option>`).join("");
  for(const id of["prod-categoria","np-categoria"]){
    const sel=$(id),antes=sel.value;sel.innerHTML=opciones;
    if(estado.categorias.includes(antes))sel.value=antes;
  }
}
window.guardarNuevoProducto=function(){
  const nombre=$("np-nombre").value.trim();
  if(!nombre)return toast("Escribe el nombre del producto");
  estado.productos.push({id:Date.now().toString(),nombre,
    sabor:nombre.replace(/^Paste de /,""),categoria:$("np-categoria").value,
    costo:Number($("np-costo").value)||0,precio:Number($("np-precio").value)||0});
  $("np-nombre").value="";persistir();renderCatalogo();renderResumen();toast("Producto guardado");
};
window.editarProducto=function(id){
  renderCatalogo();
  const p=prod(id);$("prod-id").value=id;$("prod-nombre").value=p.nombre;
  $("prod-categoria").value=p.categoria;$("prod-costo").value=p.costo;$("prod-precio").value=p.precio;
  $("dlg-producto").showModal();
};
window.nuevoProducto=function(){
  $("prod-id").value="";$("prod-nombre").value="";$("prod-costo").value=14;$("prod-precio").value=25;
  renderCatalogo();$("dlg-producto").showModal();
};
window.guardarProducto=function(){
  const id=$("prod-id").value,nombre=$("prod-nombre").value.trim();
  if(!nombre)return toast("Escribe el nombre del producto");
  const datos={nombre,sabor:nombre.replace(/^Paste de /,""),categoria:$("prod-categoria").value,
    costo:Number($("prod-costo").value)||0,precio:Number($("prod-precio").value)||0};
  if(id)Object.assign(prod(id),datos);
  else estado.productos.push({id:Date.now().toString(),...datos});
  cerrar("dlg-producto");persistir();renderCatalogo();renderResumen();toast("Producto guardado");
};
window.borrarProducto=function(id){
  confirmar("Eliminar producto","¿Seguro que quieres eliminar este producto del catálogo?",()=>{
    estado.productos=estado.productos.filter(p=>p.id!==id);persistir();renderCatalogo();toast("Producto eliminado");
  });
};
window.agregarCategoria=function(){
  const c=$("nueva-categoria").value.trim();if(!c)return toast("Escribe la categoría");
  if(estado.categorias.some(x=>x.toLowerCase()===c.toLowerCase()))
    return toast("Esa categoría ya existe");
  estado.categorias.push(c);
  $("nueva-categoria").value="";persistir();renderCatalogo();renderResumen();
  toast("Categoría agregada");
};
window.borrarCategoria=function(c){
  const enUso=estado.productos.filter(p=>p.categoria===c).length;
  if(enUso)return toast(`No se puede eliminar: ${c} tiene ${enUso} producto(s)`);
  confirmar("Eliminar categoría",`¿Eliminar la categoría ${c}?`,()=>{
    estado.categorias=estado.categorias.filter(x=>x!==c);
    if(filtroCat===c)filtroCat="Todos";
    persistir();renderCatalogo();renderResumen();toast("Categoría eliminada");
  });
};
window.editarPromo=function(id){
  const pr=estado.promociones.find(p=>p.id===id);
  $("promo-id").value=id;$("promo-nombre").value=pr.nombre;$("promo-tipo").value=pr.tipo;
  $("promo-cantidad").value=pr.cantidad;$("promo-precio").value=pr.precio;
  $("promo-porcentaje").value=pr.porcentaje;$("promo-minimo").value=pr.minimo;
  $("promo-activa").checked=pr.activa;$("dlg-promo").showModal();
};
window.nuevaPromo=function(){
  $("promo-id").value="";$("promo-nombre").value="";$("promo-tipo").value="cantidad_precio";
  $("promo-cantidad").value=3;$("promo-precio").value=70;$("promo-porcentaje").value=10;
  $("promo-minimo").value=250;$("promo-activa").checked=true;$("dlg-promo").showModal();
};
window.guardarPromo=function(){
  const id=$("promo-id").value,nombre=$("promo-nombre").value.trim();
  if(!nombre)return toast("Escribe el nombre de la promoción");
  const datos={nombre,tipo:$("promo-tipo").value,categoria:"Pastes",
    cantidad:Number($("promo-cantidad").value)||0,precio:Number($("promo-precio").value)||0,
    porcentaje:Number($("promo-porcentaje").value)||0,minimo:Number($("promo-minimo").value)||0,
    activa:$("promo-activa").checked};
  if(id)Object.assign(estado.promociones.find(p=>p.id===id),datos);
  else estado.promociones.push({id:"promo_"+Date.now(),...datos});
  cerrar("dlg-promo");persistir();renderCatalogo();renderResumen();toast("Promoción guardada");
};
window.borrarPromo=function(id){
  confirmar("Eliminar promoción","¿Seguro que quieres eliminar esta promoción?",()=>{
    estado.promociones=estado.promociones.filter(p=>p.id!==id);persistir();renderCatalogo();renderResumen();
  });
};
window.cerrar=cerrar;

function renderTodo(){renderPedidos();}
renderResumen();renderPedidos();
