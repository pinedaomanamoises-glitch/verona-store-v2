// Lógica de negocio Verona: promociones, totales, consolidado y reporte.
export function dinero(n){return "$"+Number(n).toFixed(2);}

// Una promoción solo es válida con valores sanos: piezas enteras >= 1,
// precio >= 0, porcentaje 0-100 y mínimo >= 0. Así una promo guardada con
// "Piezas" vacío (cantidad 0) se ignora en vez de tronar el cálculo.
export function promoValida(pr){
  if(!pr||!pr.activa)return false;
  if(pr.tipo==="cantidad_precio")
    return Number.isInteger(pr.cantidad)&&pr.cantidad>=1&&Number.isFinite(pr.precio)&&pr.precio>=0;
  if(pr.tipo==="porcentaje")
    return Number.isFinite(pr.porcentaje)&&pr.porcentaje>0&&pr.porcentaje<=100
      &&Number.isFinite(pr.minimo)&&pr.minimo>=0;
  return false;
}

// Precios unitarios de los items de una categoría, de mayor a menor: los
// grupos de promoción toman primero las piezas más caras y el resto que
// queda a precio normal es el más barato (la mejor promoción posible).
function preciosCategoria(items,categoria){
  const precios=[];
  for(const i of items)if(i.categoria===categoria)
    for(let q=0;q<i.qty;q++)precios.push(i.precio);
  return precios.sort((a,b)=>b-a);
}

// Mejor promoción posible DENTRO de una categoría: combina/repite grupos
// cantidad_precio de esa categoría y deja el resto a su precio real. Las de
// porcentaje de esa categoría compiten como alternativa única, sin doble
// descuento. Las demás categorías no entran en este cálculo.
export function mejorPromocionCategoria(items,categoria,promociones){
  const precios=preciosCategoria(items,categoria);
  const subtotal=precios.reduce((s,p)=>s+p,0);
  const deCategoria=promociones.filter(p=>promoValida(p)&&p.categoria===categoria);
  const grupos=deCategoria.filter(p=>p.tipo==="cantidad_precio");
  const dp=[{costo:0,detalle:[]}];
  for(let i=1;i<=precios.length;i++){
    let mejor={costo:dp[i-1].costo+precios[i-1],detalle:dp[i-1].detalle};
    for(const pr of grupos)if(i>=pr.cantidad){
      const c=dp[i-pr.cantidad].costo+pr.precio;
      if(c<mejor.costo)mejor={costo:c,detalle:[...dp[i-pr.cantidad].detalle,pr.nombre]};
    }
    dp.push(mejor);
  }
  let resultado={total:dp[precios.length].costo,detalle:dp[precios.length].detalle};
  for(const pr of deCategoria.filter(p=>p.tipo==="porcentaje")){
    if(subtotal>=pr.minimo){
      const c=subtotal*(1-pr.porcentaje/100);
      if(c<resultado.total)resultado={total:c,detalle:[pr.nombre]};
    }
  }
  return{total:resultado.total,subtotal,detalle:resultado.detalle};
}

export function totalesPedido(pedido,estado){
  const piezas=pedido.items.reduce((s,i)=>s+i.qty,0);
  const subtotal=pedido.items.reduce((s,i)=>s+i.qty*i.precio,0);
  const costo=pedido.items.reduce((s,i)=>s+i.qty*i.costo,0);
  if(pedido.esExtras||pedido.promocion==="sin")
    return{piezas,subtotal,costo,total:subtotal,ahorro:0,detalle:pedido.esExtras?["Sin promoción"]:[]};
  const categorias=[...new Set(pedido.items.map(i=>i.categoria))];
  if(pedido.promocion&&pedido.promocion!=="automatica"){
    const pr=estado.promociones.find(p=>p.id===pedido.promocion);
    if(promoValida(pr)){
      // La promo elegida solo descuenta su categoría; lo demás va normal.
      const precios=preciosCategoria(pedido.items,pr.categoria);
      const subtotalCat=precios.reduce((s,p)=>s+p,0);
      const resto=subtotal-subtotalCat;
      if(pr.tipo==="cantidad_precio"&&precios.length>=pr.cantidad){
        const grupos=Math.floor(precios.length/pr.cantidad);
        const sobran=precios.slice(grupos*pr.cantidad);
        const total=resto+grupos*pr.precio+sobran.reduce((s,p)=>s+p,0);
        return{piezas,subtotal,costo,total,ahorro:subtotal-total,detalle:Array(grupos).fill(pr.nombre)};
      }
      if(pr.tipo==="porcentaje"&&subtotalCat>=pr.minimo){
        const total=resto+subtotalCat*(1-pr.porcentaje/100);
        return{piezas,subtotal,costo,total,ahorro:subtotal-total,detalle:[pr.nombre]};
      }
    }
  }
  // Automática: mejor promoción por cada categoría presente en el pedido.
  let total=0;const detalle=[];
  for(const categoria of categorias){
    const m=mejorPromocionCategoria(pedido.items,categoria,estado.promociones);
    total+=m.total;detalle.push(...m.detalle);
  }
  return{piezas,subtotal,costo,total,ahorro:Math.max(0,subtotal-total),detalle};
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
  const fecha=new Date().toLocaleDateString("es-MX");
  const categorias=Object.entries(c.porCategoria).map(([k,v])=>`• ${k}: ${v} pzas`).join("\n");
  const productos=Object.values(c.porProducto).sort((a,b)=>b.qty-a.qty)
    .map(p=>`• ${p.qty} pzas — ${p.nombre}`).join("\n");
  return estado.plantilla
    .replaceAll("{fecha}",fecha)
    .replaceAll("{categorias_piezas}",categorias)
    .replaceAll("{productos}",productos)
    .replaceAll("{costo_total}",dinero(c.costo))
    .replaceAll("{total_pedidos}",String(estado.pedidos.length));
}
