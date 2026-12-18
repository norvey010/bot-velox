const assert = require('node:assert/strict');
const {prepararCategorias,aplicarEquivalencias,auditarEquivalenciaCategorias}=require('../menu-categorias-equivalencia');
async function ejecutar(){
 let n=0;
 const p=(categoria,nombre,combo=false)=>({categoria,nombre,precio:12345,descripcion:'texto literal',imagen_url:'https://example.invalid/foto',catalogo_origen:'x',revision_opciones:true,opciones:[{grupo:'Elección',nombre:'A',descripcion:'literal',max_selecciones:3,subvariantes:[{nombre:'B'}]},...(combo?[{grupo:'__velox_combo_family__',nombre:categoria,descripcion:''}]:[]),{grupo:'__velox_preferencia_semantica__',nombre:'__evaluado__'}]});
 for(let ronda=0;ronda<2;ronda++){
  const ps=[p('Lasagna','A'),p('Lasaña','B',true),p('Arroz chino','C'),p('Arroz paisa','D'),p('Pollo asado','E'),p('Pollo broaster','F'),p('Doro wat','G'),p('Doro-wat','H'),p('Sin gluten','I'),p('Tradicional','J')];
  const copia=JSON.stringify(ps), cats=prepararCategorias(ps);
  const r=await auditarEquivalenciaCategorias(ps,async (prompt,contexto)=>{assert.equal(JSON.parse(contexto).length,10);return [{origen:1,destino:0},{origen:7,destino:6}];});
  assert.equal(r.fusiones,2);assert.equal(r.productos[1].categoria,'Lasagna');assert.equal(r.productos[1].opciones[1].nombre,'Lasagna');assert.equal(r.productos[7].categoria,'Doro wat');n++;
  assert.equal(JSON.stringify(ps),copia);n++;
  for(const [i,q] of r.productos.entries()){const esperado=structuredClone(ps[i]);if(i===1){esperado.categoria='Lasagna';esperado.opciones[1].nombre='Lasagna';}if(i===7)esperado.categoria='Doro wat';assert.deepEqual(q,esperado);}n++;
  for(const plan of [[{origen:0,destino:1},{origen:1,destino:0}],[{origen:0,destino:1},{origen:1,destino:2}],[{origen:0,destino:99}],[{origen:0,destino:1},{origen:0,destino:2}],[{origen:0,destino:0}],null]){assert.throws(()=>aplicarEquivalencias(ps,cats,plan));n++;}
  const sin=await auditarEquivalenciaCategorias(ps,async()=>[]);assert.deepEqual(sin.productos,ps);n++;
  const unico=await auditarEquivalenciaCategorias([ps[0]],async()=>{throw Error('No debe llamar');});assert.equal(unico.completa,true);n++;
  await assert.rejects(()=>auditarEquivalenciaCategorias(ps,async()=>{throw Error('API');}));assert.equal(JSON.stringify(ps),copia);n++;
 }
 console.log(n+' controles aprobados');
}
ejecutar().catch(e=>{console.error(e);process.exitCode=1;});
