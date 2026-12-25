const pagosElegidos=new Map();
const rechazosLocales=new Map();
const SUPABASE_URL = 'https://ozailviyimrjmebrilbp.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im96YWlsdml5aW1yam1lYnJpbGJwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODUxMTA5MTEsImV4cCI6MjEwMDY4NjkxMX0.rkWEtTGV4uFB_w62sC-vygZoLbfEgx_KKTSd9oS-5CM';
const auth = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const $ = id => document.getElementById(id);
let session = null, datosActuales = null, timer = null;
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function mensaje(texto, error = false) { $('mensaje').textContent = texto; $('mensaje').className = error ? 'error' : ''; }
async function api(url, opts = {}) {
  const response = await fetch(url, { ...opts, headers: { 'Content-Type':'application/json', Authorization:`Bearer ${session.access_token}`, ...(opts.headers || {}) } });
  const body = await response.json().catch(() => ({})); if (!response.ok) throw new Error(body.error || 'No se pudo completar la acción.'); return body;
}
function renderResumenes(resumenes) {
 let root=$('resumen-turno');
 if(!root){root=document.createElement('section');root.id='resumen-turno';$('ofertas').after(root);}
 const abiertos=new Set(Array.from(root.querySelectorAll('details[open]'),d=>d.dataset.id));
 const fechas=new Map(Array.from(root.querySelectorAll('input[data-fecha-liq]'),e=>[e.dataset.fechaLiq,e.value]));
 const dinero=n=>'$'+Number(n||0).toLocaleString('es-CO');
 const sumar=lista=>{const pagos={Efectivo:0,Transferencia:0,'Datáfono':0,Otros:0};for(const p of lista){const m=String(p.metodo_pago||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');const k=/efectivo/.test(m)?'Efectivo':/transferencia|nequi|daviplata/.test(m)?'Transferencia':/datafono|tarjeta/.test(m)?'Datáfono':'Otros';pagos[k]+=Number(p.total||0);}return pagos;};
 const icon=(path)=>'<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="#a83d24" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0">'+path+'</svg>';
 const icons=[icon('<rect x="2" y="5" width="20" height="14" rx="2"/><circle cx="12" cy="12" r="3"/>'),icon('<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>'),icon('<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/>')];
 const fecha=d=>new Date(d).toLocaleDateString('en-CA',{timeZone:'America/Bogota'});
 root.innerHTML=(resumenes||[]).map(r=>{
 const id=escapeHtml(r.domiciliario_id), pendientes=r.entregas||[], dia=r.entregas_turno, lista=dia||[], pagos=sumar(lista), efectivo=sumar(pendientes).Efectivo;
 const total=lista.reduce((s,p)=>s+Number(p.total||0),0);
 const detalle=p=>'<div class="row" style="padding:10px 0;border-bottom:1px solid #e8dfd4;gap:8px"><div style="min-width:0;flex:1;font-size:.85rem">'+escapeHtml(p.detalle||p.direccion||'Entrega')+'<div style="font-size:.78rem;color:#75695e">'+escapeHtml(p.metodo_pago||'')+'</div></div><strong style="white-space:nowrap;font-size:.85rem">'+dinero(p.total)+'</strong></div>';
 return '<article class="shop resumen-turno" style="background:#fff;border:1px solid #e1d3c2;border-radius:16px;padding:16px;margin-top:16px"><h3 style="margin:0 0 4px">Mi turno de hoy</h3><p style="margin:0 0 12px;font-size:.85rem">'+escapeHtml(r.restaurante||'Restaurante')+' · '+escapeHtml(r.turno?.inicio?new Date(r.turno.inicio).toLocaleDateString('es-CO',{timeZone:'America/Bogota',day:'numeric',month:'short'}):'')+'</p><div style="background:#f7f1e8;border-radius:12px;padding:14px"><div style="font-size:.85rem">Total recaudado</div><strong style="font-size:1.8rem">'+(dia?dinero(total):'—')+'</strong><div style="color:#28734c;font-size:.85rem">'+(dia?lista.length+' domicilios entregados':'Actualizando cuentas…')+'</div></div>'+Object.entries(pagos).filter(([k,v])=>k!=='Otros'||v).map(([k,v],i)=>'<div class="row" style="padding:9px 0"><span style="display:flex;align-items:center;gap:8px">'+(icons[i]||'')+k+'</span><strong>'+(dia?dinero(v):'—')+'</strong></div>').join('')+'<div style="border:1px solid #d6bda4;border-radius:12px;padding:12px;margin:8px 0 14px"><div style="font-size:.85rem;color:#795039">Efectivo por entregar</div><strong style="font-size:1.6rem;color:#913b25">'+dinero(efectivo)+'</strong><div style="font-size:.8rem">Pendiente de liquidación · '+pendientes.length+' entregas</div></div><details data-id="dia-'+id+'" '+(abiertos.has('dia-'+r.domiciliario_id)?'open':'')+'><summary style="color:#51473e;font-weight:500;font-size:.88rem;padding:10px 0;border-top:1px solid #e8dfd4;cursor:pointer">Ver entregas del día · '+lista.length+'</summary>'+(lista.map(detalle).join('')||'<p>Sin entregas en el turno</p>')+'</details><details data-id="hist-'+id+'" '+(abiertos.has('hist-'+r.domiciliario_id)?'open':'')+'><summary style="color:#51473e;font-weight:500;font-size:.88rem;padding:10px 0;border-top:1px solid #e8dfd4;cursor:pointer">Historial de liquidaciones</summary><label style="font-size:.85rem">Consultar por fecha<input type="date" data-fecha-liq="'+id+'" value="'+escapeHtml(fechas.get(r.domiciliario_id)||'')+'"></label><div data-historial>'+((r.historial||[]).map(l=>'<p data-dia="'+escapeHtml(fecha(l.fin))+'">'+escapeHtml(new Date(l.fin).toLocaleString('es-CO',{timeZone:'America/Bogota'}))+' · '+(l.entregas||[]).length+' entregas · Total '+dinero(l.total)+' · Efectivo '+dinero(l.efectivo)+'</p>').join('')||'<p>Sin liquidaciones</p>')+'</div></details></article>';
 }).join('');
 for(const input of root.querySelectorAll('input[data-fecha-liq]')){const filtrar=()=>{for(const p of input.closest('details').querySelectorAll('[data-dia]'))p.hidden=!!input.value&&p.dataset.dia!==input.value;};input.addEventListener('change',filtrar);filtrar();}
}
async function cargar() {
  if (!session) return;
  try {
    datosActuales = await api('/api/domiciliarios/yo');
    $('login').hidden = true; $('app').hidden = false;
    $('saludo').textContent = `Hola${datosActuales.vinculos?.[0]?.nombre ? `, ${datosActuales.vinculos[0].nombre}` : ''}`;
    const v = datosActuales.vinculos || [];
    $('vinculos').innerHTML = v.length ? v.map(x => {const ocupado=(datosActuales.ofertas||[]).some(o=>o.domiciliario_id===x.id&&o.estado==='aceptada');return `<article class="shop"><div class="row"><div><strong>${escapeHtml(x.restaurantes?.nombre_restaurante || 'Restaurante')}</strong><div class="badge">${ocupado?'En entrega':x.disponible_para_pedidos ? 'Disponible para pedidos' : 'En pausa'}</div></div><button data-presencia="${x.id}" data-next="${!x.disponible_para_pedidos}" role="switch" aria-label="Disponible para pedidos" aria-checked="${!!x.disponible_para_pedidos&&!ocupado}" ${ocupado?'disabled':''} class="presence-switch"><span></span></button></div></article>`;}).join('') : '<p>No tienes restaurantes vinculados todavía. Abre el enlace de invitación que te compartieron.</p>';
    const offers = datosActuales.ofertas || [];
    $('ofertas').innerHTML = offers.length ? offers.map(o => { const p=o.pedidos||{}, pending=o.estado==='pendiente'; return `<article class="offer"><div class="row"><h3>${pending ? 'Nueva oferta de domicilio' : 'Pedido asignado'}</h3>${pending?'':'<span style="color:#28734c;font-size:.8rem;white-space:nowrap">En entrega</span>'}</div>${pending?'':`<p style="margin:0 0 12px;font-size:.85rem">${escapeHtml((datosActuales.vinculos||[]).find(v=>v.id===o.domiciliario_id)?.restaurantes?.nombre_restaurante||'Restaurante')}</p>`}${pending ? `<div data-vence="${escapeHtml(o.vence_en)}" style="margin:10px 0"><div style="display:flex;justify-content:space-between"><span>Tiempo para responder</span><strong data-restante>--:--</strong></div><progress data-progreso max="300" value="0" style="width:100%;accent-color:#a53d24"></progress></div>` : ''}<p style="display:flex;align-items:center;gap:9px"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#a83d24" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0"><path d="M20 10c0 6-8 11-8 11S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg> ${p.direccion&&!pending?`<a style="color:#a83d24;text-decoration:underline" target="_blank" rel="noopener noreferrer" href="https://www.google.com/maps/dir/?api=1&amp;destination=${encodeURIComponent(p.direccion)}&amp;dir_action=navigate">${escapeHtml(p.direccion)}</a>`:escapeHtml(p.direccion || 'Sin dirección')}</p><p style="display:flex;align-items:center;gap:9px"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#a83d24" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0"><path d="m3 7 9-4 9 4v10l-9 4-9-4Z M3 7l9 5 9-5 M12 12v9"/></svg> ${escapeHtml(p.detalle || p.items || 'Sin detalle')}</p><p><strong>Total:</strong> $${Number(p.total||0).toLocaleString('es-CO')} · ${escapeHtml(p.metodo_pago || '')}</p>${p.cliente_telefono && p.cliente_telefono!=='Sin teléfono' ? `<p style="display:flex;align-items:center;gap:9px"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#a83d24" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0"><path d="M22 16.9v3a2 2 0 0 1-2.2 2A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7l.7 3a2 2 0 0 1-.6 2l-1.3 1.3a16 16 0 0 0 6.1 6.1l1.3-1.3a2 2 0 0 1 2-.6l3 .7a2 2 0 0 1 1.7 2Z"/></svg><a style="color:#a83d24" href="tel:${escapeHtml(p.cliente_telefono)}">Contactar cliente</a></p>`:''}${p.notas ? `<p><strong>Notas:</strong> ${escapeHtml(p.notas)}</p>`:''}${pending ? `<div class="actions"><button data-responder="${o.id}" data-aceptar="true">Aceptar</button><button class="secondary" data-responder="${o.id}" data-aceptar="false">Rechazar</button></div>` : `<div style="border-top:1px solid #ddc9b4;padding-top:12px"><strong>Método de pago recibido</strong>${['Efectivo','Transferencia','Datáfono'].map(m=>'<label style="display:flex;align-items:center;gap:9px;margin:8px 0"><input style="width:20px;height:20px;accent-color:#a83d24" type="radio" name="pago-'+escapeHtml(o.id)+'" data-pago-pedido="'+escapeHtml(o.pedido_id)+'" value="'+m+'" '+((pagosElegidos.get(o.pedido_id)||p.metodo_pago||'') .toLowerCase()===m.toLowerCase()?'checked':'')+'>'+m+'</label>').join('')}</div><button class="full" data-entregado="${o.domiciliario_id}" data-pedido="${o.pedido_id}">Confirmar entrega y pago</button><button class="secondary full" data-inconveniente="${o.domiciliario_id}" data-pedido="${o.pedido_id}">Reportar inconveniente</button>${p.inconveniente_domicilio?'<p role="status">Inconveniente registrado: '+escapeHtml(p.inconveniente_domicilio)+'</p>':''}`}</article>`; }).join('') : '<p>No tienes ofertas ni pedidos asignados ahora.</p>';
    mostrarRechazosPendientes(); try { renderResumenes(datosActuales.resumenes); } catch(e) { console.error(e); }
    const supported='serviceWorker' in navigator && 'PushManager' in window && typeof Notification!=='undefined';
    let active=false;
    if(datosActuales.push_configurada&&supported&&Notification.permission==='granted'){
      try{await sincronizarPush(false);active=true;}catch(e){console.warn('Push:',e.message);}
    }
    $('activar-push').hidden=!datosActuales.push_configurada||!supported||Notification.permission==='denied';
    $('activar-push').textContent=active?'Enviar notificación de prueba':'Activar notificaciones';
    $('activar-push').setAttribute('aria-label',$('activar-push').textContent);
    $('push-help').textContent=active?'Notificaciones registradas. Si no llegan, permite las notificaciones de Chrome en Ajustes del teléfono.':!datosActuales.push_configurada?'Notificaciones aún no configuradas.':!supported?'Este navegador no admite notificaciones.':Notification.permission==='denied'?'Permite las notificaciones en los ajustes del navegador y del teléfono.':'Recibe avisos de nuevos pedidos.';
    $('push-help').style.color=active?'#216347':'';

  } catch (e) { mensaje(e.message, true); }
}
$('form-login').addEventListener('submit', async e => { e.preventDefault(); $('login-msg').textContent=''; const { data, error } = await auth.auth.signInWithPassword({ email:$('email').value.trim(), password:$('password').value }); if (error) { $('login-msg').textContent=error.message; return; } session=data.session; await cargar(); timer=setInterval(cargar,12000); });
$('salir').addEventListener('click', async () => { clearInterval(timer); await auth.auth.signOut(); session=null; $('app').hidden=true; $('login').hidden=false; });
$('actualizar').addEventListener('click', cargar);
$('vinculos').addEventListener('click', async e => { const b=e.target.closest('[data-presencia]'); if(!b)return; b.disabled=true; try { await api(`/api/domiciliarios/yo/${b.dataset.presencia}/disponibilidad`,{method:'PATCH',body:JSON.stringify({disponible:b.dataset.next==='true'})}); mensaje(b.dataset.next==='true'?'Ya estás disponible para recibir ofertas.':'Quedaste en pausa.'); await cargar(); } catch(err){mensaje(err.message,true);} finally{b.disabled=false;} });
$('ofertas').addEventListener('click', async e => { const b=e.target.closest('[data-responder],[data-entregado]'); if(!b)return; if(b.dataset.responder && b.dataset.aceptar==='false'){prepararRechazo(b.dataset.responder);return;} if(b.dataset.entregado && !b.closest('article').querySelector('input[type=radio]:checked')){mensaje('Selecciona el método de pago recibido.',true);return;} if(b.dataset.entregado && !confirm('¿Confirmas que entregaste el pedido y recibiste el pago completo o verificaste su pago anticipado?'))return; b.disabled=true; try { if(b.dataset.responder) await api(`/api/domiciliarios/yo/ofertas/${b.dataset.responder}/responder`,{method:'POST',body:JSON.stringify({aceptar:b.dataset.aceptar==='true'})}); else await api(`/api/domiciliarios/yo/${b.dataset.entregado}/pedidos/${b.dataset.pedido}/entregado`,{method:'POST',body:JSON.stringify({pago_confirmado:true,metodo_pago:b.closest('article').querySelector('input[type=radio]:checked').value})}); mensaje('Listo, actualizamos el pedido.'); await cargar(); } catch(err){mensaje(err.message,true);await cargar();} });
let pushSync=null,pushUltima='',pushHora=0;
async function sincronizarPush(prueba){
 if(pushSync){await pushSync;if(!prueba)return;}
 const tarea=async()=>{
 const config=await fetch('/api/domiciliarios/configuracion-push').then(r=>r.json());
 if(!config.publicKey)throw Error('Notificaciones no configuradas.');
 const registroPush=await navigator.serviceWorker.register('/domiciliario-sw.js');
 await registroPush.update().catch(()=>{});
 const registration=await navigator.serviceWorker.ready;
 const base=config.publicKey.replace(/-/g,'+').replace(/_/g,'/');
 const key=Uint8Array.from(atob(base.padEnd(Math.ceil(base.length/4)*4,'=')),c=>c.charCodeAt(0));
 let sub=await registration.pushManager.getSubscription();
 if(sub?.options?.applicationServerKey&&Array.from(new Uint8Array(sub.options.applicationServerKey)).join(',')!==Array.from(key).join(',')){await sub.unsubscribe();sub=null;}
 if(!sub)sub=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
 const enviar=()=>api('/api/domiciliarios/yo/push',{method:'POST',body:JSON.stringify({...sub.toJSON(),prueba})});
 const firma=session.user.id+'|'+sub.endpoint+'|'+(datosActuales?.vinculos||[]).map(v=>v.id).sort().join(',');
 if(!prueba&&firma===pushUltima&&Date.now()-pushHora<300000)return;
 let r=await enviar();
 if(r.prueba==='vencida'){await sub.unsubscribe();sub=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});r=await enviar();}
 if(prueba&&r.prueba!=='enviada')throw Error('No se pudo enviar la prueba. Intenta nuevamente.');
 pushUltima=session.user.id+'|'+sub.endpoint+'|'+(datosActuales?.vinculos||[]).map(v=>v.id).sort().join(',');pushHora=Date.now();
 };
 pushSync=tarea();try{await pushSync;}finally{pushSync=null;}
}
$('activar-push').addEventListener('click',async e=>{const b=e.currentTarget;b.disabled=true;try{if(await Notification.requestPermission()!=='granted')throw Error('Permite las notificaciones en los ajustes.');await sincronizarPush(true);await cargar();$('push-help').textContent='Prueba enviada. Revisa las notificaciones de tu teléfono.';mensaje('Prueba enviada. Comprueba si aparece en tu teléfono.');}catch(err){mensaje(err.message,true);}finally{b.disabled=false;}});
auth.auth.getSession().then(async ({data})=>{ if(data.session){session=data.session;await cargar();timer=setInterval(cargar,12000);} });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/domiciliario-sw.js').catch(()=>{});

function actualizarContadoresOferta(){document.querySelectorAll('[data-vence]').forEach(el=>{const segundos=Math.max(0,Math.ceil((Date.parse(el.dataset.vence)-Date.now())/1000))||0;el.querySelector('[data-restante]').textContent=Math.floor(segundos/60)+':'+String(segundos%60).padStart(2,'0');el.querySelector('[data-progreso]').value=segundos;el.querySelector('[data-restante]').style.color=segundos<=20?'#c43c32':'';const b=el.closest('article')?.querySelector('[data-aceptar="true"]');if(b&&segundos===0)b.disabled=true;});}setInterval(actualizarContadoresOferta,250);




async function prepararRechazo(id){
 if(rechazosLocales.has(id))return;
 rechazosLocales.set(id,{esperando:true});mostrarRechazosPendientes();
 try{
 const r=await api('/api/domiciliarios/yo/ofertas/'+encodeURIComponent(id)+'/responder',{method:'POST',body:JSON.stringify({aceptar:false})});
 if(!r.rechazo_hasta)throw new Error('El servidor no devolvió el plazo de recuperación.');
 rechazosLocales.set(id,{hasta:r.rechazo_hasta});
 mostrarRechazosPendientes();
 }catch(e){rechazosLocales.delete(id);mensaje(e.message,true);await cargar();}
}
function mostrarRechazosPendientes(){
 for(const o of datosActuales?.ofertas||[]){
 if(o.estado!=='pendiente'){rechazosLocales.delete(o.id);continue;}
 const local=rechazosLocales.get(o.id);
 const hasta=local?.hasta||o.rechazo_hasta;
 if(!local&&!hasta)continue;
 const b=Array.from(document.querySelectorAll('[data-responder],[data-recuperar]')).find(b=>(b.dataset.responder||b.dataset.recuperar)===o.id);
 if(!b)continue;const acciones=b.closest('.actions');if(!acciones)continue;
 acciones.innerHTML='<div style="width:100%;padding-top:12px;border-top:1px solid #d8ad97"><div style="display:flex;align-items:center;justify-content:space-between;gap:8px"><strong>¿Rechazaste por error?</strong><strong role="status" style="color:#a83d24;white-space:nowrap" data-rechazo-tiempo></strong></div><progress data-rechazo-progreso max="15" value="0" style="width:100%;height:6px;accent-color:#a83d24;margin-top:8px"></progress><button class="full" style="margin-top:8px" data-recuperar="'+escapeHtml(o.id)+'" data-limite="'+escapeHtml(hasta||'')+'" '+(!hasta?'disabled':'')+'>Recuperar pedido</button></div>';
 }actualizarRechazosPendientes();
}
function actualizarRechazosPendientes(){document.querySelectorAll('[data-recuperar]').forEach(b=>{const t=b.parentElement.querySelector('[data-rechazo-tiempo]');if(!b.dataset.limite){t.textContent='Confirmando…';return;}const n=Math.max(0,Math.ceil((Date.parse(b.dataset.limite)-Date.now())/1000));t.textContent=n+' s';b.parentElement.querySelector('[data-rechazo-progreso]').value=n;if(!n)b.disabled=true;});}
$('ofertas').addEventListener('click',async e=>{const b=e.target.closest('[data-recuperar]');if(!b||b.disabled)return;b.disabled=true;try{await api('/api/domiciliarios/yo/ofertas/'+encodeURIComponent(b.dataset.recuperar)+'/responder',{method:'POST',body:JSON.stringify({aceptar:true})});rechazosLocales.delete(b.dataset.recuperar);mensaje('Pedido recuperado y aceptado.');}catch(err){mensaje(err.message,true);}finally{await cargar();}});
setInterval(actualizarRechazosPendientes,200);

$('ofertas').addEventListener('change',e=>{if(e.target.dataset.pagoPedido)pagosElegidos.set(e.target.dataset.pagoPedido,e.target.value);});
$('ofertas').addEventListener('click',async e=>{const b=e.target.closest('[data-inconveniente]');if(!b)return;if(document.getElementById('incidencia-dialog'))return;const dialog=document.createElement('dialog');dialog.id='incidencia-dialog';dialog.style.cssText='width:min(90vw,420px);border:1px solid #ddc9b4;border-radius:16px;padding:20px;background:#fffaf2;color:#32231d';dialog.innerHTML='<form method="dialog"><h3>Reportar inconveniente</h3><label>Motivo<select name="tipo" style="width:100%;margin:10px 0"><option value="cliente">El cliente no responde</option><option value="direccion">Dirección incorrecta</option><option value="pago">Problema con el pago</option><option value="vehiculo">Problema con el vehículo</option><option value="cancelacion">El cliente solicita cancelar</option><option value="otro">Otro inconveniente</option></select></label><textarea name="detalle" maxlength="500" placeholder="Detalles (opcional)" style="width:100%;box-sizing:border-box"></textarea><div data-condiciones hidden><label style="display:block;margin:10px 0"><input type="checkbox" name="devuelto"> Producto devuelto al restaurante o nunca retirado</label><label style="display:block;margin:10px 0"><input type="checkbox" name="sin_pago"> Confirmo que el cliente no ha pagado</label></div><p data-ayuda>El pedido sigue activo.</p><button type="submit" class="full">Registrar inconveniente</button><button type="button" class="secondary full" data-cerrar>Volver</button></form>';document.body.append(dialog);const f=dialog.querySelector('form');f.tipo.onchange=()=>{const aplica=['cancelacion','vehiculo'].includes(f.tipo.value);dialog.querySelector('[data-condiciones]').hidden=!aplica;dialog.querySelector('[data-ayuda]').textContent=aplica?'Solo se resolverá automáticamente si no hay pago y el producto está en el restaurante.':'El pedido sigue activo.';};dialog.querySelector('[data-cerrar]').onclick=()=>dialog.close();dialog.addEventListener('close',()=>dialog.remove());f.onsubmit=async ev=>{ev.preventDefault();const submit=f.querySelector('[type=submit]');submit.disabled=true;try{const aplica=['cancelacion','vehiculo'].includes(f.tipo.value);const r=await api('/api/domiciliarios/yo/'+encodeURIComponent(b.dataset.inconveniente)+'/pedidos/'+encodeURIComponent(b.dataset.pedido)+'/inconveniente',{method:'POST',body:JSON.stringify({tipo:f.tipo.value,detalle:f.detalle.value,devuelto:aplica&&f.devuelto.checked,sin_pago:aplica&&f.sin_pago.checked})});dialog.close();mensaje(({cancelado:'Pedido cancelado.',reasignar:'Pedido liberado para reasignación.',requiere_revision:'Incidencia registrada; requiere revisión del restaurante.',registrado:'Incidencia registrada. El pedido sigue activo.'})[r.accion]||'Incidencia registrada.');await cargar();}catch(err){mensaje(err.message,true);submit.disabled=false;}};dialog.showModal();});
