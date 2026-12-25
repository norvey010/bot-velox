self.addEventListener('push', event => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch {}
  event.waitUntil(self.registration.showNotification(data.title || 'Nuevo domicilio', {
    body: data.body || 'Tienes un pedido por aceptar.',
    tag: data.oferta_id || 'velox-domicilio',
    renotify: true,
    data: { url: data.url || '/domiciliario.html', oferta_id: data.oferta_id }
  }).then(async()=>{if(data.diagnostico){try{await fetch('/api/domiciliarios/push-recibido',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data.diagnostico)});}catch{}}}));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(windows => {
    for (const client of windows) {
      if ('focus' in client && new URL(client.url).pathname === '/domiciliario.html') { return client.focus(); }
    }
    return clients.openWindow('/domiciliario.html');
  }));
});
