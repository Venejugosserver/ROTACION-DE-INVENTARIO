import {openBook,amount,label} from './data.mjs'
import {period,dateParts,packSize} from './period.mjs'
import {norm,defaults} from './model.mjs'

const clean=value=>String(value??'').trim()
const skuOf=x=>clean(x).toUpperCase()
const round=n=>Math.round(n*1e5)/1e5
const blank=()=>({total:0,matched:0,raw:0,sales:0,codes:0,matchedSku:0,first:0,last:0})
const layouts={
  inventory:{sku:'codigo',name:'productos',module:'modulo',unit:'unidad',stock:'stock',price:'precio',cost:'costo',tax:'impuesto',active:'estatus',bu:'unidaddenegocio',cat:'lineas',sub:'sublinea'},
  report:{date:'fechafactura',sku:'codproducto',qty:'cantidadenunidadinventario',net:'preciototal',brand:'descrmarca',kind:'codtrans'},
  dynamic:{date:'fecha',sku:'alterno',qty:'ventaneta',net:'totalventadolar',brand:'marca'}
}
const captions={inventory:'Inventario',report:'ReporteGeneral',dynamic:'Dinámica'}
const optional=new Set(['module','bu','cat','sub','brand','kind'])
async function scan(file,kind,signal,progress,accept){
  const caption=captions[kind]
  progress('Abriendo '+caption+'…')
  const book=await openBook(file,signal)
  let cols,best
  const fields=new Set()
  await book.scan(0,null,(row,i)=>{
    const cells=row.map(label)
    const pairs=Object.entries(layouts[kind])
    const keys=Object.fromEntries(pairs.map(([k,v])=>[k,cells.indexOf(v)]))
    const missing=pairs.filter(([k])=>keys[k]===-1&&!optional.has(k)).map(([,v])=>v)
    if(!missing.length){cols={...keys,index:i};return false}
    if(!best||best.length>missing.length)best=missing
    return i<24
  })
  if(!cols)throw Error(caption+' · Revisa la primera hoja. Faltan columnas de '+(best?.join(', ')||'datos')+'.')
  Object.values(cols).forEach(i=>{if(i>=0)fields.add(i)})
  await book.scan(0,fields,(row,i)=>{
    if(i<=cols.index)return
    if(i%3000===0)progress(caption+' · '+i.toLocaleString('es-CO')+' filas leídas…')
    const get=key=>row[cols[key]]
    const sku=skuOf(get('sku'))
    if(!sku)return
    accept(get,sku,caption+' · fila '+(i+1))
  })
}
export async function combine(files,cut,signal,progress=()=>{}){
  const p=period(cut),inv=new Map(),stats={rows:0}
  if(!files.inventory||!files.report&&!files.dynamic)throw Error('Elige el inventario y al menos un reporte de ventas.')
  await scan(files.inventory,'inventory',signal,progress,(get,sku,where)=>{
    const stock=amount(get('stock')),unit=skuOf(get('unit')),name=clean(get('name'))
    const raw=clean(get('tax')),tax=amount(raw.replace('%',''))
    if(stock==null||!unit||!name)throw Error(where+' · Revisa stock, unidad y producto.')
    if(tax==null||tax<0||tax>100)throw Error(where+' · Revisa la tasa de impuesto.')
    stats.rows++
    if(inv.has(sku)){
      const item=inv.get(sku)
      if(item.unit!==unit)throw Error(where+' · El código '+sku+' figura en más de una unidad. Unifica el empaque antes de cargarlo.')
      Object.assign(item,{stock:round(item.stock+stock),multi:true,name,cost:null,price:null,module:'Varios módulos'})
      return
    }
    inv.set(sku,{sku,unit,name,stock,cost:amount(get('cost')),price:amount(get('price')),active:norm(get('active'))==='activo',
      tax:tax>1||raw.includes('%')?tax/100:tax,bu:clean(get('bu'))||'Sin marca',sub:clean(get('sub')),
      module:clean(get('module')),cat:clean(get('cat'))||'Sin categoría',a:null,b:null})
  })
  if(!inv.size)throw Error('No se encontraron productos en el inventario.')
  for(const [kind,id] of [['report','a'],['dynamic','b']]){
    const s=stats[id]=blank()
    if(!files[kind])continue
    const codes=new Set(),matched=new Set()
    await scan(files[kind],kind,signal,progress,(get,sku,where)=>{
      const [y,m,d]=dateParts(get('date'))
      if(!y)throw Error(where+' · Revisa la fecha del movimiento.')
      if(y!==p.year||m!==p.month||d>p.day)return
      const net=amount(get('net')),qty=amount(get('qty'))
      if(net==null||qty==null)throw Error(where+' · Cantidad o venta neta inválida.')
      if(id==='a'&&skuOf(get('kind'))==='NC'&&(qty>0||net>0))throw Error(where+' · La nota de crédito debe tener signo negativo.')
      s.first=s.first?Math.min(s.first,d):d
      s.last=Math.max(s.last,d)
      s.total++;s.raw+=net;codes.add(sku)
      const item=inv.get(sku)
      if(!item)return
      matched.add(sku);s.matched++;s.sales+=net
      const factor=id==='a'?packSize(item):1
      if(!factor)item.unknownPack=true
      const q=qty/(factor||1),brand=clean(get('brand'))
      const rec=item[id]??={q:Array(p.day).fill(0),total:Array(p.day).fill(0),lines:0,returns:0,brands:new Map()}
      rec.q[d-1]+=q;rec.total[d-1]+=net;rec.lines++;rec.returns+=Math.max(-q,0)
      if(brand)rec.brands.set(brand,(rec.brands.get(brand)||0)+1)
    })
    if(!s.total)throw Error(captions[kind]+' · No hay ventas del mes hasta el '+p.date+'. Revisa la fecha de corte.')
    s.sales=round(s.sales);s.raw=round(s.raw);s.matchedSku=matched.size;s.codes=codes.size
  }
  const items=[...inv.values()]
  for(const item of items){
    for(const r of [item.a,item.b].filter(Boolean)){
      r.q=r.q.map(round);r.total=r.total.map(round);r.returns=round(r.returns)
      r.brand=[...r.brands].sort((a,b)=>b[1]-a[1])[0]?.[0]||''
      delete r.brands
    }
    const a=item.a?.brand,b=item.b?.brand
    if(a){item.brand=a==='NIM'?item.bu+' (NIM)':a;item.brandSrc='DescrMarca'}
    else if(b&&b!=='POR ASIGNAR'){item.brand=b;item.brandSrc='Marca de dinámica'}
    else {item.brand=item.bu;item.brandSrc='Unidad de negocio'}
  }
  stats.matched=items.filter(i=>i.a||i.b).length
  stats.both=items.filter(i=>i.a&&i.b).length
  if(!stats.matched)throw Error('Ningún código de ventas coincide con el inventario. Verifica los códigos de producto y sus ceros iniciales.')
  return {cut,stats,items}
}

// Only accept the fields that the application uses. Imported files are never executed.
export function readCut(text){
  let raw
  try{raw=JSON.parse(text)}catch{throw Error('El archivo no contiene un corte JSON válido.')}
  const check=condition=>{if(!condition)throw Error('El corte está incompleto o tiene valores inválidos. Abre otra copia o usa los Excel originales.')}
  check(raw?.format==='rotia-1'&&raw.snapshot)
  const {cut,items,stats,demo}=raw.snapshot
  const {day}=period(cut),keys=new Set()
  check(Array.isArray(items)&&items.length&&stats?.a&&stats?.b)
  const num=Number.isFinite,integer=n=>Number.isSafeInteger(n)&&n>=0
  for(const k of ['matched','both','rows'])check(integer(stats[k]))
  for(const s of [stats.a,stats.b])for(const k of Object.keys(blank()))check(['raw','sales'].includes(k)?num(s[k]):integer(s[k]))
  const sanitized=items.map(i=>{
    check(i&&typeof i.active==='boolean'&&num(i.stock)&&num(i.tax)&&i.tax>=0&&i.tax<=1)
    check([i.price,i.cost].every(n=>num(n)||n===null))
    check(i.sku&&!keys.has(i.sku))
    keys.add(i.sku)
    const item={active:i.active,stock:i.stock,price:i.price,cost:i.cost,tax:i.tax,multi:!!i.multi,unknownPack:!!i.unknownPack}
    for(const k of ['sku','name','unit','bu','module','sub','cat','brand','brandSrc']){
      check(typeof i[k]==='string')
      item[k]=i[k]
    }
    for(const k of ['a','b']){
      const r=i[k]
      item[k]=null
      if(!r)continue
      check(integer(r.lines)&&num(r.returns)&&[r.q,r.total].every(a=>Array.isArray(a)&&a.length===day&&a.every(num)))
      item[k]={lines:r.lines,returns:r.returns,q:r.q,total:r.total,brand:clean(r.brand)}
    }
    return item
  })
  const {rotation,days,limit}=raw.rules??defaults
  check(num(rotation)&&rotation>=.01&&rotation<=100&&integer(days)&&days>=1&&days<=730&&integer(limit)&&limit<=50)
  function pairs(list,discount=false){
    check(Array.isArray(list)&&list.every(pair=>Array.isArray(pair)&&pair.length===2&&keys.has(pair[0])&&num(pair[1])&&(!discount||integer(pair[1])&&pair[1]<=limit)))
    return new Map(list)
  }
  const history=raw.history?.length?pairs(raw.history):null,custom=pairs(raw.discounts??[],true)
  return {snapshot:{cut,items:sanitized,stats,demo:demo===true},history,settings:{rotation,days,limit},custom}
}
