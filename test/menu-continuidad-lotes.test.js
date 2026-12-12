const test = require('node:test');
const assert = require('node:assert/strict');
const source = require('node:fs').readFileSync(require('node:path').join(__dirname,'..','index.js'),'utf8');
const start = source.indexOf('async function procesarFuentesLecturaMenu(');
assert.ok(start >= 0);
const tail = source.slice(start);
const end = tail.slice(1).search(/\n(?:app\.|(?:async )?function |const |let )/);
const fn = end < 0 ? tail : tail.slice(0,end+1);
async function run(pages, responses) {
  const calls = [];
  const openai = {chat:{completions:{create: async (input) => {
    const i = calls.push(input) - 1;
    const json = responses[i](input);
    return {choices:[{finish_reason:'stop',message:{content:JSON.stringify(json)}}]};
  }}}};
  const importMenu = new Function('openai', 'process', 'console', 'registrarUsoIA', 'validarProductosMenu',
    fn + '; return procesarFuentesLecturaMenu;')(
    openai, {env:{}}, {info:()=>{}}, async()=>{}, productos=>productos
  );
  const result = await importMenu({fuentesMenu:pages.map(text=>({type:'text',text})),restaurante_id:'test'});
  assert.equal(calls.length,responses.length);
  assert.deepEqual(calls.flatMap(c=>c.messages[0].content.slice(1).map(p=>p.text)), pages);
  return result;
}
const prompt = req=>req.messages[0].content[0].text;
const schema = req=>req.response_format.json_schema.schema;
const plato = (nombre,categoria,precio=22000)=>({nombre,categoria,precio,opciones:[]});
const lote = (productos,seccion)=>({productos,variantes:[],...(seccion===undefined?{}:{seccion_al_cierre:seccion})});

test('da contexto entre lotes sin reenviar páginas ni duplicar productos', async()=>{
  const result = await run(['Portada','ALMUERZOS','Página 3: Mojarra $22.000'],[
    req=>{assert.ok(schema(req).required.includes('seccion_al_cierre')); return lote([plato('Ajiaco','ALMUERZOS',19000)],'ALMUERZOS');},
    req=>{assert.ok(prompt(req).includes('"ALMUERZOS"')); assert.ok(!schema(req).required.includes('seccion_al_cierre'));
      return lote([plato('Mojarra','ALMUERZOS')]);}
  ]);
  assert.deepEqual(result.productos.map(({nombre,categoria,precio})=>[nombre,categoria,precio]),
    [['Ajiaco','ALMUERZOS',19000],['Mojarra','ALMUERZOS',22000]]);
});
test('un encabezado nuevo prevalece y se limpia el contexto al acabar la sección', async()=>{
  const result = await run(['Portada','ALMUERZOS','BEBIDAS: Limonada','Fin del menú','Otro menú sin encabezado'],[
    ()=>lote([], 'ALMUERZOS'),
    req=>{assert.match(prompt(req),/Un encabezado propio.*prevalece/); return lote([plato('Limonada','BEBIDAS',7000)], '');},
    req=>{assert.doesNotMatch(prompt(req),/Posible encabezado al cierre/);return lote([plato('Empanada','',4000)]);}
  ]);
  assert.deepEqual(result.productos.map(p=>p.categoria),['BEBIDAS','General']);
});
test('un único lote no pide ni usa contexto adicional', async()=>{
  await run(['ALMUERZOS: Mojarra'],[
    req=>{assert.deepEqual(schema(req).required,['productos','variantes']);
      assert.doesNotMatch(prompt(req),/seccion_al_cierre|Posible encabezado al cierre/);
      return lote([plato('Mojarra','ALMUERZOS')]);}
  ]);
});
test('no transmite un encabezado con saltos de línea ni fuera del límite de categoría', async()=>{
  for (const invalid of ['Almuerzos\nOtra sección', 'a'.repeat(121)]) {
    await run(['Inicio','Sección ilegible','Plato'],[
      ()=>lote([],invalid),
      req=>{assert.doesNotMatch(prompt(req),/Posible encabezado al cierre/);return lote([plato('Mojarra','')]);}
    ]);
  }
});
