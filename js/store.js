// Estado local versionado. En GitHub Pages los datos viven en cada navegador.
const CLAVE="verona_v2_estado";
const SABORES=["Frutos Rojos","Piña con Queso","Fresa con Queso","Zarzamora con Queso",
"Crema Pastelera","Arroz con Leche","Manzana con Queso","Nutella","Cajeta","Hawaino",
"Pepperoni","Jamón a la Crema","Picadillo","Choriqueso","Salchicha a la Crema",
"Frijol con Chorizo","Mole","3 Quesos","Tinga de Pollo","Papa con Carne"];

export function estadoInicial(){
  const productos=SABORES.map((s,i)=>({id:String(i+1),nombre:"Paste de "+s,sabor:s,
    categoria:"Pastes",costo:14,precio:25}));
  // Extras por defecto: producto 1 x5 y el resto x1 = 24 pzas / $600.
  const extrasDefault=Object.fromEntries(productos.map((p,i)=>[p.id,i===0?5:1]));
  const e={
    version:2,
    categorias:["Pastes","Pan de muerto","Pizzas"],
    productos,
    promociones:[
      {id:"promo_1",nombre:"4 pastes por $90",tipo:"cantidad_precio",categoria:"Pastes",cantidad:4,precio:90,porcentaje:0,minimo:0,activa:true},
      {id:"promo_2",nombre:"5 pastes por $110",tipo:"cantidad_precio",categoria:"Pastes",cantidad:5,precio:110,porcentaje:0,minimo:0,activa:true},
      {id:"promo_3",nombre:"6 Pastes por $130",tipo:"cantidad_precio",categoria:"Pastes",cantidad:6,precio:130,porcentaje:0,minimo:0,activa:true}
    ],
    plantilla:"*REPORTE PARA PANADERÍA*\n📅 Fecha: {fecha}\n------------------------------\n\n*TOTALES POR CATEGORÍA Y PIEZAS:*\n{categorias_piezas}\n\n*DETALLE DE PRODUCTOS:*\n{productos}\n\nCosto total: {costo_total}\nPedidos: {total_pedidos}",
    extrasDefault,
    pedidos:[]
  };
  e.pedidos=[pedidoExtras(e)];
  return e;
}
export function pedidoExtras(estado){
  return{id:"extras",cliente:"Extras",esExtras:true,entregado:false,promocion:"sin",
    items:Object.entries(estado.extrasDefault).filter(([,q])=>q>0).map(([id,q])=>{
      const p=estado.productos.find(x=>x.id===id);
      return{productoId:id,nombre:p?p.nombre:id,categoria:p?p.categoria:"Pastes",
        qty:q,precio:25,costo:p?p.costo:14};
    })};
}
export function cargar(){
  try{
    const e=JSON.parse(localStorage.getItem(CLAVE));
    if(e&&e.version===2&&Array.isArray(e.pedidos)){
      // Normaliza promociones guardadas por versiones anteriores:
      // números como texto o sin categoría hacían que no aplicaran.
      e.promociones=(e.promociones||[]).map(pr=>({
        ...pr,
        categoria:pr.categoria||"Pastes",
        cantidad:Number(pr.cantidad)||0,
        precio:Number(pr.precio)||0,
        porcentaje:Number(pr.porcentaje)||0,
        minimo:Number(pr.minimo)||0,
        activa:pr.activa!==false
      }));
      return e;
    }
  }catch(_){}
  const e=estadoInicial();guardar(e);return e;
}
export function guardar(estado){localStorage.setItem(CLAVE,JSON.stringify(estado));}
