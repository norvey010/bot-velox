const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname,'../..');
const cases = require('./cases.json');
const source = fs.readFileSync(path.join(root,'index.js'),'utf8');
const start=source.indexOf('function normalizarTextoPedido');
const end=source.indexOf('function clasificarConfirmacionPedido');
assert(start>=0 && end>start,'No se encontró el validador');
const validate = new Function(source.slice(start,end)+'return validarYCalcularItemsPedido')();
const menu=fs.readFileSync(path.join(root,'menu.html'),'utf8');
const normalize=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const selectors=new Function('todosLosProductos','normalizarTexto','etiquetaPorDefectoGrupo',menu.slice(menu.indexOf('function obtenerOpcionesProducto'),menu.indexOf('function textoBotonPersonalizacion'))+'return obtenerPersonalizacionProducto')([],normalize,s=>s);
const {validarProductosMenu}=require('../../menu-import');
let count=0;
for(const {id,producto:p,esperado:e} of cases){
 const saved=validarProductosMenu([p])[0];
 assert.equal(saved.opciones[0].max_selecciones,e.max,id);count++;
 assert.equal(selectors(saved).selectores[0].max_selecciones,e.max,id);count++;
 for(let mask=0;mask<64;mask++){
  const selected=p.opciones.filter((_,i)=>mask&(1<<i));
  for(const qty of [1,2,5]){
   const input=qty+' x '+p.nombre+selected.map(o=>' | '+o.grupo+'='+o.nombre).join('');
   const result=validate(input,[saved]);
   if(selected.length>=e.min&&selected.length<=e.max){assert.equal(result.error,undefined,id+': '+input);assert.equal(result.total,p.precio*qty,id);}
   else assert.ok(result.error,id+': '+input);
   count++;
  }
 }
}

// Independent groups: all combinations of flavor, drink and sauce.
for(let max=1;max<=3;max++){
 const p={nombre:'Combo familiar',categoria:'Combos',precio:45000,opciones:['Sabores','Bebidas','Salsas'].flatMap((grupo,g)=>Array.from({length:3},(_,i)=>({grupo,nombre:'Opción '+(i+1),max_selecciones:g===0?max:1})))};
 const saved=validarProductosMenu([p])[0];
 for(let mask=0;mask<512;mask++){
  const selected=p.opciones.filter((_,i)=>mask&(1<<i));
  const counts=['Sabores','Bebidas','Salsas'].map(g=>selected.filter(o=>o.grupo===g).length);
  for(const qty of [1,2,5]){
   const result=validate(qty+' x '+p.nombre+selected.map(o=>' | '+o.grupo+'='+o.nombre).join(''),[saved]);
   const valid=counts[0]>=1&&counts[0]<=max&&counts[1]===1&&counts[2]===1;
   if(valid){assert.equal(result.error,undefined);assert.equal(result.total,qty*p.precio);}
   else assert.ok(result.error);
   count++;
  }
 }
}

console.log(count+' casos aprobados; sin API, base de datos ni WhatsApp.');
