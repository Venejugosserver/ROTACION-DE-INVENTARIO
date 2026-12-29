import {analyze,defaults,summary,groups,norm,promoOrder,offer,eligible} from './model.mjs'
import {csv,openBook,guess,readMonth} from './data.mjs'
import {$,esc,icon,num,dec,delta,times,coverage,option,money,logo} from './ui.mjs'
import {priceTag,defs,thumbnail} from './art.mjs'
import {chartMarkup,paintChart} from './charts.mjs'
import {period} from './period.mjs'
import {combine,readCut} from './intake.mjs'
import {example} from './demo.mjs'
let snapshot=example(),stats=snapshot.stats,p=period(snapshot.cut)
const unitName=(r,amount=1)=>({UNI:amount===1?'unidad':'unidades',CAJA:amount===1?'caja':'cajas',BULTO:amount===1?'bulto':'bultos',DIS:amount===1?'display':'displays',KG:'kg'})[r.unit]||esc(r.unit)
const qty=(n,r)=>n==null?'—':num(n)+' '+unitName(r,n)
const price=n=>n==null?'—':'$'+dec(n,4)
const screens={
  home:['Resumen','squares-four','Rotación de inventario'],
  products:['Productos','package','Productos'],
  brands:['Marcas','storefront','Marcas'],
  promos:['Promociones','tag','Promociones sugeridas']
}
const emptyFilters=()=>({brand:'',cat:'',unit:'',status:'',priority:'',type:'',bu:''})
const state={screen:'home',history:null,source:'',filters:emptyFilters(),settings:{...defaults},page:1,search:'',sort:'',order:1,mode:'day',custom:new Map()}
const filterNames={brand:'Marca',cat:'Categoría',bu:'Unidad de negocio',unit:'Unidad de medida',status:'Estado',priority:'Prioridad',type:'Selección'}
const types={...(state.history?{decline:'Ritmo en descenso'}:{}),slow:'Baja rotación',missing:'Sin movimiento registrado',discount:'Con descuento',nodiscount:'Acciones sin rebaja',review:'Requieren revisión'}
const dialog=$('#dialog')
let all=[],filtered=[],base=[],visible=[],pending=null,timer
function resetList(){state.search='';state.sort='';state.order=1;state.page=1}
function navigate(screen,extra={}){
  state.screen=screen
  Object.assign(state.filters,extra)
  resetList()
  draw()
  window.scrollTo(0,0)
}
function note(msg){
  clearTimeout(timer)
  $('#toast').textContent=msg;$('#toast').hidden=false
  timer=setTimeout(()=>$('#toast').hidden=true,3600)
}
function metrics(rows){
  const s=summary(rows)
  const stat=(ic,style,title,value,sub,action)=>`<button class="panel kpi ${style}" data-action="${action}">
    <span class="kpi-label">${title}</span><span class="kpi-symbol">${icon(ic,23)}</span><strong>${value}</strong><span class="meta">${sub}</span></button>`
  return `<div class="metrics">
   ${stat('shopping-bag','violet','Ventas netas',money(s.revenue),num(s.count-s.missing)+' SKU con movimiento','sales')}
   ${stat('arrows-clockwise','green','Rotación estimada',times(s.rot),'Mediana de '+num(s.eligible)+' SKU','rules')}
   ${stat('trend-down','orange','Baja rotación',num(s.low),'<span>Por debajo de '+times(state.settings.rotation)+'</span>','low')}
   <button class="panel kpi feature" data-nav="promos">${priceTag}<span class="kpi-label">Promociones sugeridas</span><strong>${num(s.promo)}</strong><span class="meta">Ver sugerencias ${icon('arrow-right',16)}</span></button>
  </div>`
}
function draw(){
  const {screen,settings,filters,history}=state
  if(history)types.decline='Ritmo en descenso';else delete types.decline
  all=analyze(snapshot.items,settings,history,state.custom,p)
  all.forEach(r=>{r.type=r.promo?(r.discount?'discount':'nodiscount'):r.issue?'review':''})
  filtered=all.filter(r=>Object.entries(filters).every(([k,v])=>!v||(k==='type'&&v==='decline'?r.delta!=null&&r.delta<0:k==='type'&&v==='slow'?r.low:k==='type'&&v==='missing'?!r.registered:r[k]===v)))
  const brands=groups(filtered),home=screen==='home',isBrand=screen==='brands'
  const active=Object.entries(filters).filter(([,v])=>v)
  $('#header').innerHTML=`${defs}<div class="wrap top">
    <button class="wordmark" data-nav="home" aria-label="Rotia, ir al resumen">${logo}Rotia</button>
    <nav aria-label="Principal">${Object.entries(screens).map(([k,[text,ic]])=>`<button data-nav="${k}" ${k===screen?'aria-current="page"':''}>${icon(ic,19)}${text}</button>`).join('')}</nav>
    <div class="tools"><button class="source ${snapshot.demo?'':'live'}" data-action="audit"><i></i>${snapshot.demo?'Ejemplo':'Corte del '+p.day+' '+p.short}</button>
    <button class="btn import" data-action="update">${icon('upload-simple',18)}<span>Actualizar datos</span></button>
    <button class="bare" aria-label="Configurar criterios" title="Configurar criterios" data-action="rules">${icon('gear-six',23)}</button></div></div>`
  $('#main').className='wrap'
  $('#main').innerHTML=`
    ${snapshot.demo?`<aside class="sample"><span>${icon('info',19)}<b>Datos de ejemplo</b><span>Abre tu corte privado o selecciona tus reportes.</span></span><div><button class="link" data-action="excel">${icon('file-xls',18)}Cargar Excel</button><button class="btn primary" data-action="openCut">${icon('file-arrow-up',17)}Abrir mi corte</button></div></aside>`:''}
    <div class="intro"><div><h1>${screens[screen][2]}</h1>
      <button class="context" data-action="${snapshot.demo?'update':'import'}">${history?p.previous+' y '+p.now+' · '+num(summary(filtered).compared)+' SKU comparables':snapshot.demo?'Cómo usar tus archivos':'Añadir histórico de '+p.prior+' de '+p.py} ${icon('arrow-right',14)}</button></div>
      <div class="controls"><button class="period btn" data-action="audit" title="Ver corte y fuentes">${icon('calendar-blank',19)}<span>1 – ${p.day} ${p.short} ${p.year}</span>${icon('info',15)}</button>
      <button class="btn ${active.length?'selected':''}" data-action="filters">${icon('sliders-horizontal',19)}Filtros${active.length?' ('+active.length+')':''}</button>
      <button class="btn primary" data-action="export">${icon('download-simple',19)}Exportar</button></div>
    </div>
    ${active.length?`<div class="active">${active.map(([k,v])=>`<button data-clear="${k}">${filterNames[k]} · ${esc(k==='type'?types[v]:v)} ${icon('x',13)}</button>`).join('')}<button class="link" data-action="reset">Limpiar filtros</button></div>`:''}
    ${history?`<div class="historyline"><span>Ventas diarias frente a ${p.prior}</span><button class="link" data-action="decline">${num(filtered.filter(r=>r.delta!=null&&r.delta<0).length)} productos a la baja ${icon('arrow-right',15)}</button><button class="link" data-action="save">${icon('download-simple',16)}Guardar corte</button></div>`:''}
    ${home&&filtered.length?metrics(filtered)+chartMarkup(filtered,brands,state.mode,p):''}
    ${!home&&filtered.length?`<div class="summarystrip">${isBrand?'<b>'+num(brands.length)+'</b> marcas<span></span>':''}<b>${num(filtered.length)}</b> productos<span></span>
    <b>${num(summary(filtered).promo)}</b> para promocionar<span></span><b>${money(summary(filtered).exposure)}</b> en excedente promocionable<button class="link" data-action="rules">${icon('gear-six')}Criterios</button></div>`:''}
    ${!home&&screen!=='brands'?`<div class="presets">${[['','Todos'],...Object.entries(types).filter(([k])=>screen==='products'?!['discount','nodiscount'].includes(k):['discount','nodiscount'].includes(k))].map(([key,label])=>`<button data-type="${key}" aria-pressed="${filters.type===key}">${label}</button>`).join('')}</div>`:''}
    <section class="panel results">
      <div class="panelhead"><h2>${home?'Promociones sugeridas':isBrand?'Rotación por marca':screen==='products'?'Detalle de inventario':'Productos para promocionar'} <span id="total"></span></h2>
      <div class="searchtools"><label class="search">${icon('magnifying-glass',18)}<input type="search" id="search" aria-label="Buscar en la tabla" placeholder="${isBrand?'Buscar marca':'Buscar producto o SKU'}" value="${esc(state.search)}"></label>
      ${home?`<button class="link" data-nav="promos">Ver todas ${icon('arrow-right',16)}</button>`:''}</div></div>
      <div id="grid"></div>
    </section>
    <footer>${snapshot.demo?'':`<button class="link" data-action="save">${icon('download-simple',17)}Guardar corte privado</button>`}<button class="link" data-action="audit">${icon('info',17)}Corte, fuentes y códigos sin cruce</button>
    <button class="link" data-action="rules">${icon('sliders-horizontal',17)}¿Cómo se calcula?</button></footer>`
  base=isBrand?brands:screen==='products'?[...filtered].sort((a,b)=>Number(b.registered)-Number(a.registered)||(a.rot??Infinity)-(b.rot??Infinity)):filtered.filter(r=>r.promo).sort(promoOrder)
  drawTable()
  paintChart(filtered,state.mode,p)
}
const priority=r=>`<span class="priority ${r.urgent?'high':'medium'}">${r.priority}</span>`
const suggestion=r=>`<span class="suggestion">${icon('tag',16)}${r.action}${r.adjusted?' *':''}</span>`
const product=r=>`<div class="product">${thumbnail(r,icon)}<div><b title="${esc(r.name)}">${esc(r.name)}</b><small>${esc(r.sku)} · ${esc(r.unit)}</small></div></div>`
function columns(){
  const {screen,history}=state
  const compare=[...(history?[['before',p.priorShort+'.',r=>num(r.before)]]:[]),['sold','Ventas '+p.short+'.',r=>r.registered?num(r.sold):'—'],...(history?[['delta','Var. diaria',r=>delta(r.delta)]]:[]),['rot','Rotación',r=>'<b>'+times(r.registered?r.rot:null)+'</b>']]
  if(screen==='brands')return [['name','Marca',r=>'<b>'+esc(r.name)+'</b>'],['count','SKU',r=>num(r.count)],...(history?[['compared','Con histórico',r=>num(r.compared)],['trend','Var. diaria med.',r=>delta(r.trend)]]:[]),['revenue','Ventas netas',r=>money(r.revenue)],['rot','Rotación mediana',r=>times(r.rot)],['missing','Sin registro',r=>num(r.missing)],['low','Baja rotación',r=>num(r.low)],['promo','Promociones',r=>num(r.promo)],['exposure','Excedente a costo',r=>money(r.exposure)]]
  return [['name','Producto',product],['brand','Marca',r=>esc(r.brand)],['stock','Stock',r=>num(r.stock)],...compare,['coverage','Cobertura',r=>coverage(r.coverage)],...(screen==='products'?
    [['status','Estado',r=>`<span class="status ${r.low?'low':''}">${r.status}</span>`]]:
    [['priority','Prioridad',priority],['action','Promoción sugerida',suggestion]])]
}
function value(r,k){return k==='rot'&&r.registered===false?null:r[k]}
function drawTable(){
  const {screen,sort,search,order}=state,brand=screen==='brands',home=screen==='home'
  const cols=columns(),limit=home?5:12
  visible=base.filter(r=>norm(brand?r.name:[r.sku,r.name,r.brand,r.cat].join(' ')).includes(norm(search)))
  if(sort)visible.sort((a,b)=>{
    const x=value(a,sort),y=value(b,sort)
    if(x==null||y==null)return (x==null)-(y==null)
    return order*(typeof x==='number'?x-y:x.localeCompare(y,'es'))
  })
  const total=visible.length,pages=Math.ceil(total/limit)
  state.page=Math.max(1,Math.min(pages,state.page))
  const start=(state.page-1)*limit
  $('#total').textContent=num(total)
  const actions=$('[data-action="export"]')
  actions.disabled=!total
  actions.title=brand?'Exportar marcas en CSV':screen==='products'?'Exportar productos en CSV':'Exportar promociones en CSV'
  if(!total){
    $('#grid').innerHTML=`<div class="empty">${icon(search?'magnifying-glass':'package',37)}<h3>${search?'No hay coincidencias':filtered.length?'No hay productos para promocionar':'No hay productos con estos filtros'}</h3>
      <p>${search?'Prueba otro nombre o código.':filtered.length?'Ningún producto cumple los criterios de stock y rotación.':'Cambia la marca, categoría o estado.'}</p>
      <button class="btn" data-action="${search?'clearSearch':filtered.length?'rules':'reset'}">${search?'Borrar búsqueda':filtered.length?'Revisar criterios':'Limpiar filtros'}</button></div>`
    return
  }
  const align=k=>['name','brand','action','status','priority'].includes(k)?'left':'right'
  $('#grid').innerHTML=`<div class="scroll"><table><thead><tr>${cols.map(([k,label])=>`<th class="${align(k)}" ${sort===k?`aria-sort="${order===1?'ascending':'descending'}"`:''}><button data-sort="${k}">${label} ${sort===k?icon(order===1?'arrow-up':'arrow-down',13):''}</button></th>`).join('')}<th aria-label="Detalle"></th></tr></thead>
  <tbody>${visible.slice(start,start+limit).map(r=>{
    const jump=brand?'data-brand="'+esc(r.name)+'"':'data-detail="'+r.i+'"'
    return `<tr ${jump}>${cols.map(([k,,render])=>`<td data-label="${esc(cols.find(c=>c[0]===k)[1])}" class="${align(k)} col-${k}">${render(r)}</td>`).join('')}<td class="go"><button class="bare" ${jump} aria-label="Ver detalle de ${esc(r.name)}">${icon('caret-right',17)}</button></td></tr>`
  }).join('')}</tbody></table></div>
  ${!home||total>limit?`<div class="pagination"><span>${start+1}–${Math.min(start+limit,total)} de ${num(total)} ${brand?'marcas':'productos'}${state.custom.size&&!brand&&screen!=='products'?' · * Ajuste manual':''}</span>
    <div><button class="bare" aria-label="Anterior" data-page="-1" ${state.page===1?'disabled':''}>${icon('caret-left',16)}</button>
    <span>${state.page} / ${pages}</span><button class="bare" aria-label="Siguiente" data-page="1" ${state.page===pages?'disabled':''}>${icon('caret-right',16)}</button></div></div>`:''}`
}
function modal(title,content,kind=''){
  dialog.className=kind
  dialog.innerHTML=`<div class="modalhead"><h2 id="modalHeading">${title}</h2><button class="bare" aria-label="Cerrar" data-action="close">${icon('x',21)}</button></div><div class="body">${content}</div>`
  if(!dialog.open)dialog.showModal()
  dialog.scrollTop=0
}
function filterPanel(){
  const opts=k=>k==='type'?Object.keys(types):[...new Set(all.map(r=>r[k]).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'es'))
  modal('Filtrar inventario',`<form id="filters"><p class="muted">Los filtros se aplican a todas las vistas del período.</p>
    ${Object.entries(filterNames).map(([k,label])=>`<label class="field">${label}<select name="${k}">${option('','Todas las opciones',state.filters[k])}${opts(k).map(v=>option(v,k==='type'?types[v]:v,state.filters[k])).join('')}</select></label>`).join('')}
    <div class="buttons"><button type="button" class="link" data-action="reset">Limpiar filtros</button><button class="btn primary">Aplicar filtros</button></div></form>`)
}
function showAudit(){
 const desc=(r,label)=>r.total?`<p><b>${label} · ${r.first}–${r.last} ${p.short}.</b> Se vincularon ${num(r.matched)} de ${num(r.total)} movimientos a ${num(r.matchedSku)} SKU del inventario. Ventas vinculadas por ${money(r.sales)} de ${money(r.raw)}.</p>`:''
 const duplicates=snapshot.items.filter(r=>r.multi)
 modal('Corte y fuentes',`<p><b>Inventario al ${p.date}.</b> ${snapshot.demo?'Los datos son ficticios. ':''}${num(stats.rows)} filas con ${num(snapshot.items.length)} códigos únicos. ${duplicates.length?'Se sumó el stock de los códigos duplicados ('+duplicates.map(r=>esc(r.sku)).join(', ')+') y se excluyeron de las ofertas.':''}</p>
 ${desc(stats.a,'ReporteGeneral')}
 ${desc(stats.b,'Dinámica')}
 <p>${stats.a.total&&stats.b.total?'Los dos reportes se consideran operaciones distintas. Coinciden '+num(stats.both)+' códigos. ':''}Las devoluciones y notas de crédito conservan su signo. La dinámica usa la fecha del movimiento y el reporte la de factura. El promedio móvil abarca hasta siete días naturales, incluyendo días sin movimientos.</p>
 <p><b>Ventas netas.</b> Se usa PrecioTotal del reporte y total_venta_dolar de la dinámica, tratándolos como importes en la misma moneda. Quedan fuera ${money(stats.a.raw+stats.b.raw-stats.a.sales-stats.b.sales)} sin código coincidente. Se conserva el cero inicial de los códigos en texto.</p>
 <p><b>Unidades.</b> Se cruzan CantidadEnUnidadInventario y venta_neta según la unidad del producto. En el reporte se convierte a bultos con el factor de empaque indicado en el nombre del artículo. Valida las presentaciones antes de promocionarlas.</p>
 <p><b>Marcas.</b> Se usa DescrMarca, luego marca de la dinámica y, si faltan, la unidad de negocio. La ficha identifica el origen. Con histórico, la variación por marca es la mediana de las variaciones del ritmo diario de los SKU con base positiva en ${p.prior}.</p>
 <p><button class="link" data-action="missing">Ver ${num(summary(all).missing)} SKU sin movimientos vinculados ${icon('arrow-right',16)}</button></p>
 <p><b>Histórico.</b> ${state.history?'Para '+p.prior+' hay '+num(state.history.size)+' SKU con dato previo. Fuente · '+esc(state.source)+'.':'Falta '+p.prior+'. Por ahora se usa el ritmo de '+p.now+' sin calcular una variación mensual.'}</p>
 <div class="buttons"><button data-action="rules" class="link">Ver criterios</button><button class="btn primary" data-action="${snapshot.demo?'update':'import'}">${snapshot.demo?'Usar mis datos':'Cargar histórico'}</button></div>`,'rules')
}
function rulesPanel(settings=state.settings){
 const field=(k,title,min,max,step,suffix)=>`<label class="field">${title}<span class="unit"><input name="${k}" type="number" min="${min}" max="${max}" step="${step}" required value="${settings[k]}"><span>${suffix}</span></span></label>`
 modal('Criterios de promoción',`<form id="rules">
 <p>Se priorizan productos activos con stock, ventas netas positivas, rotación baja y más inventario del necesario para los días objetivo.</p>
 <div class="fields">
 ${field('rotation','Baja rotación por debajo de',.01,100,.01,'veces')}
 ${field('days','Cobertura objetivo',1,730,1,'días')}
 <label class="field">Precio mínimo sin IVA<input value="Costo unitario" readonly></label>
 ${field('limit','Descuento máximo',0,50,1,'%')}
 </div>
 <details open><summary>Cómo se calcula</summary>
 <p><b>Rotación estimada.</b> Ventas netas físicas de ${p.now} divididas entre stock al ${p.date}. Solo hay un corte de inventario. La mediana utiliza SKU activos con stock, movimiento registrado y saldo neto vendido no negativo.</p>
 <p><b>Cobertura.</b> Stock entre el ritmo diario de ${p.now} (${p.day} días). Si hay datos válidos de ${p.prior} se usan los dos meses (${p.day+p.prevDays} días). Se resta del stock la demanda para los días objetivo, redondeada al entero superior o a centésimas de kilo. El valor del excedente usa el costo unitario.</p>
 <p><b>Prioridad alta.</b> Cobertura de al menos el doble del objetivo o caída del ritmo diario de al menos 20% frente a ${p.prior}. A igual prioridad se ordena por valor del excedente.</p>
 <p><b>Precio.</b> Se prueba 5% de descuento para prioridad media o 7% para alta. Se prueba 10% si además la rotación es inferior a la mitad del límite. Se reduce en puntos enteros hasta respetar el tope y cubrir el costo unitario con el precio sin IVA. No se suman gastos ni se exige un margen mínimo. El precio propuesto incluye IVA y se redondea hacia arriba a cuatro decimales, como la lista del inventario.</p>
 <p>Revisar antes de vender si faltan movimientos, hay devoluciones netas, precios por debajo del costo o inconsistencias. Tabaco y fórmulas infantiles identificadas quedan en revisión comercial. Comprueba lotes y vencimientos antes de activar ofertas.</p>
 </details>
 <small>Los cambios se aplican a esta sesión y restablecen los descuentos manuales.</small>
 <div class="buttons"><button type="button" class="link" data-action="defaults">Restablecer valores</button><button class="btn primary">Aplicar criterios</button></div></form>`,'rules')
}
const issues={'Revisar empaque':'Falta la equivalencia del bulto. Revisa las unidades por empaque.','Inactivo':'El producto está inactivo en el inventario.','Sin stock':'El saldo es cero o negativo. Verifica las existencias.','Código duplicado':'Este código aparece más de una vez. Concilia los módulos antes de definir una oferta.','Devolución neta':'Las devoluciones superan las ventas en al menos un período. Verifica los movimientos.','Revisión comercial':'Revisa las restricciones de la categoría antes de promocionar el producto.','Revisar costo':'Falta un precio o costo positivo. Verifica el maestro de productos.','Revisar precio':'El precio sin IVA está por debajo del costo. Confirma la unidad de empaque, el precio y el costo.','Sin registro':'No hay movimientos con este código en los reportes del mes. Verifica su disponibilidad y el alta del SKU antes de ofrecerlo.','Sin venta neta':'El saldo vendido es cero. Revisa las devoluciones, la exhibición y la disponibilidad.'}
function rationale(r){
 if(r.issue)return issues[r.issue]
 if(!r.low)return 'La rotación alcanza el límite de '+times(state.settings.rotation)+'. No se propone una promoción por baja rotación.'
 if(!r.promo)return 'La rotación es baja, pero el stock disponible no supera lo necesario para '+num(state.settings.days)+' días.'
 const trend=r.delta==null?'':r.delta===0?'El ritmo diario se mantuvo. ':'El ritmo diario '+(r.delta<0?'cayó':'subió')+' un '+dec(Math.abs(r.delta),1)+'% frente a '+p.prior+'. '
 return trend+'Se vendieron '+qty(r.sold,r)+' en '+p.now+' y quedan '+qty(r.stock,r)+'. El excedente estimado para '+state.settings.days+' días es de '+qty(r.excess,r)+' ('+money(r.value)+' al costo).'
}
function nextAction(r){
 if(!r.promo)return ''
 if(r.discount)return 'Prueba '+price(r.proposal.price)+' por '+unitName(r)+' durante 7 días. Limita la oferta al excedente y revisa ventas y margen antes de extenderla.'
 const why=r.adjusted?'Elegiste mantener el precio.':state.settings.limit===0?'Las rebajas están desactivadas.':'Con un 1% de descuento, el precio sin IVA quedaría por debajo del costo.'
 return why+(r.action==='Venta cruzada'?' Ofrece este producto con otro complementario sin bajar el precio.':' Prueba una ubicación destacada durante 7 días sin cambiar el precio.')
}
function detail(i){
 const r=all[i],base=offer(r,0)
 const stat=(l,v)=>`<tr><th>${l}</th><td>${v}</td></tr>`
 modal('Detalle del producto',`<div class="itemTitle">${thumbnail(r,icon)}<div><h2>${esc(r.name)}</h2><p>${esc(r.brand)} · ${esc(r.cat)} · ${esc(r.sku)}</p></div></div>
 <div class="recommend"><div class="panelhead"><h3>${r.promo?icon('tag',20):''}${r.action}</h3>${r.promo?priority(r):''}</div><p>${rationale(r)}</p>${r.promo?'<p>'+nextAction(r)+'</p>':''}</div>
 <div class="mini"><span>Rotación est.<b>${times(r.registered?r.rot:null)}</b></span><span>Cobertura<b>${coverage(r.coverage)}</b></span><span>Stock actual<b>${qty(r.stock,r)}</b></span></div>
 <h3>Ventas e inventario</h3>
 <table class="history"><tbody>
 ${stat(p.previous+' '+p.py,r.before==null?'Sin dato':qty(r.before,r))}
 ${stat(p.current+' al '+p.day,r.registered?qty(r.sold,r):'Sin registro')}
 ${stat('Variación del ritmo diario',delta(r.delta))}
 ${stat('Ventas netas de '+p.now,r.registered?money(r.revenue):'—')}
 ${stat('Precio con impuesto / costo',price(r.price)+' / '+price(r.cost))}
 ${stat('Impuesto / margen bruto',num(r.tax*100)+'% / '+(base?dec(base.margin,1)+'%':'—'))}</tbody></table>
 <details><summary>Detalle del cruce</summary><p>Marca según ${esc(r.brandSrc)}. Unidad de negocio · ${esc(r.bu)}. Módulo · ${esc(r.module)}.</p>
 <p>ReporteGeneral · ${r.a?qty(r.qa,r):'sin registro'}<br>Dinámica · ${r.b?qty(r.qb,r):'sin registro'}<br>Devoluciones ya descontadas · ${qty(r.returns,r)}</p>
 <p>La cobertura usa ${r.before==null||r.before<0?'solo '+p.now:p.prior+' y '+p.now}. La rotación se estima con el stock actual.</p></details>
 ${r.promo&&state.settings.limit>0?`<form id="adjust" data-i="${i}"><h3>Simular descuento</h3>
 <p class="muted">El precio sin IVA debe cubrir el costo unitario de ${price(r.cost)}.</p>
 <label class="slider"><input id="discount" type="range" min="0" max="${state.settings.limit}" step="1" value="${r.discount}" aria-label="Descuento"><output id="percent"></output></label>
 <div id="simulation" aria-live="polite"></div><div class="buttons"><button class="link" type="button" data-action="close">Cerrar</button><button class="btn primary">Aplicar al plan</button></div></form>`:`<div class="buttons"><button class="link" data-action="rules">Ver criterios</button><button class="btn" data-action="close">Cerrar</button></div>`}`,'drawer')
 if($('#adjust'))simulate()
}
function simulate(){
 const r=all[$('#adjust').dataset.i], d=+$('#discount').value,o=offer(r,d)
 const invalid=d>0&&!eligible(r,d,state.settings)
 $('#percent').textContent=d+'%'
 $('#simulation').innerHTML=`<div class="mini"><span>Precio final<b>${price(o?.price)}</b></span><span>Sin IVA<b>${price(o?.net)}</b></span><span>Sobre costo<b>${price(o?.profit)}</b></span></div>
 ${invalid?'<p class="error">El precio sin IVA no cubre el costo unitario o la rebaja no cambia el precio. Reduce el descuento.</p>':'<small>Margen bruto resultante de '+dec(o.margin,2)+'%. El ajuste se incluye en el CSV.</small>'}`
 $('#adjust button.primary').disabled=invalid
}
const rounded=n=>Number.isFinite(n)?Number(n.toFixed(5)):null
function exportTable(){
 const brand=state.screen==='brands',products=state.screen==='products'
 const headers=brand?['Marca','SKU','SKU comparables','Var. diaria mediana (%)','Con rotación calculable','Ventas netas '+p.short,'Rotación estimada mediana','Sin registro','Baja rotación','Promociones','Excedente promocionable a costo']:
 ['Código','Producto','Marca','Origen marca','Unidad de negocio','Categoría','Unidad','Stock '+p.date,'Venta neta '+p.priorShort+' '+p.py,'Venta neta '+p.short+' '+p.year,'Var. diaria (%)','Ventas netas '+p.short+' ($)','Rotación est.','Estado','Cobertura (días)','Excedente físico','Excedente a costo','Prioridad','Acción','Descuento (%)','Precio con impuesto','Costo','IVA (%)','Precio promocional','Margen promocional (%)','Motivo','Siguiente paso','Ajuste manual','Objetivo días','Límite rotación','Precio promocional sin IVA','Descuento máximo (%)']
 const data=visible.map(r=>brand?[r.name,r.count,r.compared,rounded(r.trend),r.eligible,r.revenue,rounded(r.rot),r.missing,r.low,r.promo,r.exposure]:
 [r.sku,r.name,r.brand,r.brandSrc,r.bu,r.cat,r.unit,r.stock,r.before,r.registered?r.sold:null,rounded(r.delta),r.registered?r.revenue:null,r.registered?rounded(r.rot):null,r.status,rounded(r.coverage),r.registered?r.excess:null,r.registered?r.value:null,r.priority,r.action,r.discount,r.price,r.cost,rounded(r.tax*100),r.proposal?.price,rounded(r.proposal?.margin),rationale(r),nextAction(r),r.adjusted?'Sí':'No',state.settings.days,state.settings.rotation,rounded(r.proposal?.net),state.settings.limit])
 const label=brand?'Marcas':products?'Productos':'Promociones'
 download((snapshot.demo?'Ejemplo-':'')+label+'-'+p.cut+'.csv',new Blob([csv([headers,...data])],{type:'text/csv;charset=utf-8'}))
 note(label+' · '+num(data.length)+' filas exportadas')
}
function download(name,blob){
  const link=document.createElement('a')
  link.download=name;link.href=URL.createObjectURL(blob)
  document.body.append(link);link.click();link.remove()
  setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
let job
function cancelRead(){
 job?.controller.abort()
 job=null
 pending=null
}
dialog.addEventListener('close',cancelRead)
function importPanel(){
 cancelRead()
 modal('Añadir ventas de '+p.prior,`<p>Abre el histórico anual completo. El panel leerá la hoja que elijas y buscará las ventas de ${p.prior} de ${p.py} sin volver a sumar ${p.now}.</p>
 <button class="drop" id="drop" data-action="choose">${icon('cloud-arrow-up',32)}<b>Seleccionar histórico</b><span>Arrastra aquí el Excel (.xlsx o .xls) o CSV original</span></button>
 <input type="file" id="file" hidden accept=".xlsx,.xls,.csv"><div id="mapping"></div>
 <div id="feedback" aria-live="polite"></div>
 <small class="privacy">${icon('lock-simple',17)} Se procesa en este navegador. Pulsa Guardar corte para conservar los cambios en un archivo privado.</small>
 <div class="buttons"><button class="link" data-action="${state.history?'removeHistory':'close'}">${state.history?'Quitar '+p.prior:'Cancelar'}</button><button class="btn primary" data-action="applyImport" disabled>Usar ${p.prior}</button></div>`,'rules')
 const drop=$('#drop')
 drop.ondragover=e=>{e.preventDefault();drop.classList.add('over')}
 drop.ondragleave=()=>drop.classList.remove('over')
 drop.ondrop=e=>{e.preventDefault();drop.classList.remove('over');loadFile(e.dataTransfer.files[0])}
}
function loading(text){
 pending=null
 $('#feedback').innerHTML='<p>'+esc(text)+'</p>'
 $('[data-action="applyImport"]').disabled=true
}
function failed(err){
 $('#feedback').innerHTML='<p class="error">'+esc(err.message)+'</p>'
}
async function loadFile(file){
 if(!file)return
 cancelRead()
 const ticket=job={name:file.name,controller:new AbortController()}
 $('#mapping').innerHTML=''
 loading('Abriendo el libro en tu equipo…')
 try{
  const book=await openBook(file,ticket.controller.signal)
  if(job!==ticket)return
  job.book=book
  const idx=book.names.findIndex(n=>norm(n).startsWith(p.priorShort)||/^ventas$|historico|detalle/.test(norm(n)))
  $('#mapping').innerHTML=`<label class="field">Hoja<select id="sheet">${book.names.map((n,i)=>option(i,n,Math.max(idx,0))).join('')}</select></label><div id="fields"></div>`
  await chooseSheet()
 }catch(err){if(job===ticket)failed(err)}
}
async function chooseSheet(){
 const ticket=job
 const idx=+$('#sheet').value
 $('#fields').innerHTML=''
 loading('Identificando las columnas…')
 try{
   const rows=[]
   await ticket.book.scan(idx,null,row=>{rows.push(row);return rows.length<32})
   if(job!==ticket||+$('#sheet').value!==idx)return
   if(!rows.length)throw Error('Esta hoja está vacía. Selecciona otra.')
   job.rows=rows
   const cfg=guess(rows,p)
   $('#fields').innerHTML=`<label class="field">Fila de encabezados<select id="headerRow">${rows.map((r,j)=>option(j,(j+1)+' · '+r.filter(Boolean).slice(0,4).join(' / ').slice(0,78),cfg.index)).join('')}</select></label><div id="choices"></div>`
   const choices=()=>{
    const row=rows[+$('#headerRow').value],fields=guess([row],p)
    const select=(key,cap)=>`<label class="field">${cap}<select id="col-${key}">${option(-1,key==='date'?'Solo '+p.prior+' o columna mensual':'Elegir columna',fields[key])}${row.map((v,i)=>v?option(i,v,fields[key]):'').join('')}</select></label>`
    $('#choices').innerHTML=`<div class="fields">${select('sku','Código de producto')}${select('qty','Cantidad neta')} </div>${select('date','Fecha o mes')}
    <small>Usa cantidades en la unidad de cada SKU e incluye devoluciones con signo negativo. Si el archivo tiene una columna por mes, elige ${p.prior}.</small><label id="confirmMonth" hidden><input type="checkbox" id="monthlyOnly"> La cantidad elegida corresponde solo a ${p.prior} de ${p.py}.</label>
    <button class="btn" data-action="read">Leer ventas de ${p.prior}</button>`
    loading('')
    $('#confirmMonth').hidden=+$('#col-date').value>=0
   }
   $('#headerRow').onchange=choices
   $('#choices').onchange=e=>{loading('');$('#confirmMonth').hidden=+$('#col-date').value>=0;if(e.target.id!=='monthlyOnly')$('#monthlyOnly').checked=false}
   choices()
 }catch(err){if(job===ticket)failed(err)}
}
async function importSelected(){
 const ticket=job, idx=+$('#sheet').value
 const index=+$('#headerRow').value,header=job.rows[index]
 const config={index,header,sku:+$('#col-sku').value,qty:+$('#col-qty').value,date:+$('#col-date').value}
 if(config.date<0&&!$('#monthlyOnly').checked)return failed(new Error('Elige la fecha o confirma que solo hay cantidades de '+p.prior+'.'))
 loading('Leyendo ventas de '+p.prior+'…')
 const controls=[...dialog.querySelectorAll('select,[data-action=read]')]
 controls.forEach(c=>c.disabled=true)
 try{
  const result=await readMonth(job.book,idx,config,snapshot.items,i=>{if(job===ticket)loading(num(i)+' filas revisadas…')},p)
  if(job!==ticket)return
  pending={history:result.history,source:ticket.name+' · '+ticket.book.names[idx]}
  const counts=summary(analyze(snapshot.items,state.settings,result.history,new Map(),p))
  $('#feedback').innerHTML=`<div class="accepted"><b>${num(result.history.size)} SKU con ventas de ${p.prior}</b><br>${num(result.matched)} de ${num(result.examined)} filas vinculadas. ${num(result.bad)} cantidades vacías o inválidas entre códigos conocidos. Sin dato para ${num(snapshot.items.length-result.history.size)} SKU. Se recalcularon ${num(counts.promo)} sugerencias.</div>`
  $('[data-action="applyImport"]').disabled=false
 }catch(err){if(job===ticket)failed(err)}
 finally{controls.forEach(c=>c.disabled=false)}
}
function applyImport(){
 if(!pending)return
 state.history=pending.history;state.source=pending.source;state.custom.clear()
 state.filters=emptyFilters()
 dialog.close();navigate('home')
 note(p.previous+' incorporado · '+num(state.history.size)+' SKU')
}
function saveCopy(){
 if(snapshot.demo){note('Primero abre tu propio corte.');return}
 const data={format:'rotia-1',snapshot,history:state.history?[...state.history]:null,rules:state.settings,discounts:[...state.custom]}
 download('Corte-privado-'+p.cut+'.json',new Blob([JSON.stringify(data)],{type:'application/json'}))
 note('Corte guardado con inventario, ventas y ajustes')
}
function activate({snapshot:next,history=null,custom=new Map(),settings={...defaults}}){
 const nextPeriod=period(next.cut)
 cancelRead()
 snapshot=next;stats=next.stats;p=nextPeriod
 Object.assign(state,{history,custom,settings,filters:emptyFilters(),source:history?'Corte privado':'',mode:'day'})
 dialog.close()
 navigate('home')
 if(!snapshot.demo)note(num(snapshot.items.length)+' productos · Corte del '+p.date)
}
function updatePanel(){
 cancelRead()
 const action=(key,ic,title,body)=>`<button class="task" data-action="${key}"><span>${icon(ic,23)}</span><div><b>${title}</b><small>${body}</small></div>${icon('caret-right',18)}</button>`
 modal('Actualizar datos',`<p>Abre un corte guardado o prepara uno nuevo con tus archivos. Guarda una copia antes de cambiar de corte o cerrar la pestaña.</p>
 ${action('openCut','file-arrow-up','Abrir mi corte','Recupera un archivo privado de Rotia (.json).')}
 ${action('excel','file-xls','Cargar Excel','Actualiza el inventario, los costos y las ventas del mes.')}
 ${snapshot.demo?'':action('import','chart-line-up',state.history?'Reemplazar histórico':'Cargar histórico','Compara el ritmo diario con '+p.prior+' de '+p.py+'.')+
 action('save','download-simple','Guardar corte privado','Descarga los datos, los criterios y las promociones ajustadas.')}
 <div id="feedback" aria-live="polite"></div>
 <small class="privacy">${icon('lock-simple',18)}Los archivos se procesan solo en este navegador. El corte contiene costos y ventas. Guárdalo en una ubicación privada.</small>
 ${snapshot.demo?'':'<div class="buttons"><button class="link" data-action="showDemo">Cerrar el corte y volver al ejemplo</button></div>'}`)
}
function openCut(){
 let input=$('#privateCut')
 if(!input){
   input=document.createElement('input')
   input.id='privateCut';input.type='file';input.accept='.json';input.hidden=true
   document.body.append(input)
 }
 input.value='';input.click()
}
async function loadPrivate(file){
 if(!file)return
 try{
  const result=readCut(await file.text())
  activate(result)
 }catch(err){
   updatePanel()
   failed(err)
 }
}
function excelPanel(){
 cancelRead()
 const now=new Date(),date=new Date(+now-now.getTimezoneOffset()*60000).toISOString().slice(0,10)
 const file=(id,text,req='')=>`<label class="field">${text}<input type="file" name="${id}" accept=".xls,.xlsx,.csv" ${req}></label>`
 modal('Cargar Excel',`<form id="workbooks"><p>Selecciona el inventario y uno o ambos reportes de ventas. Se leerá la primera hoja, desde el día 1 hasta la fecha de corte.</p>
 ${file('inventory','Inventario general','required')}
 <label class="field">Fecha de corte<input name="cut" type="date" min="2000-01-01" max="2099-12-31" required value="${snapshot.demo?date:p.cut}"></label>
 ${file('report','ReporteGeneral')}${file('dynamic','Dinámica de ventas')}
 <small>Los reportes deben corresponder a ventas distintas y usar la misma moneda. Para comparar con el mes anterior, añade el histórico después de cargar este corte.</small>
 <div id="feedback" aria-live="polite"></div>
 <div class="buttons"><button type="button" class="link" data-action="update">Volver</button><button type="submit" class="btn primary">${icon('arrows-clockwise',17)}Actualizar panel</button></div></form>`,'rules')
 const f=$('#workbooks').elements
 f.inventory.onchange=()=>{
   const date=f.inventory.files[0]?.name.match(/\b(\d{1,2})[ ._-](\d{1,2})[ ._-](20\d\d)\b/)
   if(!date)return
   const cut=date[3]+'-'+date[2].padStart(2,'0')+'-'+date[1].padStart(2,'0')
   try{period(cut);f.cut.value=cut}catch{}
 }
}
async function loadWorkbooks(form){
 cancelRead()
 const ticket=job={controller:new AbortController()}
 const f=form.elements
 const files=Object.fromEntries(['inventory','report','dynamic'].map(key=>[key,f[key].files[0]]))
 const controls=[...form.querySelectorAll('input,button[type=submit]')]
 controls.forEach(el=>el.disabled=true)
 try{
   const next=await combine(files,f.cut.value,ticket.controller.signal,msg=>{
     if(job===ticket)$('#feedback').textContent=msg
   })
   if(job===ticket)activate({snapshot:next,settings:state.settings})
 }catch(err){if(job===ticket)failed(err)}
 finally{controls.forEach(el=>el.disabled=false)}
}

const actions={
  update:updatePanel,excel:excelPanel,openCut,save:saveCopy,showDemo:()=>activate({snapshot:example()}),decline:()=>navigate('products',{type:'decline'}),
  close:()=>dialog.close(),
  import:importPanel,filters:filterPanel,rules:()=>rulesPanel(),defaults:()=>rulesPanel(defaults),
  reset:()=>{dialog.close();state.filters=emptyFilters();resetList();draw()},
  export:exportTable,
  choose:()=>{const el=$('#file');el.value='';el.click()},
  missing:()=>{dialog.close();state.filters=emptyFilters();navigate('products',{type:'missing'})},audit:showAudit,read:importSelected,applyImport:applyImport,removeHistory:()=>{state.history=null;state.source='';state.custom.clear();state.filters=emptyFilters();dialog.close();navigate('home')},
  low:()=>navigate('products',{type:'slow'}),
  sales:()=>{navigate('products');state.sort='sold';state.order=-1;drawTable()},
  clearSearch:()=>{state.search='';$('#search').value='';drawTable();$('#search').focus()}
}
document.addEventListener('click',e=>{
  const btn=e.target.closest('button, tr[data-brand], tr[data-detail]')
  if(!btn||btn.disabled)return
  const d=btn.dataset
  if(d.nav)navigate(d.nav,{type:''})
  if(d.type!=null){state.filters.type=d.type;resetList();draw()}
  if(d.action)actions[d.action]()
  if(d.brand)navigate('products',{brand:d.brand})
  if(d.detail!=null)detail(+d.detail)
  if(d.sort){
    state.order=state.sort===d.sort?-state.order:1
    state.sort=d.sort;state.page=1;drawTable()
    $('[data-sort="'+d.sort+'"]').focus({preventScroll:true})
  }
  if(d.page){state.page+=Number(d.page);drawTable();$('.results').scrollIntoView({block:'start'})}
  if(d.clear){state.filters[d.clear]='';resetList();draw()}
})
dialog.addEventListener('click',e=>{
  if(e.target!==dialog)return
  const r=dialog.getBoundingClientRect()
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()
})
document.addEventListener('input',e=>{
  if(e.target.id==='search'){state.search=e.target.value;state.page=1;drawTable()}
  if(e.target.id==='discount')simulate()
})
document.addEventListener('change',e=>{
  if(e.target.id==='privateCut')loadPrivate(e.target.files[0])
  if(e.target.id==='file')loadFile(e.target.files[0])
  if(e.target.id==='sheet')chooseSheet()
  if(e.target.id==='chartmode'){state.mode=e.target.value;draw();$('#chartmode').focus({preventScroll:true})}
})
document.addEventListener('submit',e=>{
  e.preventDefault()
  const form=e.target
  if(form.id==='workbooks'){loadWorkbooks(form);return}
  if(form.id==='rules'){
    state.settings=Object.fromEntries([...new FormData(form)].map(([k,v])=>[k,Number(v)]));state.custom.clear()
    note('Criterios actualizados')
  }
  if(form.id==='filters')state.filters=Object.fromEntries(new FormData(form))
  if(form.id==='adjust'){
    if($('#adjust button.primary').disabled)return
    state.custom.set(all[form.dataset.i].sku,+$('#discount').value);note('Promoción actualizada para esta sesión')
  }else resetList()
  dialog.close();draw()
})
const initial=document.getElementById('initialCut')
if(initial)activate(readCut(initial.textContent))
else draw()
