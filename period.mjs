const months='enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre'.split(' ')
const english='january february march april may june july august september october november december'.split(' ')
const cap=x=>x[0].toUpperCase()+x.slice(1)
const pad=n=>String(n).padStart(2,'0')
export function period(cut){
  if(typeof cut!=='string'||!/^20\d\d-\d\d-\d\d$/.test(cut)||!Number.isFinite(Date.parse(cut))||new Date(cut).toISOString().slice(0,10)!==cut)throw Error('Selecciona una fecha de corte válida.')
  const [year,month,day]=cut.split('-').map(Number)
  const prev=new Date(Date.UTC(year,month-1,0)),prevDays=prev.getUTCDate(),py=prev.getUTCFullYear(),pm=prev.getUTCMonth()+1
  const now=months[month-1],prior=months[pm-1]
  return {cut,day,month,year,prevDays,py,pm,now,prior,current:cap(now),previous:cap(prior),short:now.slice(0,3),priorShort:prior.slice(0,3),
    date:pad(day)+'/'+pad(month)+'/'+year}
}
export function dateParts(value){
  const s=String(value??'').trim()
  if(/^\d{5}(?:\.\d+)?$/.test(s)){
    const d=new Date(Date.UTC(1899,11,30)+Math.floor(+s)*86400000)
    return [d.getUTCFullYear(),d.getUTCMonth()+1,d.getUTCDate()]
  }
  const m=s.match(/^(\d{1,4})[./ -](\d\d?)[./ -](\d{2,4})(?=$|\s|T)/)
  if(!m)return []
  const [y,mo,d]=m[1].length===4?[+m[1],+m[2],+m[3]]:[m[3].length===2?2000+(+m[3]):+m[3],+m[2],+m[1]]
  if(y<1900||mo<1||mo>12||d<1||d>new Date(Date.UTC(y,mo,0)).getUTCDate())return []
  return [y,mo,d]
}
export function previousMonth(value,p){
  const s=String(value??'').trim().toLowerCase()
  const [year,month]=dateParts(s)
  if(year)return year===p.py&&month===p.pm
  const names=[p.prior,p.priorShort,english[p.pm-1],english[p.pm-1].slice(0,3),String(p.pm),pad(p.pm)]
  const parts=s.replace(/\.$/,'').split(/[- /.]+/)
  if(parts.length===1)return names.includes(s)||s===String(p.py)+pad(p.pm)||s===pad(p.pm)+String(p.py)
  if(parts.length===2)return (names.includes(parts[0])&&[String(p.py),String(p.py).slice(2)].includes(parts[1]))||(parts[0]===String(p.py)&&names.includes(parts[1]))
  return parts.length===3&&names.includes(parts[1])&&(+parts[0]===p.py||+parts[2]===p.py)
}
export function packSize(item){
  if(item.unit!=='BULTO')return 1
  return Number(item.name.match(/\b(\d+)\s*[xX×]\s*\d/)?.[1])||null
}
