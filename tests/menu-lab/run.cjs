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


// Import pipeline regression with synthetic model output. No API, server, or database.
async function regressionCatalogoExplicito() {
 const inicio=source.indexOf('async function procesarFuentesLecturaMenu(');
 const fin=source.indexOf('function errorLecturaMenu(',inicio);
 const auxiliaresInicio=source.indexOf('function claveFotoMenu(');
 const auxiliaresFin=source.indexOf('async function auditarPreferenciasMenu(',auxiliaresInicio);
 assert(inicio>=0 && fin>inicio && auxiliaresInicio>=0 && auxiliaresFin>auxiliaresInicio);
 const build=new Function('openai','registrarUsoIA','auditarPreferenciasMenu','validarProductosMenu','errorMenu','process','console',
   source.slice(auxiliaresInicio,auxiliaresFin)+source.slice(inicio,fin)+'return {procesarFuentesLecturaMenu,claveFotoMenu};');
 const scenarios=[
  {id:'same-group',catalogGroup:'Sabor',refs:[{grupo:'Sabor',familia:'Pizzas',max_selecciones:3}],group:'Sabor',max:3,count:3,pending:false},
  {id:'different-group',catalogGroup:'Sabores',refs:[{grupo:'Sabor',familia:'Pizzas',max_selecciones:2}],group:'Sabor',max:2,count:3,pending:false},
  {id:'implicit-legacy',catalogGroup:'Sabores',refs:[],group:'Sabores',max:1,count:3,pending:false},
  {id:'invalid-explicit',catalogGroup:'Sabores',refs:[{grupo:'Sabor',familia:'Pizzas',max_selecciones:0}],group:'Sabor',max:0,count:0,pending:true}
 ];
 let checked=0;
 for(let round=1;round<=2;round++){
  for(const s of scenarios){
   const p={nombre:'Pizza familiar QA',precio:38700,descripcion:'Queso y masa',categoria:'Pizzas',familia:'Pizzas',es_combo:false,familia_combo:'',revision_opciones:false,opciones:[],preferencias_secundarias:[],referencias_catalogo:s.refs};
   const variantes=['Hawaiana','Pollo','Champiñones'].map(nombre=>({nombre,grupo:s.catalogGroup,familia:'Pizzas',categoria:'Pizzas',descripcion:''}));
   let calls=0;
   const openai={chat:{completions:{create:async()=>{calls++;return {model:'mock-qa',usage:{total_tokens:0},choices:[{finish_reason:'stop',message:{content:JSON.stringify({productos:[p],variantes})}}]};}}}};
   const {procesarFuentesLecturaMenu,claveFotoMenu}=build(openai,()=>{},async productos=>productos,validarProductosMenu,m=>new Error(m),{env:{}},{info:()=>{}});
   const photo='https://example.invalid/qa-photo.webp';
   const result=await procesarFuentesLecturaMenu({fuentesMenu:[{type:'text',text:'Carta ficticia QA'}],versionMenu:'qa',restaurante_id:'synthetic-qa',idLectura:'qa-'+round,fotosActuales:new Map([[claveFotoMenu(p),photo]])});
   assert.equal(calls,1,s.id);
   assert.equal(result.productos.length,1,s.id);
   const saved=result.productos[0];
   assert.equal(saved.nombre,p.nombre,s.id);assert.equal(saved.precio,p.precio,s.id);
   assert.equal(saved.descripcion,p.descripcion,s.id);assert.equal(saved.categoria,p.categoria,s.id);
   assert.equal(saved.imagen_url,photo,s.id);assert.equal(saved.revision_opciones,s.pending,s.id);
   const visible=saved.opciones.filter(o=>!o.grupo.startsWith('__'));
   assert.equal(visible.length,s.count,s.id);
   assert.deepEqual(visible.map(o=>o.nombre),s.count?variantes.map(o=>o.nombre):[],s.id);
   assert(visible.every(o=>o.grupo===s.group&&o.max_selecciones===s.max),s.id);
   checked++;
  }
  console.log('Regresión catálogo explícito, ronda '+round+': '+scenarios.length+'/'+scenarios.length+' escenarios simulados aprobados.');
 }
 console.log(checked+' escenarios de importación simulada; 0 llamadas reales a IA.');
}
regressionCatalogoExplicito().catch(e=>{console.error(e);process.exitCode=1;});
