import test from 'node:test'
import assert from 'node:assert/strict'
import {analyze,summary,eligible,defaults,offer} from './model.mjs'
import {period,dateParts,previousMonth,packSize} from './period.mjs'
import {readMonth,openBook,guess,csv} from './data.mjs'
import {combine,readCut} from './intake.mjs'
import {example} from './demo.mjs'
const input=(name,data)=>new File([data],name+'.csv')
const inventory='Codigo;Productos;Unidad;Stock;Precio;Costo;Impuesto;Estatus\n001;Ejemplo;UNI;100;11,60;9,50;16%;Activo\n002;Otro;UNI;50;4;3;0;Activo'
const report='FechaFactura;CodProducto;CantidadEnUnidadInventario;PrecioTotal;CodTrans\n01/01/2025;001;10;116;VT\n2025-01-03;001;-1;-11,60;NC\n16/01/2025;001;20;232;VT\n30/12/2024;001;3;34,80;VT'
const dynamic='fecha;alterno;venta_neta;total_venta_dolar;marca\n2025-01-02;001;1;11,60;Ficticia\n2025-01-03;003;50;20;Ignorada'
const files={inventory:input('productos',inventory),report:input('ventas',report),dynamic:input('dinamica',dynamic)}
const p=period('2025-01-15')
test('Fechas válidas, cambio de año y año bisiesto',()=>{
 assert.equal(p.py,2024)
 assert.equal(p.prevDays,31)
 assert.equal(period('2024-03-31').prevDays,29)
 assert.equal(period('2025-03-08').prevDays,28)
 assert.throws(()=>period('2025-02-29'))
 assert.equal(previousMonth('31/12/2024',p),true)
 assert.equal(previousMonth('Diciembre',p),true)
 assert.equal(previousMonth('12/2025',p),false)
 assert.deepEqual(dateParts('45658.2'),[2025,1,1])
 assert.deepEqual(dateParts('2025-01-01T10:30:00'),[2025,1,1])
})
test('Importación y cruce por código con cero inicial, devolución y corte parcial',async()=>{
 const {items,stats}=await combine(files,p.cut)
 assert.equal(stats.a.total,2)
 assert.equal(stats.b.total,2)
 assert.equal(stats.b.matched,1)
 assert.equal(stats.both,1)
 assert.equal(items[0].sku,'001')
 assert.equal(items[0].tax,.16)
 const rows=analyze(items,defaults,null,new Map(),p)
 assert.equal(rows[0].sold,10)
 assert.equal(rows[0].revenue,116)
 assert.equal(rows[0].returns,1)
 assert.equal(rows[0].coverage,150)
 assert.equal(rows[0].discount,5)
 assert.equal(rows[1].issue,'Sin registro')
 assert.equal(summary(rows).missing,1)
})
test('Descuento hasta el costo unitario sin margen mínimo',()=>{
 const r={cost:9.5,tax:.16,price:11.60}
 assert.equal(eligible(r,5,defaults),true)
 assert.equal(offer(r,5).profit,0)
 assert.equal(eligible(r,6,defaults),false)
 assert.equal(eligible({...r,cost:0},1,defaults),false)
 assert.equal(eligible(r,1,{limit:0}),false)
})
test('El histórico se compara por ritmo diario, sin mezclar años ni convertir ausencias en ceros',async()=>{
 const {items}=await combine(files,p.cut)
 const f=input('historia','SKU;Fecha;Cantidad\n001;02/12/2024;31\n001;01/01/2025;40\n001;02/12/2023;99')
 const book=await openBook(f),rows=[]
 await book.scan(0,null,r=>{rows.push(r)})
 const cfg=guess(rows,p)
 const {history}=await readMonth(book,0,cfg,items,()=>{},p)
 assert.equal(history.get('001'),31)
 const rows2=analyze(items,defaults,history,new Map(),p)
 assert.ok(Math.abs(rows2[0].delta+100/3)<1e-8)
 assert.equal(rows2[1].delta,null)
 assert.equal(rows2[1].before,null)
 assert.equal(guess([['SKU','Octubre','Noviembre','Diciembre']],p).qty,3)
})
test('Duplicados, unidades diferentes, faltantes y empaques',async()=>{
 const inv=inventory+'\n001;Ejemplo;UNI;30;9;7;0;Activo'
 const data=await combine({...files,inventory:input('duplicado',inv)},p.cut)
 const [r]=analyze(data.items,defaults,null,new Map(),p)
 assert.equal(r.stock,130)
 assert.equal(r.promo,false)
 assert.equal(r.issue,'Código duplicado')
 await assert.rejects(combine({...files,inventory:input('error',inv.replace('UNI;30','KG;30'))},p.cut),/unidad/)
 await assert.rejects(combine({...files,inventory:input('error',inventory.replace('Costo','Otro'))},p.cut),/costo/)
 assert.equal(packSize({unit:'BULTO',name:'Ejemplo 24 x 500 g'}),24)
 assert.equal(packSize({unit:'UNI',name:'Ejemplo 24 x 500 g'}),1)
})
test('Validación del corte y protección del CSV',()=>{
 const test={format:'rotia-1',snapshot:example()}
 const {snapshot}=readCut(JSON.stringify(test))
 assert.equal(snapshot.items.length,32)
 test.snapshot.items[0].price='inválido'
 assert.throws(()=>readCut(JSON.stringify(test)))
 assert.throws(()=>readCut('{}'))
 assert.ok(csv([['=123','texto']]).includes("'=123"))
})
test('Las sugerencias cubren el costo y requieren ventas, stock y excedente',()=>{
 const s=example()
 for(const limit of [0,3,10,50]){
  const rows=analyze(s.items,{...defaults,limit},null,new Map(),period(s.cut))
  assert.ok(rows.some(x=>x.promo))
  for(const row of rows.filter(x=>x.promo)){
   assert.ok(row.excess>0&&row.sold>0&&row.stock>0&&row.active)
   assert.ok(row.discount<=limit)
   assert.ok(row.discount===0||row.proposal.profit>=0)
  }
 }
})
