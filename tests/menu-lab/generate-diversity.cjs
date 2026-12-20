'use strict';
// Deterministic expansion of the existing Menu Laboratory. No network or API.
// 10 culinary sets x 3 content scenarios x 10 visual layouts = 300 documents.
// The manifest is an independent oracle; rendering never reads importer output.
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const cuisines=[
 ['Colombiana','Almuerzos','Bebidas',[['Ajiaco','Pollo, papa criolla, guascas, 250 ml de caldo.'],['Bandeja paisa','Fríjoles, arroz, chicharrón y huevo.'],['Mojarra','Pescado frito, patacón, sin cebolla.'],['Sancocho','Yuca, plátano, costilla y cilantro.'],['Limonada','Limón, agua, 300 ml.'],['Aguapanela','Panela y limón, 250 ml.']]],
 ['Italiana','Pizzas','Postres',[['Margherita','Tomate, mozzarella y albahaca.'],['Quattro formaggi','Mozzarella, gorgonzola, 120 g de queso.'],['Marinara','Tomate, ajo y orégano, sin queso.'],['Diavola','Salami picante y mozzarella.'],['Tiramisù','Café, cacao y mascarpone.'],['Panna cotta','Crema, vainilla y frutos rojos.']]],
 ['Mexicana','Tacos','Bebidas',[['Tacos al pastor','3 tortillas, cerdo, piña y cilantro.'],['Tacos de birria','Res, cebolla y consomé.'],['Tacos de hongos','Setas, aguacate, sin crema.'],['Tacos de pescado','Pescado, repollo y limón.'],['Horchata','Arroz y canela, 350 ml.'],['Agua de jamaica','Flor de jamaica, 300 ml.']]],
 ['Japonesa','Ramen','Entradas',[['Shoyu ramen','Caldo de pollo, fideos y huevo.'],['Miso ramen','Miso, maíz y 2 lonjas de cerdo.'],['Shio ramen','Caldo claro, algas, sin huevo.'],['Tantanmen','Sésamo, fideos y carne molida.'],['Gyoza','5 piezas de cerdo y repollo.'],['Edamame','Soja verde, sal marina.']]],
 ['India','Curries','Acompañamientos',[['Dal tadka','Lentejas, comino y ajo.'],['Palak paneer','Espinaca y 100 g de paneer.'],['Chana masala','Garbanzos, tomate, sin crema.'],['Butter chicken','Pollo, tomate y mantequilla.'],['Naan','Pan de trigo, 1 unidad.'],['Jeera rice','Arroz basmati y comino.']]],
 ['Árabe','Platos principales','Mezze',[['Shawarma de pollo','Pollo, pan pita y pepino.'],['Falafel','5 croquetas de garbanzo y perejil.'],['Kofta','Carne, cebolla, sin salsa.'],['Mujaddara','Lentejas, arroz y cebolla dorada.'],['Hummus','Garbanzo, tahini y limón.'],['Tabulé','Perejil, tomate y trigo bulgur.']]],
 ['Cafetería','Cafés','Panadería',[['Espresso','Café, 30 ml.'],['Capuchino','Café, leche, 180 ml.'],['Americano','Café y agua, sin azúcar.'],['Mocaccino','Café, cacao y leche.'],['Croissant','Mantequilla y harina de trigo.'],['Pan de bono','Queso y almidón de yuca.']]],
 ['Peruana','Platos de fondo','Entradas',[['Lomo saltado','Res, cebolla, tomate y arroz.'],['Ají de gallina','Pollo, ají amarillo y pan.'],['Arroz chaufa','Arroz, huevo, sin cebollín.'],['Ceviche','Pescado, limón y camote.'],['Causa limeña','Papa amarilla, aguacate y pollo.'],['Papa a la huancaína','Papa, queso y ají amarillo.']]],
 ['English','Burgers','Sides',[['Classic burger','Beef, lettuce and tomato.'],['Double burger','2 beef patties, 80 g of cheese.'],['Bean burger','Black beans, no mayonnaise.'],['Chicken burger','Chicken, cabbage and mustard.'],['Fries','Potatoes and sea salt.'],['Onion rings','Onion, wheat flour, 6 pieces.']]],
 ['Française','Crêpes','Desserts',[['Crêpe complète','Jambon, œuf et fromage.'],['Crêpe forestière','Champignons, crème et persil.'],['Crêpe végétale','Épinards, sans fromage.'],['Crêpe saumon','Saumon, citron et aneth.'],['Mousse au chocolat','Chocolat noir et œufs.'],['Tarte aux pommes','Pommes, beurre et farine.']]]
];
const layouts=[
 {id:'lista',w:900,h:1200,bg:'#fff8e8',fg:'#29211b',font:'sans-serif',cols:1,price:'right',fmt:0},
 {id:'dos-columnas',w:1200,h:900,bg:'#fff',fg:'#18252b',font:'serif',cols:2,price:'right',fmt:1},
 {id:'tarjetas',w:1200,h:1000,bg:'#e6f0e9',fg:'#183b28',font:'sans-serif',cols:2,price:'below',fmt:0,card:true},
 {id:'precios-izquierda',w:1000,h:1200,bg:'#f9f1e5',fg:'#38231c',font:'monospace',cols:1,price:'left',fmt:2},
 {id:'oscura',w:1000,h:1200,bg:'#171c22',fg:'#fff4d9',font:'serif',cols:1,price:'right',fmt:1},
 {id:'ticket',w:640,h:1400,bg:'#fff',fg:'#222',font:'monospace',cols:1,price:'below',fmt:2},
 {id:'horizontal',w:1400,h:850,bg:'#fce8d7',fg:'#45271d',font:'sans-serif',cols:2,price:'right',fmt:0},
 {id:'foto-inclinada',w:1000,h:1250,bg:'#e9e0cc',fg:'#32251a',font:'serif',cols:1,price:'right',fmt:1,angle:3,blur:0.6},
 {id:'texto-pequeno',w:1000,h:1250,bg:'#f1f1ef',fg:'#333',font:'sans-serif',cols:2,price:'right',fmt:2,small:true,blur:0.4},
 {id:'pdf',w:1000,h:1300,bg:'#fff',fg:'#14293a',font:'serif',cols:1,price:'right',fmt:0,pdf:true}
];
const scenarios=['completa','datos-ausentes','multipagina'];
function build(){
 const docs=[];
 for(const [ci,c] of cuisines.entries())for(const [si,scenario] of scenarios.entries())for(const [li,l] of layouts.entries()){
  const id='div-'+String(ci+1).padStart(2,'0')+'-'+scenario+'-'+l.id;
  const products=c[3].slice(0,si===2?6:4).map(([nombre,descripcion],i)=>({
   nombre,descripcion:si===1&&i===1?'':descripcion,
   precio:si===1&&i===2?0:8500+ci*1500+si*700+li*100+i*2500,
   categoria:i<4?c[1]:c[2],opciones:[]
  }));
  // Vary semantics as well as appearance: closed options and explicit combos.
  if(li===2||li===6){
   const p=products[0],group=ci===8?'Side':ci===9?'Accompagnement':'Acompañamiento';
   const names=c[3].slice(4).map(x=>x[0]);
   p.opciones=names.map(nombre=>({grupo:group,nombre,max_selecciones:1}));
  }
  if(li===3||li===4){
   const p=products[0];
   p.nombre='Combo '+p.nombre;
   p.descripcion=c[3][0][0]+', '+c[3][4][0]+'. '+p.descripcion;
   p.categorias_esperadas=[p.categoria];
  }
  const pages=si===2?[{categoria:c[1],productos:products.slice(0,4)},{categoria:c[2],productos:products.slice(4)}]:[{categoria:c[1],productos:products}];
  docs.push({id,cocina:c[0],scenario,layout:l.id,format:l.pdf?'pdf':'png',pages});
 }
 return docs;
}
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
function wrap(s,n){
 const lines=[];let line='';
 for(const word of s.split(' ')){if(line&&line.length+word.length+1>n){lines.push(line);line=word;}else line+=(line?' ':'')+word;}
 if(line)lines.push(line);return lines;
}
function svg(doc,page,pageIndex){
 const l=layouts.find(x=>x.id===doc.layout),w=l.w,h=l.h;
 const margin=44,gap=28,cw=(w-2*margin-(l.cols-1)*gap)/l.cols;
 const rh=Math.floor((h-205)/Math.ceil(page.productos.length/l.cols));
 const nameSize=l.small?22:l.w<700?25:30,descSize=l.small?17:l.w<700?20:23;
 const text=(x,y,s,size,extra='')=>'<text x="'+x+'" y="'+y+'" font-size="'+size+'" '+extra+'>'+esc(s)+'</text>';
 let body=text(w/2,64,'Carta '+doc.cocina,32,'text-anchor="middle" font-weight="bold"')+text(w/2,112,page.categoria,40,'text-anchor="middle" font-weight="bold"')+text(w-48,h-36,String(pageIndex+1),18,'text-anchor="end"');
 for(const [i,p] of page.productos.entries()){
  const x=margin+(i%l.cols)*(cw+gap),y=155+Math.floor(i/l.cols)*rh;
  const fmt=p.precio===0?'████':l.fmt===0?'$'+p.precio.toLocaleString('es-CO'):l.fmt===1?p.precio.toLocaleString('es-CO')+' COP':'$ '+String(p.precio);
  if(l.card)body+='<rect x="'+(x-10)+'" y="'+(y-12)+'" width="'+(cw+20)+'" height="'+(rh-18)+'" rx="15" fill="#fff" stroke="#a9c2af"/>';
  const nx=l.price==='left'?x+145:x,px=l.price==='left'?x:x+cw;
  body+=text(nx,y+34,p.nombre,nameSize,'font-weight="bold"');
  body+=text(l.price==='below'?x:px,l.price==='below'?y+66:y+34,fmt,nameSize-3,l.price==='right'?'text-anchor="end"':'');
  const dy=l.price==='below'?y+102:y+70;
  for(const [j,line] of wrap(p.descripcion,Math.floor(cw/(descSize*0.62))).entries())body+=text(x,dy+j*(descSize+5),line,descSize);
  if(p.opciones.length){
   const yy=dy+wrap(p.descripcion,Math.floor(cw/(descSize*0.62))).length*(descSize+5)+12;
   const label=p.opciones[0].grupo+': elige 1: '+p.opciones.map(o=>o.nombre).join(' / ');
   for(const [j,line] of wrap(label,Math.floor(cw/(descSize*0.62))).entries())body+=text(x,yy+j*(descSize+5),line,descSize);
  }
  if(!l.card)body+='<path d="M'+x+' '+(y+rh-12)+' H'+(x+cw)+'" stroke="'+l.fg+'" opacity=".25"/>';
 }
 return '<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'"><rect width="'+w+'" height="'+h+'" fill="'+l.bg+'"/><g fill="'+l.fg+'" font-family="'+l.font+'"'+(l.angle?' transform="rotate('+l.angle+' '+w/2+' '+h/2+')"':'')+'>'+body+'</g></svg>';
}
function selectBlock(docs,block){
 // Each block has one document per cuisine. PDF cases are reserved for the upload path.
 assert(Number.isInteger(block)&&block>=0&&block<27,'Diversity block must be 0..26');
 const byCuisine=cuisines.map(c=>docs.filter(d=>d.cocina===c[0]&&d.format==='png'));
 return byCuisine.map((group,i)=>group[(block+i*7)%group.length]);
}
function check(docs){
 assert.equal(docs.length,300);assert.equal(new Set(docs.map(d=>d.id)).size,300);
 assert.equal(new Set(docs.map(d=>d.layout)).size,10);
 assert.equal(docs.filter(d=>d.format==='pdf').length,30);
 assert.equal(docs.filter(d=>d.pages.some(p=>p.productos.some(x=>x.opciones.length))).length,60);
 assert.equal(docs.filter(d=>d.pages.some(p=>p.productos.some(x=>x.categorias_esperadas))).length,60);
 assert.equal(docs.reduce((n,d)=>n+d.pages.length,0),400);
 const covered=Array.from({length:27},(_,i)=>selectBlock(docs,i)).flat();
 assert.equal(new Set(covered.map(d=>d.id)).size,270);
 const hashes=new Set();
 for(const d of docs)for(const [i,p] of d.pages.entries()){
  assert(p.productos.every(x=>x.nombre&&x.categoria===p.categoria&&Number.isInteger(x.precio)));
  const h=crypto.createHash('sha256').update(svg(d,p,i)).digest('hex');
  assert(!hashes.has(h),'Duplicate source page: '+d.id);hashes.add(h);
 }
 return {documents:docs.length,pages:hashes.size,pdfs:30,products:docs.reduce((n,d)=>n+d.pages.reduce((m,p)=>m+p.productos.length,0),0),realCalls:0};
}
async function main(){
 const docs=build(),summary=check(docs);
 if(process.argv[2]==='--check'){console.log(JSON.stringify(summary));return;}
 assert.equal(process.argv[2],'--render');const out=process.argv[3];assert(out,'Output directory required');
 const selected=process.argv[4]===undefined?docs:selectBlock(docs,Number(process.argv[4]));
 const sharp=require('sharp'),{PDFDocument}=require('pdf-lib');
 fs.mkdirSync(out,{recursive:true});
 for(const d of selected){
  const dir=path.join(out,d.id);fs.mkdirSync(dir,{recursive:true});
  const l=layouts.find(x=>x.id===d.layout),pdf=d.format==='pdf'?await PDFDocument.create():null;
  for(const [i,p] of d.pages.entries()){
   let img=sharp(Buffer.from(svg(d,p,i)));if(l.blur)img=img.blur(l.blur);
   const buf=await img.png().toBuffer();
   if(pdf){const pic=await pdf.embedPng(buf),page=pdf.addPage([l.w,l.h]);page.drawImage(pic,{x:0,y:0,width:l.w,height:l.h});}
   else fs.writeFileSync(path.join(dir,'pagina-'+(i+1)+'.png'),buf);
  }
  if(pdf)fs.writeFileSync(path.join(dir,'carta.pdf'),await pdf.save());
 }
 fs.writeFileSync(path.join(out,'manifest.json'),JSON.stringify(selected,null,2));
 console.log(JSON.stringify(summary));
}
module.exports={build,svg,check,selectBlock};
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1;});
