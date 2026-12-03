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
  const abiertos=new Set([...root.querySelectorAll('details[open]')].map(d=>d.dataset.id));
  const dinero=n=>'
  if (!session) return;
  try {
    datosActuales = await api('/api/domiciliarios/yo');
    $('login').hidden = true; $('app').hidden = false;
    $('saludo').textContent = `Hola${datosActuales.vinculos?.[0]?.nombre ? `, ${datosActuales.vinculos[0].nombre}` : ''}`;
    const v = datosActuales.vinculos || [];
    $('vinculos').innerHTML = v.length ? v.map(x => `<article class="shop"><div class="row"><div><strong>${escapeHtml(x.restaurantes?.nombre_restaurante || 'Restaurante')}</strong><div class="badge">${x.disponible_para_pedidos ? 'Disponible para recibir ofertas' : 'En pausa'}</div></div><button data-presencia="${x.id}" data-next="${!x.disponible_para_pedidos}" class="${x.disponible_para_pedidos ? 'secondary' : ''}">${x.disponible_para_pedidos ? 'Pausar' : 'Estoy disponible'}</button></div></article>`).join('') : '<p>No tienes restaurantes vinculados todavía. Abre el enlace de invitación que te compartieron.</p>';
    const offers = datosActuales.ofertas || [];
    $('ofertas').innerHTML = offers.length ? offers.map(o => { const p=o.pedidos||{}, pending=o.estado==='pendiente'; return `<article class="offer"><h3>${pending ? 'Nueva oferta de domicilio' : 'Pedido asignado'}</h3><p><strong>Dirección:</strong> ${escapeHtml(p.direccion || 'Sin dirección')}</p><p><strong>Pedido:</strong> ${escapeHtml(p.detalle || p.items || 'Sin detalle')}</p><p><strong>Total:</strong> $${Number(p.total||0).toLocaleString('es-CO')} · ${escapeHtml(p.metodo_pago || '')}</p>${p.cliente_telefono && p.cliente_telefono!=='Sin teléfono' ? `<p><strong>Cliente:</strong> <a href="tel:${escapeHtml(p.cliente_telefono)}">${escapeHtml(p.cliente_telefono)}</a></p>`:''}${p.notas ? `<p><strong>Notas:</strong> ${escapeHtml(p.notas)}</p>`:''}${pending ? `<div class="actions"><button data-responder="${o.id}" data-aceptar="true">Aceptar</button><button class="secondary" data-responder="${o.id}" data-aceptar="false">Rechazar</button></div><p class="small">Tienes unos segundos para responder.</p>` : `<button class="full" data-entregado="${o.domiciliario_id}" data-pedido="${o.pedido_id}">Marcar como entregado</button>`}</article>`; }).join('') : '<p>No tienes ofertas ni pedidos asignados ahora.</p>';
    renderResumenes(datosActuales.resumenes);
    const supported = 'serviceWorker' in navigator && 'PushManager' in window && typeof Notification !== 'undefined';
    const registration = supported ? await navigator.serviceWorker.getRegistration('/domiciliario-sw.js').catch(() => null) : null;
    const subscription = registration ? await registration.pushManager.getSubscription().catch(() => null) : null;
    const active = !!(datosActuales.push_configurada && supported && Notification.permission === 'granted' && subscription);
    $('activar-push').hidden = !datosActuales.push_configurada || !supported || active || Notification.permission === 'denied';
    $('push-help').textContent = active ? 'Notificaciones activadas. Recibirás nuevas ofertas aunque no tengas esta pantalla abierta.' : !datosActuales.push_configurada ? 'Las notificaciones del dispositivo se están configurando.' : !supported ? 'Este navegador no admite notificaciones.' : Notification.permission === 'denied' ? 'Las notificaciones están bloqueadas. Habilítalas en los ajustes del dispositivo.' : 'Activa notificaciones para recibir nuevas ofertas aunque no tengas esta pantalla abierta.';
    $('push-help').style.color = '';
    if (active) {
      const status = document.createElement('strong');
      status.style.color = '#216347';
      status.textContent = 'Notificaciones activadas.';
      $('push-help').replaceChildren(status, document.createTextNode(' Recibirás nuevas ofertas aunque no tengas esta pantalla abierta.'));
    }
  } catch (e) { mensaje(e.message, true); }
}
$('form-login').addEventListener('submit', async e => { e.preventDefault(); $('login-msg').textContent=''; const { data, error } = await auth.auth.signInWithPassword({ email:$('email').value.trim(), password:$('password').value }); if (error) { $('login-msg').textContent=error.message; return; } session=data.session; await cargar(); timer=setInterval(cargar,12000); });
$('salir').addEventListener('click', async () => { clearInterval(timer); await auth.auth.signOut(); session=null; $('app').hidden=true; $('login').hidden=false; });
$('actualizar').addEventListener('click', cargar);
$('vinculos').addEventListener('click', async e => { const b=e.target.closest('[data-presencia]'); if(!b)return; b.disabled=true; try { await api(`/api/domiciliarios/yo/${b.dataset.presencia}/disponibilidad`,{method:'PATCH',body:JSON.stringify({disponible:b.dataset.next==='true'})}); mensaje(b.dataset.next==='true'?'Ya estás disponible para recibir ofertas.':'Quedaste en pausa.'); await cargar(); } catch(err){mensaje(err.message,true);} finally{b.disabled=false;} });
$('ofertas').addEventListener('click', async e => { const b=e.target.closest('[data-responder],[data-entregado]'); if(!b)return; b.disabled=true; try { if(b.dataset.responder) await api(`/api/domiciliarios/yo/ofertas/${b.dataset.responder}/responder`,{method:'POST',body:JSON.stringify({aceptar:b.dataset.aceptar==='true'})}); else await api(`/api/domiciliarios/yo/${b.dataset.entregado}/pedidos/${b.dataset.pedido}/entregado`,{method:'POST',body:'{}'}); mensaje('Listo, actualizamos el pedido.'); await cargar(); } catch(err){mensaje(err.message,true);await cargar();} });
$('activar-push').addEventListener('click', async e => { const b=e.currentTarget; b.disabled=true; try { if(!('serviceWorker' in navigator)||!('PushManager' in window)) throw new Error('Este navegador no admite notificaciones push.'); const config=await fetch('/api/domiciliarios/configuracion-push').then(r=>r.json()); if(!config.publicKey) throw new Error('Las notificaciones aún no están listas.'); const permission=await Notification.requestPermission(); if(permission!=='granted') throw new Error('Permite las notificaciones en el navegador para recibir ofertas.'); const registration=await navigator.serviceWorker.register('/domiciliario-sw.js'); const key=Uint8Array.from(atob(config.publicKey.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0)); const subscription=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key}); await api('/api/domiciliarios/yo/push',{method:'POST',body:JSON.stringify(subscription)}); mensaje('Notificaciones activadas.'); await cargar(); } catch(err){mensaje(err.message,true);} finally{b.disabled=false;} });
auth.auth.getSession().then(async ({data})=>{ if(data.session){session=data.session;await cargar();timer=setInterval(cargar,12000);} });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/domiciliario-sw.js').catch(()=>{});
+Number(n||0).toLocaleString('es-CO');
  const hora=v=>new Date(v).toLocaleTimeString('es-CO',{timeZone:'America/Bogota',hour:'2-digit',minute:'2-digit'});
  root.innerHTML=(resumenes||[]).map(r=>{
    const entregas=r.entregas||[], pagos={Efectivo:0,Transferencia:0,'Datáfono':0,Otros:0};
    for(const p of entregas){const m=String(p.metodo_pago||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');const k=/efectivo/.test(m)?'Efectivo':/transferencia|nequi|daviplata/.test(m)?'Transferencia':/datafono|tarjeta/.test(m)?'Datáfono':'Otros';pagos[k]+=Number(p.total||0);}
    const total=entregas.reduce((s,p)=>s+Number(p.total||0),0);
    return `<article class="shop" style="margin-top:16px"><h3>${r.turno.tipo==='turno'?'Mi último turno iniciado':'Mi turno de hoy'}</h3><p class="small">${escapeHtml(r.restaurante||'Restaurante')} ${r.turno.tipo==='turno'?'· '+hora(r.turno.inicio)+' – '+hora(r.turno.fin):''}</p><div style="display:grid;grid-template-columns:1fr 1fr;gap:12px"><div>Domicilios entregados<br><strong style="font-size:1.5rem">${entregas.length}</strong></div><div>Total entregado<br><strong style="font-size:1.5rem">${dinero(total)}</strong></div></div><hr>${Object.entries(pagos).filter(([k,v])=>k!=='Otros'||v).map(([k,v])=>`<div class="row"><span>${k}</span><strong>${dinero(v)}</strong></div>`).join('')}<div style="background:#f0e2d2;padding:12px;border-radius:10px;margin:12px 0">Efectivo por entregar al restaurante<br><strong style="font-size:1.5rem">${dinero(pagos.Efectivo)}</strong><div class="small">Sin descontar entregas parciales de efectivo.</div></div><details data-id="${escapeHtml(r.domiciliario_id)}" ${abiertos.has(r.domiciliario_id)?'open':''}><summary>Ver entregas del turno</summary>${entregas.length?entregas.map(p=>`<p><strong>${hora(p.hora)} · ${dinero(p.total)}</strong><br>${escapeHtml(p.direccion||'Sin dirección')}<br>${escapeHtml(p.detalle||'')}<br>${escapeHtml(p.metodo_pago||'Sin método')}</p>`).join(''):'<p>Sin entregas registradas.</p>'}</details></article>`;
  }).join('');
}
async function cargar() {
  if (!session) return;
  try {
    datosActuales = await api('/api/domiciliarios/yo');
    $('login').hidden = true; $('app').hidden = false;
    $('saludo').textContent = `Hola${datosActuales.vinculos?.[0]?.nombre ? `, ${datosActuales.vinculos[0].nombre}` : ''}`;
    const v = datosActuales.vinculos || [];
    $('vinculos').innerHTML = v.length ? v.map(x => `<article class="shop"><div class="row"><div><strong>${escapeHtml(x.restaurantes?.nombre_restaurante || 'Restaurante')}</strong><div class="badge">${x.disponible_para_pedidos ? 'Disponible para recibir ofertas' : 'En pausa'}</div></div><button data-presencia="${x.id}" data-next="${!x.disponible_para_pedidos}" class="${x.disponible_para_pedidos ? 'secondary' : ''}">${x.disponible_para_pedidos ? 'Pausar' : 'Estoy disponible'}</button></div></article>`).join('') : '<p>No tienes restaurantes vinculados todavía. Abre el enlace de invitación que te compartieron.</p>';
    const offers = datosActuales.ofertas || [];
    $('ofertas').innerHTML = offers.length ? offers.map(o => { const p=o.pedidos||{}, pending=o.estado==='pendiente'; return `<article class="offer"><h3>${pending ? 'Nueva oferta de domicilio' : 'Pedido asignado'}</h3><p><strong>Dirección:</strong> ${escapeHtml(p.direccion || 'Sin dirección')}</p><p><strong>Pedido:</strong> ${escapeHtml(p.detalle || p.items || 'Sin detalle')}</p><p><strong>Total:</strong> $${Number(p.total||0).toLocaleString('es-CO')} · ${escapeHtml(p.metodo_pago || '')}</p>${p.cliente_telefono && p.cliente_telefono!=='Sin teléfono' ? `<p><strong>Cliente:</strong> <a href="tel:${escapeHtml(p.cliente_telefono)}">${escapeHtml(p.cliente_telefono)}</a></p>`:''}${p.notas ? `<p><strong>Notas:</strong> ${escapeHtml(p.notas)}</p>`:''}${pending ? `<div class="actions"><button data-responder="${o.id}" data-aceptar="true">Aceptar</button><button class="secondary" data-responder="${o.id}" data-aceptar="false">Rechazar</button></div><p class="small">Tienes unos segundos para responder.</p>` : `<button class="full" data-entregado="${o.domiciliario_id}" data-pedido="${o.pedido_id}">Marcar como entregado</button>`}</article>`; }).join('') : '<p>No tienes ofertas ni pedidos asignados ahora.</p>';
    const supported = 'serviceWorker' in navigator && 'PushManager' in window && typeof Notification !== 'undefined';
    const registration = supported ? await navigator.serviceWorker.getRegistration('/domiciliario-sw.js').catch(() => null) : null;
    const subscription = registration ? await registration.pushManager.getSubscription().catch(() => null) : null;
    const active = !!(datosActuales.push_configurada && supported && Notification.permission === 'granted' && subscription);
    $('activar-push').hidden = !datosActuales.push_configurada || !supported || active || Notification.permission === 'denied';
    $('push-help').textContent = active ? 'Notificaciones activadas. Recibirás nuevas ofertas aunque no tengas esta pantalla abierta.' : !datosActuales.push_configurada ? 'Las notificaciones del dispositivo se están configurando.' : !supported ? 'Este navegador no admite notificaciones.' : Notification.permission === 'denied' ? 'Las notificaciones están bloqueadas. Habilítalas en los ajustes del dispositivo.' : 'Activa notificaciones para recibir nuevas ofertas aunque no tengas esta pantalla abierta.';
    $('push-help').style.color = '';
    if (active) {
      const status = document.createElement('strong');
      status.style.color = '#216347';
      status.textContent = 'Notificaciones activadas.';
      $('push-help').replaceChildren(status, document.createTextNode(' Recibirás nuevas ofertas aunque no tengas esta pantalla abierta.'));
    }
  } catch (e) { mensaje(e.message, true); }
}
$('form-login').addEventListener('submit', async e => { e.preventDefault(); $('login-msg').textContent=''; const { data, error } = await auth.auth.signInWithPassword({ email:$('email').value.trim(), password:$('password').value }); if (error) { $('login-msg').textContent=error.message; return; } session=data.session; await cargar(); timer=setInterval(cargar,12000); });
$('salir').addEventListener('click', async () => { clearInterval(timer); await auth.auth.signOut(); session=null; $('app').hidden=true; $('login').hidden=false; });
$('actualizar').addEventListener('click', cargar);
$('vinculos').addEventListener('click', async e => { const b=e.target.closest('[data-presencia]'); if(!b)return; b.disabled=true; try { await api(`/api/domiciliarios/yo/${b.dataset.presencia}/disponibilidad`,{method:'PATCH',body:JSON.stringify({disponible:b.dataset.next==='true'})}); mensaje(b.dataset.next==='true'?'Ya estás disponible para recibir ofertas.':'Quedaste en pausa.'); await cargar(); } catch(err){mensaje(err.message,true);} finally{b.disabled=false;} });
$('ofertas').addEventListener('click', async e => { const b=e.target.closest('[data-responder],[data-entregado]'); if(!b)return; b.disabled=true; try { if(b.dataset.responder) await api(`/api/domiciliarios/yo/ofertas/${b.dataset.responder}/responder`,{method:'POST',body:JSON.stringify({aceptar:b.dataset.aceptar==='true'})}); else await api(`/api/domiciliarios/yo/${b.dataset.entregado}/pedidos/${b.dataset.pedido}/entregado`,{method:'POST',body:'{}'}); mensaje('Listo, actualizamos el pedido.'); await cargar(); } catch(err){mensaje(err.message,true);await cargar();} });
$('activar-push').addEventListener('click', async e => { const b=e.currentTarget; b.disabled=true; try { if(!('serviceWorker' in navigator)||!('PushManager' in window)) throw new Error('Este navegador no admite notificaciones push.'); const config=await fetch('/api/domiciliarios/configuracion-push').then(r=>r.json()); if(!config.publicKey) throw new Error('Las notificaciones aún no están listas.'); const permission=await Notification.requestPermission(); if(permission!=='granted') throw new Error('Permite las notificaciones en el navegador para recibir ofertas.'); const registration=await navigator.serviceWorker.register('/domiciliario-sw.js'); const key=Uint8Array.from(atob(config.publicKey.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0)); const subscription=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key}); await api('/api/domiciliarios/yo/push',{method:'POST',body:JSON.stringify(subscription)}); mensaje('Notificaciones activadas.'); await cargar(); } catch(err){mensaje(err.message,true);} finally{b.disabled=false;} });
auth.auth.getSession().then(async ({data})=>{ if(data.session){session=data.session;await cargar();timer=setInterval(cargar,12000);} });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/domiciliario-sw.js').catch(()=>{});
