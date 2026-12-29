import {sum} from './model.mjs'
import {$,esc,num,icon,times,money} from './ui.mjs'
const keyColor=['#6c4df1','#21b5aa']
function axis(max){
  const step=Math.max(max/4,1),base=10**Math.floor(Math.log10(step))
  return 4*base*([1,1.25,1.5,2,2.5,3,4,5,6,7.5,8,10].find(n=>n*base>=step&&Number.isInteger(n*base))||10)
}
const fmt=n=>n>=1e6?num(+(n/1e6).toFixed(2))+' M':n>=10000?num(+(n/1000).toFixed(1))+' k':num(n)
function curve(points){
  const path=points.map(([x,y],j)=>{
    if(!j)return 'M'+x+' '+y
    const [a,b]=points[j-1],prev=points[j-2]?.[1]??b,next=points[j+1]?.[1]??y
    const slope=(f,g,h)=>(g-f)*(h-g)>0?Math.sign(h-f)*Math.min(Math.abs(h-f)/2,Math.abs(h-g),Math.abs(g-f)):0
    return `C${a+(x-a)/3} ${b+slope(prev,b,y)/3} ${x-(x-a)/3} ${y-slope(b,y,next)/3} ${x} ${y}`
  })
  return path.join(' ')
}
export function chartMarkup(rows,brands,mode,p){
 const ranked=brands.filter(r=>r.rot!=null).slice(0,5)
 const cap=ranked.length?Math.max(.001,ranked.at(-1).rot*1.08):1
 return `<div class="charts">
 <section class="panel sales"><div class="panelhead"><h2>Evolución de ventas</h2>
 <label class="chartmode"><select aria-label="Tipo de gráfico" id="chartmode"><option value="day" ${mode==='day'?'selected':''}>Por día</option><option value="cum" ${mode==='cum'?'selected':''}>Acumulado</option></select>${icon('caret-down',14)}</label></div>
 <div class="chartsub"><span>Ventas netas ($)</span><div class="legend"><span><i style="--ink:#6c4df1"></i>${mode==='day'?p.current:'Acumulado'}</span><span><i style="--ink:#21b5aa" class="dashed"></i>${mode==='day'?'Media de 7 días':'Ritmo uniforme'}</span></div></div>
 <div id="plot" tabindex="0" role="group" aria-label="Ventas por día. Recorre los valores con las flechas."></div></section>
 <section class="panel ranking"><div class="panelhead"><h2>Marcas con menor rotación</h2><button class="link" data-nav="brands">Ver todas ${icon('arrow-right',16)}</button></div>
 <div class="chartsub">Mediana estimada por marca · ${p.current}</div>
 <div class="bars">${ranked.map(b=>`<button class="bar" data-brand="${esc(b.name)}" title="Ver productos de ${esc(b.name)} · ${b.eligible} SKU con rotación"><span>${esc(b.name)}</span><i><b style="width:${100*b.rot/cap}%"></b></i><strong>${times(b.rot)}</strong></button>`).join('')||'<p class="muted">No hay rotaciones calculables para estos filtros.</p>'}</div></section>
 </div>`
}
let observer
export function paintChart(rows,mode,p){
 observer?.disconnect()
 const el=$('#plot')
 if(!el||!rows.length)return
 const daily=true
 const vals=Array.from({length:p.day},(_,j)=>sum(rows.map(r=>r.daily[j])))
 const list=vals.map((val,j)=>{
  const segment=vals.slice(Math.max(0,j-6),j+1)
  return {name:(j+1)+' de '+p.now,values:mode==='day'?[val,sum(segment)/segment.length]:[sum(vals.slice(0,j+1)),sum(vals)*(j+1)/p.day]}
 })
 const min=Math.min(0,...list.flatMap(g=>g.values))
 const floor=min<0?-axis(-min):0
 const max=axis(Math.max(...list.flatMap(g=>g.values))-floor)
 const origin=-floor/max<.05?0:floor
   const render=()=>{
    const w=el.clientWidth,h=el.clientHeight
    if(!w)return
    const left=16+Math.max(...Array.from({length:5},(_,i)=>fmt(origin+i*max/4).length))*7
    const width=w-left-(daily?13:2),base=h-27
    const gap=width/Math.max(1,list.length-(daily?1:0))
    const y=n=>base-(base-9)*(n-floor)/max, x=j=>left+gap*(j+(daily?0:.5))
    const lines=Array.from({length:5},(_,j)=>{
      const v=origin+j*max/4
      return `<text x="${left-9}" text-anchor="end" y="${y(v)+4}">${fmt(v)}</text><path d="M${left} ${y(v)}h${width}" stroke="#e4e6f0" stroke-dasharray="${j?'4 4':'0'}"/>`
    }).join('')
    const labels=list.map((r,j)=>{
      const step=w<450?7:5
      if(daily&&j&&j!==list.length-1&&((j+1)%step!==0||j>list.length-4))return ''
      const limit=Math.max(3,Math.floor(gap/7))
      const label=daily?String(j+1).padStart(2,'0'):r.name.length>limit?r.name.slice(0,limit-1)+'…':r.name
      return `<text x="${x(j)}" y="${h-4}" text-anchor="middle">${esc(label)}</text>`
    }).join('')
    const draw=l=>{
      const pts=list.flatMap((r,j)=>r.values[l]!=null?[[x(j),y(r.values[l])]]:[])
      if(!pts.length)return ''
      if(pts.length===1)return `<circle cx="${pts[0][0]}" cy="${pts[0][1]}" r="4" fill="${keyColor[l]}"/>`
      const d=curve(pts)
      return `${!l?`<path d="${d}L${pts.at(-1)[0]} ${base}H${left}Z" fill="url(#under)"/>`:''}<path d="${d}" stroke="${keyColor[l]}" stroke-width="${l?2.45:3}" stroke-dasharray="${l?'6 6':'0'}" stroke-linecap="round" fill="none"/>`
    }
    const bar=Math.min(38,gap*.31)
    const series=daily?draw(1)+draw(0):list.map((r,j)=>r.values.map((v,l)=>v==null?'':`<rect x="${x(j)+(l?1:-1-bar)}" y="${y(v)}" width="${bar}" height="${base-y(v)}" rx="3" fill="${keyColor[l]}"/>`).join('')).join('')
    el.innerHTML=`<svg width="${w}" height="${h}" aria-hidden="true"><defs><linearGradient id="under" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#8468ff" stop-opacity=".24"/><stop offset="1" stop-color="#8468ff" stop-opacity=".015"/></linearGradient></defs>${lines}${labels}${series}<g id="guide"></g></svg><div class="tip" hidden aria-live="polite"></div>`
    const tip=el.querySelector('.tip'),guide=$('#guide')
    let idx=0
    function show(i){
      idx=Math.max(0,Math.min(list.length-1,i))
      const item=list[idx],cx=x(idx)
      tip.hidden=false
      tip.innerHTML=`<b>${esc(item.name)}</b>`+item.values.map((v,l)=>`<div><span style="background:${keyColor[l]}"></span>${(mode==='day'?['Neto','Media 7 d']:['Acum.','Uniforme'])[l]} <strong>${money(v)}</strong></div>`).join('')
      tip.style.left=Math.max(0,Math.min(w-tip.offsetWidth,cx>w/2?cx-tip.offsetWidth-12:cx+12))+'px'
      guide.innerHTML=`<path d="M${cx} 5V${base}" stroke="#a9abba" stroke-dasharray="3 4"/>`+(daily?item.values.map((v,l)=>v==null?'':`<circle r="5" cx="${cx}" cy="${y(v)}" fill="${keyColor[l]}" stroke="white" stroke-width="2"/>`).join(''):'')
    }
    el.onpointermove=el.onpointerdown=e=>show(Math.round((e.clientX-el.getBoundingClientRect().left-left)/gap-(daily?0:.5)))
    el.onpointerleave=el.onblur=()=>{tip.hidden=true;guide.innerHTML=''}
    el.onfocus=()=>show(idx)
    el.onkeydown=e=>{
      if(['ArrowRight','ArrowLeft'].includes(e.key)){e.preventDefault();show(idx+(e.key==='ArrowRight'?1:-1))}
      if(e.key==='Escape')el.blur()
    }
  }
  observer=new ResizeObserver(render);observer.observe(el)
  render()
}
