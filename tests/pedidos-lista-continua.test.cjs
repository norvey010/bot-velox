const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const s=fs.readFileSync(__dirname+'/../dashboard.html','utf8');
const get=(a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
const code=get('    let revisionCargaPedidos = 0;','    async function cargarPedidos()');
const uuid=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const data=Array.from({length:525},(_,i)=>({id:uuid(i+1),created_at:i<300?'2026-12-30T15:00:00+00:00':'2026-12-30T16:00:00+00:00',restaurante_id:'propio',cliente_nombre:i%2?'María':'Pedro',cliente_telefono:i%2?'111':'222'}));
const outside=[{id:uuid(9999),created_at:'2026-12-29T16:00:00+00:00',restaurante_id:'propio'},{id:uuid(9998),created_at:'2026-12-30T16:00:00+00:00',restaurante_id:'ajeno'}];
const rows=[...data,...outside],rango={desde:'2026-12-30T14:00:00+00:00',hasta:'2026-12-31T02:00:00+00:00'};
function preparar({fallar=false,cancelar=false,insertar=false}={}){
 let ctx,consultas=[];
 const supabaseClient={from(t){assert.equal(t,'pedidos');const filtros={},orden=[];let n,or;return{
  select(){return this},eq(k,v){filtros[k]=v;return this},gte(k,v){filtros.desde=v;return this},lt(k,v){filtros.hasta=v;return this},
  order(k,o){orden.push([k,o.ascending]);return this},limit(x){n=x;return this},or(x){or=x;return this},
  then(resolve){consultas.push({filtros,orden,n,or});if(fallar&&consultas.length===2){resolve({error:Error('offline')});return}
   let lista=rows.filter(p=>p.restaurante_id===filtros.restaurante_id&&Date.parse(p.created_at)>=Date.parse(filtros.desde)&&Date.parse(p.created_at)<Date.parse(filtros.hasta));
   if(or?.includes('cliente_nombre.ilike.%María%'))lista=lista.filter(p=>p.cliente_nombre==='María');
   const cursor=or?.match(/created_at\.lt\.([^,]+),and\(created_at\.eq\.([^,]+),id\.lt\.([^)]+)\)/);
   if(cursor){assert.equal(cursor[1],cursor[2]);lista=lista.filter(p=>p.created_at<cursor[1]||(p.created_at===cursor[2]&&p.id<cursor[3]));}
   lista.sort((a,b)=>b.created_at.localeCompare(a.created_at)||b.id.localeCompare(a.id));
   if(cancelar&&consultas.length===1)vm.runInContext('revisionCargaPedidos++',ctx);
   if(insertar&&consultas.length===1)rows.push({id:uuid(10000),created_at:'2026-12-30T17:00:00+00:00',restaurante_id:'propio'});
   resolve({data:lista.slice(0,n),error:null});
  }
 }}};
 ctx=vm.createContext({RESTAURANTE_ID:'propio',supabaseClient});vm.runInContext(code,ctx);return{ctx,consultas,cargar:busqueda=>ctx.consultarPedidosTurnoCompleto(rango,busqueda,0)};
}
test('525 pedidos del turno: lotes de 200 sin pérdida, repetición o mezcla de restaurantes y turnos',async()=>{
 const a=preparar(),r=await a.cargar('');assert.equal(r.data.length,525);assert.equal(new Set(r.data.map(x=>x.id)).size,525);assert.equal(a.consultas.length,3);
 assert(r.data.every(p=>p.restaurante_id==='propio'&&p.created_at.startsWith('2026-12-30')));assert.equal(r.data[0].id,uuid(525));assert.equal(r.data.at(-1).id,uuid(1));assert(a.consultas.every(q=>q.n===200&&q.orden.length===2));
});
test('búsqueda se mantiene en todos los lotes',async()=>{const a=preparar(),r=await a.cargar('María');assert.equal(r.data.length,262);assert(r.data.every(p=>p.cliente_nombre==='María'));assert(a.consultas[1].or.startsWith('and(or(cliente_nombre'));});
test('nuevos pedidos no desplazan el cursor de la consulta en curso',async()=>{const a=preparar({insertar:true}),r=await a.cargar('');assert.equal(r.data.length,525);assert.equal(new Set(r.data.map(x=>x.id)).size,525);rows.pop();});
test('consulta reemplazada se detiene y error de lote no se presenta como lista completa',async()=>{const a=preparar({cancelar:true});assert.equal((await a.cargar('')).data.length,0);assert.equal(a.consultas.length,1);await assert.rejects(preparar({fallar:true}).cargar(''),/offline/);});
test('interfaz sin paginador ni actualización manual y conexión en vivo conservada',()=>{
 assert.doesNotMatch(s,/page-info|btn-prev|btn-next|btn-actualizar-pedidos|paginaActual|porPagina|actualizarPedidosManual/);
 assert.match(s,/consultaPedidos|consultarPedidosTurnoCompleto/);
 assert.match(s,/vistaPedidos==='historial'\?consultarHistorialTurnos\(rango,busqueda\):consultarPedidosTurnoCompleto/);
 assert.match(s,/\.on\('postgres_changes', \{ \.\.\.filtro, event: 'INSERT' \}/);
 assert.match(s,/\.on\('postgres_changes', \{ \.\.\.filtro, event: 'UPDATE' \}/);
 assert.match(s,/estadoConexionPedidos === 'SUBSCRIBED' \? 60000 : 15000/);
});
