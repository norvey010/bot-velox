const errorMenu=mensaje=>new Error(mensaje);
function preferenciaComponenteValida(p,q) {
 const norm=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
 const nombre=norm(q.nombre), detalle=norm(q.detalle), fuente=norm(p.descripcion);
 const fragmento=' '+fuente+' ';
 if(!detalle || !fragmento.includes(' '+detalle+' ')) return false;
 return Boolean(nombre && detalle && nombre!==norm(p.nombre) && (' '+fuente+' ').includes(' '+nombre+' ') && (' '+detalle+' ').includes(' '+nombre+' '));
}
function aplicarRevisionPreferencias(productos, revision) {
    if (!Array.isArray(revision) || revision.length !== productos.length) throw errorMenu('Validación de preferencias incompleta. Tu carta actual se conserva.');
    const porIndice = new Map(revision.map(x=>[x.indice,x]));
    return productos.map((p,i)=>{
        const v=porIndice.get(i);
        if (!v || !Array.isArray(v.preferencias) || !Array.isArray(v.opciones_abiertas)) throw errorMenu('Validación de preferencias inválida.');
        const opciones=Array.isArray(p.opciones)?p.opciones:[];
        const vistas=new Set();
        const preferencias=v.preferencias.filter(q=>{
            if(!preferenciaComponenteValida(p,q)) return false;
            const clave=q.nombre.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
            if(vistas.has(clave)) return false;
            vistas.add(clave);
            return true;
        });
        const retirar=new Set(v.opciones_abiertas.filter(n=>Number.isInteger(n)&&n>=0&&n<opciones.length&&opciones.filter(o=>o.grupo===opciones[n].grupo).length===1&&preferencias.some(q=>q.nombre.trim().toLowerCase()===String(opciones[n].nombre).trim().toLowerCase())));
        return {...p, opciones:opciones.filter((o,n)=>!retirar.has(n)), preferencias_secundarias:preferencias};
    });
}


module.exports={preferenciaComponenteValida,aplicarRevisionPreferencias};
