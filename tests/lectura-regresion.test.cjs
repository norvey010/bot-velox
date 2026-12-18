const assert=require('node:assert/strict');
const fs=require('node:fs');
const s=fs.readFileSync(require('node:path').join(__dirname,'../index.js'),'utf8');
const names=['compararLecturasMenu','aplicarResolucionLecturas','catalogosCompartidosMenu'];
const f=new Function(names.map(n=>{const i=s.indexOf('function '+n+'(');assert(i>=0);return s.slice(i,s.indexOf('\n}',i)+2)}).join('\n')+'\nreturn {'+names.join(',')+'}')();
for(let round=1;round<=2;round++){
const opt={grupo:'Variante',nombre:'A',descripcion:'Componente original',max_selecciones:1};
const a={nombre:'Producto A',categoria:'General',precio:100,descripcion:'Original',opciones:[opt],catalogo_origen:'familia'};
const b={...a,precio:200,descripcion:'Nueva',imagen_url:'foto'};
const d=f.compararLecturasMenu([a],[b]);assert.deepEqual(d,[{nombre:'producto a',campos:['descripcion','precio']}]);
const r=f.aplicarResolucionLecturas([a],[b],[{nombre:'producto a',campos:['precio']}],[{indice:0,eleccion:'anterior'}]);assert.equal(r.productos[0].precio,100);assert.equal(r.productos[0].descripcion,'Nueva');assert.equal(r.productos[0].imagen_url,'foto');
assert.equal(f.aplicarResolucionLecturas([a],[b],d,[]).pendientes.length,1);
assert.equal(f.aplicarResolucionLecturas([a],[b],d,[{indice:0,eleccion:'anterior'},{indice:0,eleccion:'nueva'}]).pendientes.length,1);
assert.equal(f.compararLecturasMenu([a],[])[0].campos[0],'identidad');
assert.equal(f.compararLecturasMenu([a],[a,a])[0].campos[0],'identidad');
assert.equal(f.catalogosCompartidosMenu([a,{...a,nombre:'Producto B'}]).length,0);
assert.equal(f.catalogosCompartidosMenu([a,{...a,nombre:'Producto B',opciones:[{...opt,descripcion:'Distinta'}]}]).length,1);
assert.equal(f.compararLecturasMenu([a],[{...a,opciones:[{...opt,max_selecciones:2}]}])[0].campos[0],'opciones');
console.log('PASS ronda',round);
}
