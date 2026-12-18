const assert=require('node:assert/strict');
const ref=require('./fixtures/rodeo-sexta-referencia.json');
const norm=v=>String(v??'').normalize('NFC').trim().replace(/\s+/g,' ').toUpperCase();
function evaluar(productos){
const fallos=[];const check=(ok,msg)=>{if(!ok)fallos.push(msg)};
check(productos.length===ref.productosCompletos,'Cantidad de productos completos');
for(const [nombre,precio] of ref.presentaciones){
const ps=productos.filter(p=>norm(p.nombre)===norm(nombre));
check(ps.length===1,nombre+': identidad');if(ps.length!==1)continue;
const p=ps[0];check(Number(p.precio)===precio,nombre+': precio');
const opciones=(p.opciones||[]).filter(o=>!String(o.grupo).startsWith('__'));
check(opciones.length===ref.sabores.length,nombre+': cantidad de sabores');
for(const [s,d] of ref.sabores){const os=opciones.filter(o=>norm(o.nombre)===norm(s));check(os.length===1&&norm(os[0].descripcion)===norm(d),nombre+': '+s);}
}
for(const p of productos){const prefs=(p.opciones||[]).filter(o=>o.grupo==='__velox_preferencia_semantica__'&&o.nombre!=='__evaluado__');check(prefs.length===(ref.preferenciasEsperadas.includes(p.nombre)?1:0),p.nombre+': preferencias');if(prefs.length)check(norm(prefs[0].nombre)==='GASEOSA',p.nombre+': componente');check(Boolean(p.imagen_url),p.nombre+': imagen');}
check(productos.filter(p=>Number(p.precio)>0).length===ref.preciosLegibles,'Cantidad de precios legibles');
check(productos.some(p=>norm(p.nombre)==='SUPER MEXICANA'&&norm(p.descripcion)===norm(ref.descripcionSuperMexicana)),'Descripción SUPER MEXICANA');
return fallos;
}
module.exports={evaluar};
if(require.main===module){const path=process.argv[2];assert(path,'Proporcione un resultado real independiente en JSON');const data=JSON.parse(require('node:fs').readFileSync(path,'utf8'));const fallos=evaluar(data.productos||data);console.log(JSON.stringify({fallos},null,2));if(fallos.length)process.exitCode=1;}
