// Intérprete local de mensajes (en GitHub Pages no hay IA de servidor).
// Detecta cliente, productos y cantidades; lo fuera de catálogo va a avisos.
const NUMEROS={un:1,una:1,uno:1,dos:2,tres:3,cuatro:4,cinco:5,seis:6,siete:7,
ocho:8,nueve:9,diez:10,once:11,doce:12,docena:12};
function norm(s){return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");}
const ALIAS={hawaino:"Hawaino",hawaiano:"Hawaino",nutela:"Nutella",nutella:"Nutella",
"papa con carne":"Papa con Carne",tinga:"Tinga de Pollo",mole:"Mole"};

export function interpretar(texto,productos){
  const t=norm(texto),items={},avisos=[];
  const nombre=(texto.match(/a nombre de\s+([A-Za-zÁÉÍÓÚáéíóúñÑ]+)/i)||[])[1]||"";
  for(const p of productos){
    const claves=[norm(p.sabor),norm(p.sabor).split(" ")[0],
      ...Object.keys(ALIAS).filter(a=>ALIAS[a]===p.sabor)];
    for(const clave of [...new Set(claves)]){
      if(!t.includes(clave))continue;
      const re=new RegExp("(media\\s+docena|\\d+|un|una|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|docena)?\\s*(?:pastes?\\s*(?:de\\s*)?)?"+clave.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"));
      const m=t.match(re);
      let q=1;
      if(m&&m[1])q=m[1].startsWith("media")?6:(parseInt(m[1])||NUMEROS[m[1]]||1);
      items[p.id]=Math.min(99,Math.max(1,q));
      break;
    }
  }
  if(!Object.keys(items).length)avisos.push("No detecté productos del catálogo en el mensaje.");
  return{cliente:nombre,items,avisos};
}
