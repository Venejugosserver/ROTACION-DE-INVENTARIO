import {sum} from './model.mjs'
import {period} from './period.mjs'

// A fictional, deterministic catalog keeps the public page useful without business data.
export function example(){
 const cut='2025-06-30',p=period(cut)
 const catalog=[
  ['Sierra Clara','BEBIDAS','Café molido 250 g','Café en grano 500 g','Café descafeinado 200 g','Cacao en polvo 350 g'],
  ['La Espiga','VIVERES','Harina de trigo 1 kg','Avena en hojuelas 500 g','Pasta corta 500 g','Granola con pasas 300 g'],
  ['Mar de Lima','BEBIDAS','Té frío de limón 500 ml','Jugo de naranja 1 L','Agua con gas 1 L','Limonada natural 500 ml'],
  ['Trigal Sur','SNACKS','Galletas de avena 150 g','Galletas integrales 250 g','Barra de cereal 40 g','Tostadas 200 g'],
  ['Valle Dorado','VIVERES','Arroz integral 1 kg','Aceite de girasol 900 ml','Lentejas 500 g','Frijoles 1 kg'],
  ['Azul Nube','HIGIENE','Jabón líquido 500 ml','Champú de coco 250 ml','Jabón de avena 120 g','Acondicionador 250 ml'],
  ['Cumbre Norte','CONFITERIA','Chocolate oscuro 100 g','Almendras tostadas 200 g','Turrón de maní 120 g','Chocolate con leche 80 g'],
  ['Loma Verde','VIVERES','Maíz dulce 300 g','Tomate triturado 400 g','Aceitunas verdes 250 g','Arvejas 300 g']
 ]
 const items=catalog.flatMap(([brand,cat,...names],j)=>names.map((name,k)=>{
   const i=j*4+k,stock=180+((i*71)%400),price=+(1.45+(i*37%83)/10).toFixed(2),cost=+(price*(.72+(i%6)*.04)).toFixed(2)
   const q=Array.from({length:p.day},(_,d)=>Math.max(0,Math.round((1+Math.sin(d*1.72+i)*.75)*(1+j*.35+k*k*1.6)*(d%7===6?.2:(d*31%13+3)/8))))
   const total=q.map(qty=>Math.round(qty*price*100)/100)
   return {sku:'EJ-'+(101+i),name,stock,price,cost,tax:0,unit:'UNI',brand,cat,active:true,bu:cat,module:'Ejemplo',sub:'',brandSrc:'Catálogo ficticio',
     a:{q,total,lines:q.filter(Boolean).length,returns:0,brand},b:null}
 }))
 const n=items.length,sales=sum(items.map(i=>sum(i.a.total))),lines=sum(items.map(i=>i.a.lines))
 const stats={rows:n,matched:n,both:0,a:{total:lines,matched:lines,raw:sales,sales,codes:n,matchedSku:n,first:1,last:p.day},b:{total:0,matched:0,raw:0,sales:0,codes:0,matchedSku:0,first:0,last:0}}
 return {cut,items,stats,demo:true}
}
