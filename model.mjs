export const defaults={rotation:.5,days:60,limit:10}
export const norm=x=>String(x??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase()
export const sum=arr=>arr.reduce((s,n)=>s+n,0)
const round=x=>Math.round(x*1e5)/1e5
export const change=(x,y)=>x==null||!(y>0)?null:(x-y)*100/y
export function offer(row,discount){
  if(!(row.price>0&&row.cost>0))return null
  const price=discount?Math.ceil(row.price*(100-discount)*100-1e-8)/10000:row.price
  const net=price/(1+row.tax)
  const profit=Math.abs(net-row.cost)<1e-10?0:net-row.cost
  return price>0?{price,net,margin:100*profit/net,profit}:null
}
export function eligible(row,d,settings){
  if(!Number.isInteger(d)||d<1||d>settings.limit)return false
  const o=offer(row,d)
  return !!o&&o.price<row.price&&o.profit>=0
}
export function analyze(items,settings,history,custom,p){
  return items.map((item,i)=>{
    const {sku,unit,stock,a,b,active}=item
    const unitStep=unit==='KG'?100:1
    const daily=Array.from({length:p.day},(_,j)=>round((a?.total[j]||0)+(b?.total[j]||0)))
    const qa=round(sum(a?.q||[])),qb=round(sum(b?.q||[]))
    const sold=round(qa+qb),revenue=round(sum(daily)),returns=round((a?.returns||0)+(b?.returns||0))
    const rot=stock>0?sold/stock:null
    const registered=!!(a||b)
    const before=history?.get(sku)??null
    const delta=change(registered?sold/p.day:null,before==null?null:before/p.prevDays)
    const velocity=(sold+Math.max(0,before??0))/(before!=null&&before>=0?p.day+p.prevDays:p.day)
    const coverage=registered&&velocity>0&&stock>0?stock/velocity:null
    const excess=registered&&velocity>=0&&stock>0?Math.max(0,round(stock-Math.ceil(velocity*settings.days*unitStep-1e-7)/unitStep)):null
    const base=offer(item,0)
    const low=registered&&active&&rot!=null&&rot>=0&&rot<settings.rotation
    const restriction=/TABACO|CIGARRILLO|NESTOGENO|FORMULA INFANTIL|NAN®|NAN [1-3]\b/i.test(item.cat+' '+item.name)
    const issue=!active?'Inactivo':stock<=0?'Sin stock':item.multi?'Código duplicado':sold<0||before<0||revenue<0?'Devolución neta':restriction?'Revisión comercial':
      item.unknownPack?'Revisar empaque':!base?'Revisar costo':base.profit<0?'Revisar precio':!registered?'Sin registro':sold===0?'Sin venta neta':''
    const status=issue||(low?'Baja':'Normal')
    const promo=!issue&&low&&excess>0
    const urgent=promo&&(coverage>=settings.days*2 || delta!=null&&delta<=-20)
    const priority=promo?(urgent?'Alta':'Media'):''
    const want=urgent?(rot<settings.rotation/2?10:7):5
    let discount=0
    if(promo)for(let d=Math.min(want,settings.limit);d>=1;d--){
      if(eligible(item,d,settings)){discount=d;break}
    }
    const adjusted=promo&&custom.has(sku)&&(custom.get(sku)===0||eligible(item,custom.get(sku),settings))
    if(adjusted)discount=custom.get(sku)
    const action=issue?(['Sin registro','Sin venta neta'].includes(issue)?'Validar disponibilidad':issue):
      !promo?low?'Vigilar stock':'Mantener precio':discount?discount+'% de descuento':delta<0?'Venta cruzada':'Destacar en tienda'
    const fixBic=/\bBIC\b/.test(item.name)
    return {...item,brand:fixBic?'BIC':item.brand,brandSrc:fixBic?'Descripción del producto':item.brandSrc,i,daily,qa,qb,returns,registered,sold,revenue,rot,before,delta,coverage,excess,low,promo,urgent,priority,discount,action,status,issue,adjusted,
      value:excess!=null&&item.cost>0?round(excess*item.cost):null,proposal:discount?offer(item,discount):null}
  })
}
export const promoOrder=(a,b)=>Number(b.urgent)-Number(a.urgent)||b.value-a.value||a.rot-b.rot||a.name.localeCompare(b.name,'es')
export function summary(rows){
  const ratios=rows.filter(r=>r.registered&&r.active&&r.rot!=null&&r.rot>=0).map(r=>r.rot).sort((a,b)=>a-b)
  const n=ratios.length,m=Math.floor(n/2)
  const comparable=rows.filter(r=>r.registered&&r.before!=null&&r.before>=0&&r.sold>=0)
  const movement=comparable.filter(r=>r.delta!=null).map(r=>r.delta).sort((a,b)=>a-b)
  const mid=Math.floor(movement.length/2)
  return {count:rows.length,revenue:round(sum(rows.map(r=>r.revenue))),rot:n?(ratios[m]+ratios[n-m-1])/2:null,
    low:rows.filter(r=>r.low).length,promo:rows.filter(r=>r.promo).length,missing:rows.filter(r=>!r.registered).length,
    review:rows.filter(r=>r.low&&r.issue).length,eligible:n,compared:comparable.length,trend:movement.length?(movement[mid]+movement[movement.length-1-mid])/2:null,
    exposure:round(sum(rows.filter(r=>r.promo).map(r=>r.value)))}
}
export function groups(rows,key='brand'){
  const map=new Map()
  for(const r of rows){
    if(!map.has(r[key]))map.set(r[key],[])
    map.get(r[key]).push(r)
  }
  return [...map.entries()].map(([name,items])=>({name,...summary(items)})).sort((a,b)=>(a.rot??Infinity)-(b.rot??Infinity)||b.exposure-a.exposure||b.count-a.count)
}
