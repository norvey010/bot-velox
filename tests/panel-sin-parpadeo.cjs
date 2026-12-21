const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');
const fs = require('node:fs');
const http = require('node:http');
const { execFileSync } = require('node:child_process');
const base = '1dbd55e134b65d40643c71c4c07460df2c49f639';
const paths = ['dashboard.html','velox-theme.css','app.menu-import.js','app.menu-categorias.js','velox-install.js'];
const old = Object.fromEntries(paths.map(p=>[p,execFileSync('git',['show',base+':'+p],{encoding:'utf8'})]));
const server = http.createServer((req,res)=>{
  const [version,file] = new URL(req.url,'http://localhost').pathname.slice(1).split('/');
  if(!paths.includes(file)){res.writeHead(404);return res.end();}
  res.setHeader('Content-Type',file.endsWith('.css')?'text/css':file.endsWith('.js')?'application/javascript':'text/html; charset=utf-8');
  res.end(version==='old'?old[file]:fs.readFileSync(file));
});
(async()=>{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const url='http://127.0.0.1:'+server.address().port;
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',args:['--no-sandbox']});
  try {
    for(const width of [390,1280]){
      for(const version of ['old','new']){
        const page=await browser.newPage({viewport:{width,height:850}});
        const errors=[];
        page.on('pageerror',e=>errors.push(e.message));
        let release, reached;const gate=new Promise(r=>release=r);const pending=new Promise(r=>reached=r);
        await page.route('**/*',async route=>{
          const u=route.request().url();
          if(u.startsWith(url)){
            if(u.includes('/app.menu-import.js')){reached();await gate;}
            const path=new URL(u);
            if(!path.pathname.startsWith('/'+version+'/'))path.pathname='/'+version+path.pathname;
            return route.continue({url:path.href});
          }
          if(u.includes('cdn.jsdelivr.net/npm/@supabase/'))return route.fulfill({contentType:'application/javascript',body:'window.supabase={createClient:()=>({auth:{getUser:()=>new Promise(()=>{}),getSession:()=>new Promise(()=>{})}})};'});
          if(u.startsWith('https://cdn.tailwindcss.com'))return route.continue();
          return route.abort();
        });
        await page.goto(url+'/'+version+'/dashboard.html',{waitUntil:'commit'});
        await Promise.race([pending,new Promise((_,reject)=>setTimeout(()=>reject(Error('No llegó el script retrasado')),30000))]);
        await page.locator('#productos-editor-mas').waitFor({state:'attached'});
        const snapshot=()=>page.evaluate(()=>{
          const ids=['tab-menu','tab-pedidos','tab-configuracion','cargar-carta-titulo','editar-menu-acceso-titulo'];
          return {icons:ids.map(id=>document.getElementById(id).querySelectorAll('svg.velox-icono').length),
            texts:ids.map(id=>document.getElementById(id).textContent.trim()),
            brand:document.querySelector('header h1').firstChild.nodeValue.trim(),
            search:document.getElementById('productos-editor-categorias').nextElementSibling.getAttribute('for'),
            add:document.getElementById('productos-editor-mas').nextElementSibling?.querySelector('button')?.getAttribute('onclick')||null};
        });
        const before=await snapshot();
        release();
        await page.waitForLoadState('domcontentloaded');
        const after=await snapshot();
        if(version==='old'){
          assert.deepEqual(before.icons,[0,0,0,0,0]);
          assert.deepEqual(after.icons,[1,1,1,1,1]);
          assert.notDeepEqual(before,after);
        }else{
          assert.deepEqual(before,after);
          assert.deepEqual(after.icons,[1,1,1,1,1]);
          assert.equal(after.brand,'Velox Bot');
          assert.equal(after.search,'buscar-producto');
          assert.equal(after.add,'nuevoProducto()');
          await page.evaluate(()=>{cargarConfiguracion=()=>{};cargarProductos=()=>{};recuperarLecturaMenu=()=>{};mostrarPantallaMenu=()=>{};cambiarSeccion('pedidos');cambiarSeccion('menu');abrirCategoriaAjustes('negocio');});
          assert.equal(await page.locator('#ajustes-opciones svg.velox-icono').count(),3);
          assert.equal(await page.locator('#tab-menu.velox-con-icono svg').count(),1);
          assert.equal(await page.locator('#tab-pedidos.velox-con-icono svg').count(),1);
          assert.deepEqual(errors,[]);
        }
        console.log(JSON.stringify({width,version,before,after,errors}));
        await page.close();
      }
    }
  }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
