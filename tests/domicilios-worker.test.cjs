const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const source=fs.readFileSync(require('node:path').join(__dirname,'../index.js'),'utf8');
function fixture({ids=['pedido'],offers=[{domiciliario_id:'a',restaurante_id:'r'},{domiciliario_id:'b',restaurante_id:'r'}],fail=false,pushFail=false}={}){
 const calls=[],sent=[],errors=[];
 const start=source.indexOf('let procesandoSegundasRondas=false;');
 const end=source.indexOf('setInterval(procesarSegundasRondas',start);
 assert(start>=0&&end>start);
 const ctx={console:{error:(...x)=>errors.push(x)},supabaseAdmin:{async rpc(n,args){calls.push([n,args]);if(n==='velox_segundas_rondas_pendientes')return fail?{error:new Error('db')}:{data:ids};return {data:offers};},from(){return {select(){return this},eq(){return this},async maybeSingle(){return {data:{nombre_restaurante:'QA'}}}}}},async notificarDomiciliario(o){sent.push(o);if(pushFail&&o.domiciliario_id==='a')throw Error('push');}};
 vm.createContext(ctx);vm.runInContext(source.slice(start,end),ctx);
 return {run:()=>ctx.procesarSegundasRondas(),calls,sent,errors};
}
test('sin pedidos elegibles no envía ofertas',async()=>{const f=fixture({ids:[]});await f.run();assert.equal(f.sent.length,0);assert.equal(f.calls.length,1)});
test('envía todas las ofertas creadas por la base',async()=>{const f=fixture();await f.run();assert.equal(f.sent.length,2);assert.equal(f.sent[1].restaurante,'QA');assert.equal(f.calls[1][1].p_pedido,'pedido')});
test('un fallo de push no impide notificar al otro repartidor',async()=>{const f=fixture({pushFail:true});await f.run();assert.equal(f.sent.length,2)});
test('ejecuciones superpuestas no duplican el trabajador',async()=>{const f=fixture();await Promise.all([f.run(),f.run()]);assert.equal(f.calls.length,2)});
test('error de base libera el trabajador para reintentar',async()=>{const f=fixture({fail:true});await f.run();await f.run();assert.equal(f.calls.length,2);assert.equal(f.sent.length,0);assert.equal(f.errors.length,2)});
test('si la base no crea ofertas no se envían notificaciones',async()=>{const f=fixture({offers:[]});await f.run();assert.equal(f.sent.length,0)});
