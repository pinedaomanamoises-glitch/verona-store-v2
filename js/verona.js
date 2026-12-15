// Lógica de negocio Verona: promociones, totales, consolidado y reporte.
export function dinero(n){return "$"+Number(n).toFixed(2);}

// Mejor promoción posible por categoría: combina/repite grupos cantidad_precio
// y deja el resto a precio normal. Las de porcentaje compiten como alternativa
// única, sin doble descuento.
export function mejorPromocion(piezas,precioUnitario,promociones,subtotal){
  const grupos=promociones.filter(p=>p.activa&&p.tipo==="cantidad_precio");
  const dp=[{costo:0,detalle:[]}];
  for(let i=1;i<=piezas;i++){
    let mejor={costo:dp[i-1].costo+precioUnitario,detalle:dp[i-1].detalle};
    for(const pr of grupos)if(i>=pr.cantidad){
      const c=dp[i-pr.cantidad].costo+pr.precio;
      if(c<mejor.costo)mejor={costo:c,detalle:[...dp[i-pr.cantidad].detalle,pr.nombre]};
    }
    dp.push(mejor);
  }
  let resultado={total:dp[piezas].costo,detalle:dp[piezas].detalle};
  for(const pr of promociones.filter(p=>p.activa&&p.tipo==="porcentaje")){
    if(subtotal>=pr.minimo){
      const c=subtotal*(1-pr.porcentaje/100);
      if(c<resultado.total)resultado={total:c,detalle:[pr.nombre]};
    }
  }
  return{total:resultado.total,ahorro:Math.max(0,subtotal-resultado.total),detalle:resultado.detalle};
}

export function totalesPedido(pedido,estado){
  const piezas=pedido.items.reduce((s,i)=>s+i.qty,0);
  const subtotal=pedido.items.reduce((s,i)=>s+i.qty*i.precio,0);
  const costo=pedido.items.reduce((s,i)=>s+i.qty*i.costo,0);
  if(pedido.esExtras||pedido.promocion==="sin")
    return{piezas,subtotal,costo,total:subtotal,ahorro:0,detalle:pedido.esExtras?["Sin promoción"]:[]};
  if(pedido.promocion&&pedido.promocion!=="automatica"){
    const pr=estado.promociones.find(p=>p.id===pedido.promocion);
    if(pr&&pr.tipo==="cantidad_precio"&&piezas>=pr.cantidad){
      const grupos=Math.floor(piezas/pr.cantidad),resto=piezas%pr.cantidad;
      const total=grupos*pr.precio+resto*25;
      return{piezas,subtotal,costo,total,ahorro:subtotal-total,detalle:Array(grupos).fill(pr.nombre)};
    }
    if(pr&&pr.tipo==="porcentaje"&&subtotal>=pr.minimo){
      const total=subtotal*(1-pr.porcentaje/100);
      return{piezas,subtotal,costo,total,ahorro:subtotal-total,detalle:[pr.nombre]};
    }
  }
  const m=mejorPromocion(piezas,25,estado.promociones,subtotal);
  return{piezas,subtotal,costo,total:m.total,ahorro:m.ahorro,detalle:m.detalle};
}

export function consolidado(estado){
  const porProducto={},porCategoria={};let venta=0,costo=0,piezas=0;
  for(const p of estado.pedidos){
    const t=totalesPedido(p,estado);venta+=t.total;costo+=t.costo;piezas+=t.piezas;
    for(const i of p.items){
      porProducto[i.productoId]=porProducto[i.productoId]||{nombre:i.nombre,categoria:i.categoria,qty:0,costo:0,venta:0};
      porProducto[i.productoId].qty+=i.qty;
      porProducto[i.productoId].costo+=i.qty*i.costo;
      porProducto[i.productoId].venta+=i.qty*i.precio;
      porCategoria[i.categoria]=(porCategoria[i.categoria]||0)+i.qty;
    }
  }
  return{porProducto,porCategoria,venta,costo,ganancia:venta-costo,piezas};
}

export function reportePanadero(estado){
  const c=consolidado(estado);
  const fecha=new Date().toLocaleDateString("es-MX",{weekday:"long",day:"numeric",month:"long"});
  const categorias=Object.entries(c.porCategoria).map(([k,v])=>`${k}: ${v} pzas`).join("\n");
  const productos=Object.values(c.porProducto).sort((a,b)=>b.qty-a.qty)
    .map(p=>`• ${p.nombre}: ${p.qty}`).join("\n");
  return estado.plantilla
    .replaceAll("{fecha}",fecha)
    .replaceAll("{categorias_piezas}",categorias)
    .replaceAll("{productos}",productos)
    .replaceAll("{costo_total}",dinero(c.costo))
    .replaceAll("{total_pedidos}",String(estado.pedidos.length));
}
