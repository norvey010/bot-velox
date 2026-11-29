(() => {
 let pending, installed = false, button;
 const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
 const refresh = () => { if(button) button.hidden = installed || standalone() || !pending; };
 window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); pending = e; refresh(); });
 window.addEventListener('appinstalled', () => { installed = true; pending = null; refresh(); });
 function init() {
 button = document.getElementById('velox-install-button');
 if (!button) return;
 refresh();
 matchMedia('(display-mode: standalone)').addEventListener('change', refresh);
 button.addEventListener('click', async () => {
 if (!pending) return;
 const p = pending; pending = null; refresh();
 try { await p.prompt(); } catch (err) { console.warn('Velox install prompt unavailable', err); }
 });
 }
 if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();