// Real vision extension of the existing Menu Laboratory. Never imports index.js
// as a server, never reads .env, and never uses production credentials.
// Check only: node tests/menu-lab/run-real.cjs --check
// Paid, explicit opt-in: VELOX_QA_OPENAI_API_KEY, VELOX_QA_MENU_MODEL,
// VELOX_QA_MAX_TOTAL_TOKENS must be set in an isolated QA environment.
// The token ceiling is a stop-after-response guard, not a hard billing limit.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '../..');
const diversityBlock = Number(process.env.VELOX_QA_DIVERSITY_BLOCK ?? -1);
assert(Number.isInteger(diversityBlock) && diversityBlock >= -1 && diversityBlock < 27,'Invalid diversity block');
const diversity = diversityBlock >= 0;
const corpus = require('./generate-diversity.cjs');
const fixtures = diversity ? corpus.selectBlock(corpus.build(),diversityBlock).map(d=>({id:d.id,paginas:d.pages})) : require('./vision-cases.json');
const source = fs.readFileSync(path.join(root, 'index.js'), 'utf8');
function section(start, end) {
  const a = source.indexOf(start);
  const b = source.indexOf(end, a + start.length);
  assert(a >= 0 && b > a, 'Import pipeline boundaries changed: ' + start);
  return source.slice(a, b);
}
const build = new Function('openai', 'registrarUsoIA', 'validarProductosMenu',
  'aplicarRevisionPreferencias', 'errorMenu', 'process', 'console',
  section('function claveFotoMenu(', 'const { aplicarRevisionPreferencias }') +
  section('async function procesarFuentesLecturaMenu(', 'function errorLecturaMenu(') +
  '\nreturn procesarFuentesLecturaMenu;');
const plannedCalls = 2 * 2 * fixtures.reduce((n, c) => n + Math.ceil(c.paginas.length / 2), 0);
const pageCount = fixtures.reduce((n, c) => n + c.paginas.length, 0);
const productCount = fixtures.reduce((n, c) => n + c.paginas.reduce((m, p) => m + p.productos.length, 0), 0);
function compare(c, actual) {
  const errors = [];
  const expected = c.paginas.flatMap(p => p.productos.map(x => ({...x, categoria:p.categoria})));
  const same = (a,b) => JSON.stringify(a) === JSON.stringify(b);
  const options = list => (list || []).filter(o => !String(o.grupo).startsWith('__'))
    .map(o => [o.grupo,o.nombre,o.max_selecciones]).sort((a,b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
  if (actual.length !== expected.length) errors.push('count: expected ' + expected.length + ', got ' + actual.length);
  for (const e of expected) {
    const matches = actual.filter(a => a.nombre === e.nombre);
    if (matches.length !== 1) { errors.push(e.nombre + ': missing or duplicate'); continue; }
    const a = matches[0];
    for (const k of ['precio','descripcion']) if (a[k] !== e[k]) errors.push(e.nombre + ': ' + k);
    if (Array.isArray(e.categorias_esperadas)) {
      const key = v => String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim();
      if (!e.categorias_esperadas.some(cat => key(cat) === key(a.categoria))) errors.push(e.nombre + ': categoria de combo');
      if (!a.opciones?.some(o => o.grupo === '__velox_combo_family__')) errors.push(e.nombre + ': marcador de combo ausente');
    } else if (a.categoria !== e.categoria) errors.push(e.nombre + ': categoria');
    if (!same(options(a.opciones), options(e.opciones))) errors.push(e.nombre + ': opciones/limites');
    if (a.revision_opciones) errors.push(e.nombre + ': revision_opciones');
  }
  return errors;
}
async function main() {
  const mode = process.argv[2];
  if (mode === '--check') {
    console.log(JSON.stringify({mode:'check-only',realCalls:0,roundsPlanned:2,diversityBlock,pageCount,productCount,plannedCalls}));
    return;
  }
  assert.equal(mode, '--real', 'Use --check or explicitly opt in with --real');
  const key = process.env.VELOX_QA_OPENAI_API_KEY;
  const model = process.env.VELOX_QA_MENU_MODEL;
  const budget = Number(process.env.VELOX_QA_MAX_TOTAL_TOKENS);
  assert(key && model && Number.isSafeInteger(budget) && budget > 0,
    'BLOCKED: dedicated QA key, model and positive token budget required');
  assert(!process.env.OPENAI_API_KEY || key !== process.env.OPENAI_API_KEY,
    'BLOCKED: QA key must not equal the production key');
  const SDK = require('openai');
  const OpenAI = SDK.OpenAI || SDK.default || SDK;
  const client = new OpenAI({apiKey:key,baseURL:'https://api.openai.com/v1',organization:null,project:null,maxRetries:0,timeout:90000});
  const { validarProductosMenu } = require('../../menu-import');
  const { aplicarRevisionPreferencias } = require('../../menu-preferencias');
  let calls=0, totalTokens=0;
  const usage=[];
  const openai = {chat:{completions:{create:async (request, opts) => {
    assert(calls < plannedCalls && totalTokens < budget, 'BLOCKED: QA call/token ceiling reached');
    assert.equal(request.model, model);
    calls++;
    const response = await client.chat.completions.create(request, {...opts,maxRetries:0});
    const u = response.usage;
    assert(Number.isSafeInteger(u?.total_tokens) && u.total_tokens > 0, 'Missing real token accounting');
    totalTokens += u.total_tokens;
    usage.push({call:calls,model:response.model,prompt:u.prompt_tokens,completion:u.completion_tokens,total:u.total_tokens,finish:response.choices?.[0]?.finish_reason});
    console.log(JSON.stringify({type:'real-api-usage',...usage.at(-1),cumulative:totalTokens}));
    assert(totalTokens <= budget, 'BLOCKED: QA token ceiling exceeded; no further calls');
    return response;
  }}}};
  const importMenu = build(openai,()=>{},validarProductosMenu,aplicarRevisionPreferencias,
    m=>new Error(m),{env:{OPENAI_MENU_MODEL:model}},{info:()=>{}});
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'velox-real-qa-'));
  const results=[];
  try {
    const generatorArgs=diversity ? [path.join(__dirname,'generate-diversity.cjs'),'--render',dir,String(diversityBlock)] : [path.join(__dirname,'generate-vision.cjs'),dir];
    const generated = spawnSync(process.execPath,generatorArgs,
      {cwd:root,stdio:'inherit',env:{PATH:process.env.PATH || '',SystemRoot:process.env.SystemRoot || ''}});
    assert.equal(generated.status,0,'Fixture generation failed');
    for (let round=1; round<=2; round++) {
      for (const c of fixtures) {
        const images = c.paginas.map((_,i)=>({type:'image_url',image_url:{
          url:'data:image/png;base64,'+fs.readFileSync(path.join(dir,c.id,'pagina-'+(i+1)+'.png')).toString('base64')
        }}));
        const before = calls;
        const result = await importMenu({fuentesMenu:images,versionMenu:'qa',restaurante_id:'synthetic-qa',
          idLectura:'real-qa-'+round+'-'+c.id,fotosActuales:new Map()});
        const errors = compare(c,result.productos);
        if (calls-before !== 2*Math.ceil(images.length/2)) errors.push('Unexpected number of real API calls');
        if (!result.success || !result.borrador) errors.push('No successful draft');
        const row={round,id:c.id,pages:images.length,products:result.productos.length,calls:calls-before,errors};
        results.push(row);
        console.log(JSON.stringify({type:'real-case',...row}));
      }
    }
    const passed=results.length===2*fixtures.length && results.every(r=>r.errors.length===0) && calls===plannedCalls;
    console.log(JSON.stringify({type:'real-summary',passed,diversityBlock,roundsCompleted:2,realCalls:calls,totalTokens,results,
      scope:'Synthetic images through actual transcription and preference audit; includes explicit combo category oracle; excludes photo generation, DB, WhatsApp and browser'}));
    if (!passed) process.exitCode=1;
  } finally {
    fs.rmSync(dir,{recursive:true,force:true});
  }
}
main().catch(e=>{
  // Do not print request headers, keys or provider response bodies.
  console.error(JSON.stringify({type:'blocked-or-failed',status:e.status||null,code:e.code||null,
    reason:e instanceof assert.AssertionError ? e.message : 'API or import failed; inspect sanitized status/code'}));
  process.exitCode=1;
});
