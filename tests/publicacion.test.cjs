const assert=require('node:assert/strict');
const fs=require('node:fs');
const s=fs.readFileSync(require('node:path').join(__dirname,'../index.js'),'utf8');
const i=s.indexOf("app.post('/api/publicar-menu'"),j=s.indexOf("\n});",i)+4;
assert(i>=0&&j>i);
const route=s.slice(i,j);
(async()=>{
for(let round=1;round<=2;round++)for(const mode of ['ok','conflict','count','rpc-error']){
let h,calls=[],deleted=0,status=200,body;
const admin={from:()=>({delete:()=>({eq(){return this},then(resolve){deleted++;resolve({error:null})}})})};
const req={body:{restaurante_id:'00000000-0000-4000-8000-000000000001',version:'a'.repeat(32),lectura_id:'00000000-0000-4000-8000-000000000002',productos:[{nombre:'Prueba',precio:100,categoria:'General',opciones:[]}]},usuarioImportacion:{id:'test'},supabaseUsuario:{rpc:async(n,p)=>{calls.push(p);return mode==='conflict'?{error:{message:'CARTA_CAMBIO'}}:mode==='rpc-error'?{error:{message:'failure'}}:{data:mode==='count'?0:1}}}};
new Function('app','autenticarImportacionMenu','validarProductosMenu','supabaseUrl','supabaseAdmin','TABLA_LECTURAS_MENU','errorMenu','console',route)({post:(p,m,f)=>h=f},()=>{},p=>p,'https://example.invalid',admin,'drafts',m=>Object.assign(new Error(m),{publicMessage:m,status:400}),{info(){},error(){}});
await h(req,{status(n){status=n;return this},json(b){body=b;return this}});
assert.equal(calls.length,1);assert.equal(calls[0].p_version,req.body.version);
if(mode==='ok'){assert.equal(status,200);assert.equal(body.success,true);assert.equal(deleted,1)}else{assert.notEqual(status,200);assert.equal(deleted,0);if(mode==='conflict')assert.equal(status,409)}
console.log('PASS',round,mode);
}
})().catch(e=>{console.error(e);process.exitCode=1});
