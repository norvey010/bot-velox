'use strict';
const fs=require('node:fs');
const path=require('node:path');
const cases=require('./vision-cases.json');
async function main(){
 if(process.env.VELOX_MENU_LAB_ENABLED!=='1'||process.argv.length!==4)throw Error('Explicit enable, case ID and image directory required');
 const c=cases.find(x=>x.id===process.argv[2]);
 if(!c||c.paginas.length!==1)throw Error('Initial paid pilot limited to one single-page case');
 const root=path.resolve(process.argv[3]);
 const file=path.join(root,c.id,'pagina-1.png');
 const stat=fs.statSync(file);
 if(!stat.isFile()||stat.size>8*1024*1024)throw Error('Invalid test image');
 const {procesarFuentesLecturaMenu}=require('../../index');
 const start=Date.now();
 const result=await procesarFuentesLecturaMenu({fuentesMenu:[{type:'image_url',image_url:{url:'data:image/png;base64,'+fs.readFileSync(file).toString('base64')}}],versionMenu:'lab',restaurante_id:null,idLectura:'lab-'+c.id,fotosActuales:new Map()});
 const expected=c.paginas.flatMap(p=>p.productos);
 const actual=result.productos;
 const fields=['nombre','precio','descripcion'];
 const comparisons=expected.map(p=>{const a=actual.find(x=>x.nombre===p.nombre);return {nombre:p.nombre,found:!!a,fields:Object.fromEntries(fields.map(k=>[k,!!a&&a[k]===p[k]]))}});
 console.log(JSON.stringify({case:c.id,elapsed_ms:Date.now()-start,expected:expected.length,actual:actual.length,comparisons,unexpected:actual.filter(a=>!expected.some(p=>p.nombre===a.nombre)).map(a=>a.nombre)},null,2));
}
main().then(()=>process.exit(0),e=>{console.error('Lab failed:',e.status||'',e.code||'',e.message);process.exit(1)});
