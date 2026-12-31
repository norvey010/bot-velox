'use strict';
const assert = require('node:assert/strict');
const {test} = require('node:test');
const fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto');
const path=require('node:path');
const {validarLimitesPedido,leerLimitesPedido,CAMPOS_LIMITES_PEDIDO,MAX_LINEAS_PEDIDO}=require('../limites-pedidos');
const server=fs.readFileSync(path.join(__dirname,'../index.js'),'utf8');
const dashboard=fs.readFileSync(path.join(__dirname,'../dashboard.html'),'utf8');
const cortar=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
const pizza={id:'pizza',nombre:'Pizza',precio:85000,opciones:[],disponible:true};
const burger={id:'burger',nombre:'Hamburguesa',precio:10000,opciones:[],disponible:true};
const lim=(producto,pedido,valor=null)=>({max_unidades_producto:producto,max_unidades_pedido:pedido,max_valor_pedido:valor});
function endpoint(limites=lim(500,1000),productos=[pizza,burger]){
  let handler;const pedidos=[],restaurant={id:'r',telefono:'3001234567',nombre_restaurante:'Prueba',menu_activo:true,...limites},asignados=[];
  const db={from(table){
    let insertado,filters={};const execute=()=>{
      if(table==='restaurantes')return {data:restaurant,error:null};
      if(table==='productos')return {data:filters.ids?productos.filter(p=>filters.ids.includes(p.id)):productos,error:null};
      if(insertado){const p={...insertado,id:'p'+(pedidos.length+1)};pedidos.push(p);return{data:{id:p.id},error:null}}
      return {data:pedidos.find(p=>p.solicitud_id===filters.solicitud_id)||null,error:null}
    };
    return {select(){return this},eq(k,v){filters[k]=v;return this},in(k,ids){filters.ids=ids;return this},insert(x){insertado=x[0];return this},maybeSingle(){return Promise.resolve(execute())},then(a,b){return Promise.resolve(execute()).then(a,b)}};
  }};
  const context={app:{post(p,f){handler=f}},supabaseAdmin:db,crypto,limitarAccion:()=>true,evaluarDisponibilidadMenu:r=>({disponible:r.menu_activo}),validarNombrePedidoWeb:(p,n)=>n===p.nombre||n.startsWith(p.nombre+' ('),ofrecerPedidoADomiciliario:id=>asignados.push(id),validarLimitesPedido,CAMPOS_LIMITES_PEDIDO,MAX_LINEAS_PEDIDO,console};
  vm.runInNewContext(cortar(server,"app.post('/api/pedidos'",'// Verifica la sesión'),context);
  async function probar(items,solicitud_id=crypto.randomUUID()){
    const res={statusCode:200,status(n){this.statusCode=n;return this},json(data){this.data=data;return this}};
    await handler({body:{restaurante_id:'r',direccion:'Dirección simulada',metodo_pago:'Efectivo',solicitud_id,items,total:1}},res);return res;
  }
  return {probar,pedidos,restaurant,asignados};
}
const item=(producto,cantidad,nombre=producto.nombre)=>({id:producto.id,nombre,cantidad});
test('carta: 100 pizzas a 85.000 se validan y calculan en servidor; no se usa total del cliente',async()=>{
 const api=endpoint(),r=await api.probar([item(pizza,100)]);assert.equal(r.statusCode,201);assert.equal(r.data.total,8500000);assert.equal(api.pedidos.length,1);assert.equal(api.asignados.length,1);
});
test('carta: máximos exactos, duplicados del mismo producto por variante, total de unidades y valor',async()=>{
 let api=endpoint(lim(100,150));
 assert.equal((await api.probar([item(pizza,100)])).statusCode,201);
 const casos=[
  [item(pizza,101)],
  [item(pizza,60),item(pizza,41,'Pizza (otra opción)')],
  [item(pizza,100),item(burger,51)],
  [item(pizza,0)],[item(pizza,-1)],[item(pizza,1.1)],
 ];
 for(const items of casos)assert.equal((await api.probar(items)).statusCode,400,JSON.stringify(items));
 assert.equal(api.pedidos.length,1);
 api=endpoint(lim(500,1000,8000000));assert.equal((await api.probar([item(pizza,100)])).statusCode,400);assert.equal(api.pedidos.length,0);
 api=endpoint(lim(500,1000,8500000));assert.equal((await api.probar([item(pizza,100)])).statusCode,201);
});
test('carta: límites distintos por restaurante y reintento idempotente tras cambio de límites',async()=>{
 const a=endpoint(lim(500,1000)),b=endpoint(lim(30,60)),id=crypto.randomUUID();
 const r=await a.probar([item(pizza,100)],id);
 assert.equal(r.statusCode,201);assert.equal((await b.probar([item(pizza,100)])).statusCode,400);
 Object.assign(a.restaurant,lim(30,60));const retry=await a.probar([item(pizza,100)],id);
 assert.equal(retry.statusCode,200);assert.equal(retry.data.pedido_id,r.data.pedido_id);
 assert.equal(a.pedidos.length,1);
});
test('WhatsApp: mismas reglas, tres dígitos, cantidades repetidas y cambio de límites antes de confirmar',()=>{
 const ctx={validarLimitesPedido,MAX_LINEAS_PEDIDO};
 vm.runInNewContext(cortar(server,'function normalizarTextoPedido(','function clasificarConfirmacionPedido('),ctx);
 const validar=(str,config)=>ctx.validarYCalcularItemsPedido(str,[pizza,burger],config);
 const r=validar('100 x Pizza',lim(500,1000));assert.equal(r.total,8500000);assert.equal(r.cantidades[0].cantidad,100);
 assert.match(validar('100 x Pizza',lim(30,60)).error,/30 unidades/);
 assert.match(validar('60 x Pizza; 41 x Pizza',lim(100,200)).error,/100 unidades/);
 assert.match(validar('100 x Pizza; 51 x Hamburguesa',lim(100,150)).error,/150 unidades/);
 assert.match(validar('100 x Pizza',lim(500,1000,8000000)).error,/8.000.000/);
 assert.equal(validar('100 x Pizza',lim(500,1000,8500000)).total,8500000);
 assert.match(validarLimitesPedido(r.cantidades,r.total,lim(30,60)),/30 unidades/);
 assert.match(server,/validarLimitesPedido\(pedidoPendiente\.cantidades,pedidoPendiente\.total,restauranteData\)/);
 assert.match(server,/cantidades: itemsValidadosPendientes\.cantidades/);
});
test('protección de precisión de dinero y configuraciones',()=>{
 assert.equal(leerLimitesPedido({}).porProducto,500);
 assert.throws(()=>leerLimitesPedido(lim(100,90)));
 assert.throws(()=>leerLimitesPedido(lim(1,1,0)));
 assert.equal(validarLimitesPedido([{productoId:'pizza',cantidad:100}],8500000,lim(500,1000)),null);
 assert.match(validarLimitesPedido([{productoId:'pizza',cantidad:1}],10000000000,lim(500,1000)),/capacidad de registro/);
 assert.match(validarLimitesPedido([{productoId:'pizza',cantidad:1.5}],85000,lim(500,1000)),/entero positivo/);
});
test('Ajustes: carga valores, guarda únicamente los tres límites y valida antes de escribir',async()=>{
 const els=new Map(),writes=[],messages=[];const data=lim(500,1000);let errorEnCarga=false;
 const el=id=>{if(!els.has(id))els.set(id,{value:'',disabled:false,classList:{add(){},remove(){}},textContent:''});return els.get(id)};
 const client={from(t){assert.equal(t,'restaurantes');let changes; const q={select(){return q},eq(k,id){assert.equal(k,'id');assert.equal(id,'propio');return q},update(x){changes=x;writes.push(x);return q},single(){return Promise.resolve(errorEnCarga?{error:Error('offline')}:{data})},maybeSingle(){return Promise.resolve({data:{...changes}})}};return q}};
 const ctx={RESTAURANTE_ID:'propio',document:{getElementById:el},supabaseClient:client,mostrarAviso:(e,m,t)=>messages.push([m,t])};
 vm.runInNewContext(cortar(dashboard,'    const CAMPOS_AJUSTE_LIMITES =','    function abrirCategoriaAjustes('),ctx);
 await ctx.abrirLimitesPedidos();assert.equal(el('limite-unidades-producto').value,'500');assert.equal(el('limite-unidades-pedido').value,'1000');assert.equal(el('limite-valor-pedido').value,'');
 el('limite-unidades-producto').value='100';el('limite-unidades-pedido').value='90';await ctx.guardarLimitesPedidos({preventDefault(){}});assert.equal(writes.length,0);
 el('limite-unidades-pedido').value='200';el('limite-valor-pedido').value='8500000';await ctx.guardarLimitesPedidos({preventDefault(){}});assert.equal(JSON.stringify(writes[0]),JSON.stringify(lim(100,200,8500000)));assert.equal(messages.at(-1)[1],'exito');
 el('limite-valor-pedido').value='';await ctx.guardarLimitesPedidos({preventDefault(){}});assert.equal(writes[1].max_valor_pedido,null);
 errorEnCarga=true;await ctx.abrirLimitesPedidos();assert.equal(el('limites-pedido-campos').disabled,true);
 await ctx.guardarLimitesPedidos({preventDefault(){}});assert.equal(writes.length,2);
});
