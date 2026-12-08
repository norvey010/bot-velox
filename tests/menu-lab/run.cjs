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
console.log(count+' casos aprobados; sin API, base de datos ni WhatsApp.');
