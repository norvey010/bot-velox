const fs=require('node:fs');const path=require('node:path');const sharp=require('sharp');const cases=require('./vision-cases.json');const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
(async()=>{const out=process.argv[2];if(!out)throw Error('Specify output directory');if(process.argv[3]==='--diverse')return generateDiverse(out);for(const c of cases){const dir=path.join(out,c.id);fs.mkdirSync(dir,{recursive:true});for(const [i,p] of c.paginas.entries()){let y=160;let body='';for(const item of p.productos){body+=`<text x="55" y="${y}" font-size="29" font-weight="bold">${esc(item.nombre)}</text><text x="745" y="${y}" text-anchor="end" font-size="29">$${item.precio.toLocaleString('es-CO')}</text>`;const lines=item.lineas_descripcion??(item.descripcion?[item.descripcion]:[]);for(const [j,line] of lines.entries())body+=`<text x="55" y="${y+42+j*27}" font-size="22">${esc(line)}</text>`;if(item.opciones.length&&!item.opciones_en_descripcion)body+=`<text x="55" y="${y+42+Math.max(1,lines.length)*27+8}" font-size="20">${esc(item.opciones[0].grupo)}: elige ${item.opciones[0].max_selecciones===1?'1':'de 1 a '+item.opciones[0].max_selecciones}: ${esc(item.opciones.map(o=>o.nombre).join(' / '))}</text>`;y+=210;}const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1000"><rect width="800" height="1000" fill="#fff8e8"/><g font-family="sans-serif" fill="#422c20"><text x="400" y="75" text-anchor="middle" font-size="40" font-weight="bold">${esc(p.categoria)}</text>${p.nota_descriptiva?`<text x="400" y="115" text-anchor="middle" font-size="20">${esc(p.nota_descriptiva)}</text>`:""}${body}</g></svg>`;await sharp(Buffer.from(svg)).png().toFile(path.join(dir,`pagina-${i+1}.png`));}}console.log('Generated 21 synthetic menu images');})().catch(e=>{console.error(e);process.exitCode=1});
async function generateDiverse(out) {
 const assert=require('node:assert/strict');
 const palettes=[['#fff8e8','#422c20'],['#ffffff','#111111'],['#17212b','#ffffff'],['#f2f7ee','#173d29'],['#fff0f0','#702030']];
 const fonts=['sans-serif','serif','monospace'];
 const families=[["Arepas","Arepa de choclo","Queso fresco, 2 porciones.","Arepa de huevo","Sin salsa."],["Tacos","Taco al pastor","Cerdo, piña y cilantro.","Taco de hongos","Hongos, cebolla y limón."],["Ramen","Shoyu ramen","Caldo de soja, fideos y huevo.","Miso ramen","Tofu, maíz y 150 g de fideos."],["Falafel","Falafel clásico","Garbanzos, perejil y comino.","Falafel al plato","6 unidades, sin tahini."],["Mariscos","Ceviche de camarón","Camarón, limón y cebolla.","Pulpo a la plancha","180 g de pulpo."],["Panadería","Pan de masa madre","Harina, agua y sal.","Croissant","Mantequilla, 80 g."],["Ensaladas","Ensalada de quinoa","Quinoa, pepino y tomate.","Ensalada verde","Sin nueces."],["Pastas","Ravioli de ricota","Ricota y espinaca.","Penne arrabbiata","Tomate y ají."],["Postres","Flan de coco","Leche de coco y caramelo.","Tarta de limón","Sin merengue."],["Bebidas","Limonada de hierbabuena","350 ml, sin azúcar.","Té frío","500 ml."]];
 const novel=Array.from({length:25},(_,i)=>{const f=families[i%families.length],v=Math.floor(i/families.length);return {id:'novel-'+(i+1),paginas:[{categoria:f[0],productos:[{nombre:f[1]+(v===1?' grande':v===2?' personal':''),precio:7500+i*700,descripcion:f[2],opciones:[]},{nombre:f[3],precio:11000+i*900,descripcion:f[4],opciones:[]},{nombre:'Especial '+f[0],precio:18000+i*500,descripcion:v===1?'':f[2]+' '+f[4],opciones:[]}]}]};});
 const diverseCases=[...cases,...novel];
 const manifest=[];
 for(let n=0;n<300;n++){
  const c=diverseCases[n%diverseCases.length], style=Math.floor(n/diverseCases.length);
  const id='diverse-'+String(n+1).padStart(3,'0');
  const dir=path.join(out,id);fs.mkdirSync(dir,{recursive:true});
  const palette=palettes[style%5],font=fonts[Math.floor(style/5)%3];
  const layout=style%4;
  const degradation=(style+Math.floor(style/5))%3;
  for(const [i,p] of c.paginas.entries()){
   const width=layout===3?1200:1000,height=1200;
   const blocks=p.productos.map((item,j)=>{
    const col=layout===3?j%2:0,row=layout===3?Math.floor(j/2):j;
    const x=layout===3?45+col*590:65,y=180+row*235;
    const price='$'+item.precio.toLocaleString('es-CO');
    const name=esc(item.nombre);
    const lines=item.lineas_descripcion??(item.descripcion?[item.descripcion]:[]);
    const wrap=(line,max)=>{const words=String(line).split(/\s+/);const result=[];let part='';for(const word of words){if(part&&(part+' '+word).length>max){result.push(part);part=word;}else part+=(part?' ':'')+word;}if(part)result.push(part);return result;};
    const textLines=lines.flatMap(line=>wrap(line,layout===3?38:70));
    const size=layout===3?22:28;
    let body='<text x="'+x+'" y="'+y+'" font-size="'+size+'" font-weight="bold">'+name+'</text>';
    const px=layout===3?x+520:width-65;
    const py=layout===1||layout===3?y+35:y;
    body+='<text x="'+px+'" y="'+py+'" text-anchor="end" font-size="24">'+esc(price)+'</text>';
    const descY=y+(layout===1||layout===3?65:42);
    textLines.forEach((line,k)=>{body+='<text x="'+x+'" y="'+(descY+k*25)+'" font-size="19">'+esc(line)+'</text>';});
    if(item.opciones.length&&!item.opciones_en_descripcion){
     const o=item.opciones[0],label=o.grupo+': elige '+(o.max_selecciones===1?'1':'de 1 a '+o.max_selecciones)+': '+item.opciones.map(v=>v.nombre).join(' / ');
     wrap(label,layout===3?38:70).forEach((line,k)=>{body+='<text x="'+x+'" y="'+(descY+Math.max(1,textLines.length)*25+8+k*24)+'" font-size="18">'+esc(line)+'</text>';});
    }
    if(layout===2)body+='<path d="M'+x+' '+(y+200)+' H'+(width-65)+'" stroke="'+palette[1]+'" opacity=".35"/>';
    return body;
   }).join('');
   const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'"><rect width="100%" height="100%" fill="'+palette[0]+'"/><g font-family="'+font+'" fill="'+palette[1]+'"><text x="'+(width/2)+'" y="75" text-anchor="middle" font-size="40" font-weight="bold">'+esc(p.categoria)+'</text>'+(p.nota_descriptiva?'<text x="'+(width/2)+'" y="115" text-anchor="middle" font-size="20">'+esc(p.nota_descriptiva)+'</text>':'')+blocks+'</g></svg>';
   let image=sharp(Buffer.from(svg));
   if(degradation===1)image=image.rotate(2,{background:palette[0]}).resize({width:850});
   if(degradation===2)image=image.resize({width:700}).blur(0.6);
   await image.png().toFile(path.join(dir,'pagina-'+(i+1)+'.png'));
  }
  manifest.push({id,source:c.id,style:{palette:style%5,font,layout,degradation},paginas:c.paginas});
 }
 assert.equal(new Set(manifest.map(x=>JSON.stringify([x.source,x.style]))).size,300);
 fs.writeFileSync(path.join(out,'manifest-diverse.json'),JSON.stringify(manifest,null,2));
 console.log(JSON.stringify({mode:'diverse',cards:manifest.length,pages:manifest.reduce((n,c)=>n+c.paginas.length,0),realCalls:0}));
}
