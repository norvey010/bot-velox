(() => {
 let promptEvent;
 const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
 window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); promptEvent = e; });
 function init() {
 const button = document.getElementById('velox-install-button');
 if (!button) return;
 const refresh = () => { button.hidden = standalone(); };
 refresh();
 window.addEventListener('appinstalled', () => { promptEvent = null; button.hidden = true; });
 matchMedia('(display-mode: standalone)').addEventListener('change', refresh);
 button.addEventListener('click', async () => {
 if (promptEvent) { const p = promptEvent; promptEvent = null; await p.prompt(); return; }
 alert(/iPhone|iPad|iPod/.test(navigator.userAgent) ? 'En Safari, toca Compartir y luego Añadir a pantalla de inicio.' : 'Abre el menú del navegador y selecciona Instalar aplicación o Añadir a pantalla de inicio.');
 });
 }
 if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();