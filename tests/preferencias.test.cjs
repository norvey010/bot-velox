const assert=require('node:assert/strict');
const corpus=require('./preferencias-corpus.cjs');
const {aplicarRevisionPreferencias}=require('../menu-preferencias');
for(let ronda=0;ronda<2;ronda++){
 const productos=corpus.map(p=>({...p,precio:100,opciones:[]}));
 const revision=corpus.map((p,indice)=>({indice,preferencias:p.esperadas.map(nombre=>({nombre,detalle:nombre==='gaseosas'?'2 gaseosas 250ml':nombre})).concat({nombre:p.nombre,detalle:p.descripcion}),opciones_abiertas:[]}));
 const salida=aplicarRevisionPreferencias(productos,revision);
 salida.forEach((p,i)=>{assert.deepEqual(p.preferencias_secundarias.map(q=>q.nombre),corpus[i].esperadas);assert.equal(p.precio,100);assert.equal(p.descripcion,corpus[i].descripcion);});
}
console.log('36 casos de validación aprobados; respuestas simuladas, no inferencia real');
