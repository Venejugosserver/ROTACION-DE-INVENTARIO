import {read,utils} from '@e965/xlsx'
import {previousMonth,packSize} from './period.mjs'
import Papa from 'papaparse'
import {norm} from './model.mjs'
const invalid=msg=>{throw new Error(msg)}
export const label=s=>norm(s).replace(/[^a-z0-9]/g,'')
const aliases={
  sku:['codproducto','codigo','sku','alterno','codigoproducto','codprod','referencia','codigoarticulo','codarticulo','codigodeproducto','etiquetasdefila','codalternoproducto','item'],
  qty:['cantidadenunidadinventario','ventaneta','unidadesvendidas','ventasuds','cantidadneta','ventasnetas','cantidad','unidades','venta','ventas','suma decantidadenunidadinventario'.replace(' ','')],
  date:['fechafactura','fecha','fechafact','mes','periodo','mesfactura','fechaventa','fechadedocumento']
}
export function guess(rows,p){
 let best={score:-1}
 rows.forEach((row,index)=>{
   const cells=row.map(label),result={index,header:row}
   for(const [key,names] of Object.entries(aliases)){
     result[key]=-1
     for(const name of names){const c=cells.indexOf(name);if(c>=0){result[key]=c;break}}
   }
   const monthly=row.findIndex(x=>previousMonth(x,p))
   if(result.date===-1&&monthly>=0)result.qty=monthly
   const score=(result.sku!==-1?6:0)+(result.qty!==-1?4:0)+(result.date!==-1?2:0)+Math.min(1,cells.filter(Boolean).length/6)
   if(score>best.score)best={...result,score}
 })
 return best
}
// Read the ZIP directory first. Decompress only the requested XML stream,
// including for annual workbooks too large to keep as a single XML document.
async function zip(file){
 const view=async(i,n)=>new DataView(await file.slice(i,i+n).arrayBuffer())
 const tail=await view(Math.max(0,file.size-65557),65557)
 let pos=tail.byteLength-22
 while(pos>=0&&tail.getUint32(pos,true)!==0x06054b50)pos--
 if(pos<0)invalid('No se puede abrir el libro. Selecciona un XLSX sin contraseña.')
 const len=tail.getUint32(pos+12,true),start=tail.getUint32(pos+16,true)
 if(len>12e6||start+len>file.size)invalid('Este tipo de libro no es compatible.')
 const dir=await view(start,len),entries=new Map(),decoder=new TextDecoder()
 for(let p=0;p<len;){
   const n=dir.getUint16(p+28,true),extra=dir.getUint16(p+30,true),comment=dir.getUint16(p+32,true)
   const name=decoder.decode(new Uint8Array(dir.buffer,p+46,n))
   entries.set(name,{pos:dir.getUint32(p+42,true),size:dir.getUint32(p+20,true),method:dir.getUint16(p+10,true)})
   p+=46+n+extra+comment
 }
 async function stream(path){
   const entry=entries.get(path)
   if(!entry)invalid('No se encontró la hoja seleccionada.')
   const {pos,size,method}=entry,h=await view(pos,30)
   const offset=pos+30+h.getUint16(26,true)+h.getUint16(28,true)
   let reader=file.slice(offset,offset+size).stream()
   if(method===8)reader=reader.pipeThrough(new DecompressionStream('deflate-raw'))
   else if(method!==0)invalid('El tipo de compresión de este libro no es compatible.')
   return reader.pipeThrough(new TextDecoderStream()).getReader()
 }
 async function doc(path){
   const reader=await stream(path)
   let buffer=''
   while(true){
     const {done,value}=await reader.read()
     if(done)break
     buffer+=value
     if(buffer.length>4e6)invalid('La estructura del libro es demasiado grande.')
   }
   return new DOMParser().parseFromString(buffer,'application/xml')
 }
 async function scan(path,tag,fn,signal){
   const rd=await stream(path)
   const ends=new RegExp('</(?:[\\w]+:)?'+tag+'>','g')
   let carry='',i=0
   try{
    while(true){
      if(signal?.aborted)throw new Error('Lectura cancelada.')
      const {value,done}=await rd.read()
      if(done)break
      const data=carry+value
      let p=0,m
      ends.lastIndex=0
      while((m=ends.exec(data))){
        if(fn(data.slice(p,m.index),i++)===false)return
        p=ends.lastIndex
      }
      carry=data.slice(p)
      if(carry.length>16e6)invalid('No se pudo interpretar el formato de la hoja.')
    }
   }finally{await rd.cancel().catch(()=>{})}
 }
 return {doc,scan,entries}
}
const decode=s=>s.replace(/&(lt|gt|amp|quot|apos|#\d+|#x[0-9a-f]+);/gi,(_,e)=>e[0]==='#'?String.fromCodePoint(e[1]==='x'?parseInt(e.slice(2),16):+e.slice(1)):({lt:'<',gt:'>',amp:'&',quot:'"',apos:"'"})[e])
const texts=s=>decode([...s.matchAll(/<(?:\w+:)?t(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?t>/g)].map(m=>m[1]).join(''))
function parseRow(xml,shared,fields){
 const row=[]
 const cells=/<(?:\w+:)?c\s([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/g
 for(const m of xml.matchAll(cells)){
   if(!m[2])continue
   const letter=m[1].match(/\br="([A-Z]+)/)?.[1]
   if(!letter)continue
   let c=0
   for(const char of letter)c=c*26+char.charCodeAt(0)-64
   c--
   if(fields&&!fields.has(c))continue
   const type=m[1].match(/\bt="(\w+)"/)?.[1]
   const raw=m[2].match(/<(?:\w+:)?v(?:\s[^>]*)?>([^<]*)</)?.[1]??''
   row[c]=type==='s'?shared[+raw]:type==='inlineStr'?texts(m[2]):decode(raw)
 }
 return row
}
const tags=(el,n)=>[...el.getElementsByTagNameNS('*',n)]
export async function openBook(file,signal){
 if(/\.csv$/i.test(file.name)){
   const raw=await file.text(),res=Papa.parse(raw,{skipEmptyLines:'greedy'})
   if(res.errors.length)invalid('No se pudieron leer las columnas del CSV. Revisa los separadores.')
   return {names:['CSV'],scan:async(index,fields,fn)=>{for(const [i,row] of res.data.entries()){if(fn(row,i)===false)return}}}
 }
 if(/\.xls$/i.test(file.name)){
   const workbook=read(await file.arrayBuffer(),{type:'array',cellFormula:false,cellHTML:false,cellText:false})
   if(workbook.Workbook?.WBProps?.date1904)invalid('Este libro usa el calendario de 1904. Selecciona un libro con fechas estándar de Excel.')
   const names=workbook.SheetNames
   let tab,rows
   return {names,scan:async(index,fields,fn)=>{
     if(tab!==index){
       rows=utils.sheet_to_json(workbook.Sheets[names[index]],{header:1,raw:true,blankrows:false})
       tab=index
     }
     for(const [i,row] of rows.entries()){
       if(signal?.aborted)invalid('Lectura cancelada.')
       if(fn(row,i)===false)return
     }
   }}
 }
 if(!/\.xlsx$/i.test(file.name))invalid('Usa un archivo .xls, .xlsx o .csv.')
 const z=await zip(file)
 const main=await z.doc('xl/workbook.xml'),rel=await z.doc('xl/_rels/workbook.xml.rels')
 if(['1','true'].includes(tags(main,'workbookPr')[0]?.getAttribute('date1904')))invalid('El libro usa el calendario de 1904. Selecciona un libro con fechas estándar de Excel.')
 const sheets=tags(main,'sheet').map(el=>{
   const id=el.getAttribute('r:id')||el.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id')
   const path=tags(rel,'Relationship').find(e=>e.getAttribute('Id')===id)?.getAttribute('Target')
   return {name:el.getAttribute('name'),path:path?.startsWith('/')?path.slice(1):'xl/'+path}
 }).filter(s=>z.entries.has(s.path)&&s.path.includes('worksheets/'))
 if(!sheets.length)invalid('No se encontraron hojas con datos.')
 const shared=[]
 if(z.entries.has('xl/sharedStrings.xml'))await z.scan('xl/sharedStrings.xml','si',xml=>{shared.push(texts(xml))},signal)
 return {names:sheets.map(s=>s.name),scan:(i,fields,fn)=>z.scan(sheets[i].path,'row',(xml,j)=>fn(parseRow(xml,shared,fields),j),signal)}
}
export function amount(x){
 let s=String(x??'').trim().replace(/\s/g,'')
 if(!s)return null
 if(s.includes(',')&&s.includes('.'))s=s.lastIndexOf(',')>s.lastIndexOf('.')?s.replaceAll('.',''):s.replaceAll(',','')
 const n=Number(s.replace(',','.'))
 return Number.isFinite(n)?n:null
}
export async function readMonth(book,index,config,items,progress,p){
 const {sku,qty,date,header}=config
 if(sku<0||qty<0||sku===qty||date===sku||date===qty)invalid('Selecciona columnas diferentes para código, cantidad y fecha.')
 const allowed=new Map(items.map(i=>[i.sku,i]))
 const acc=new Map()
 let examined=0,matched=0,bad=0
 const inventoryField=label(header[qty]).includes('cantidadenunidadinventario')
 await book.scan(index,new Set([sku,qty,date]),(row,i)=>{
   if(i<=config.index)return
   if(i%5000===0)progress(i)
   const key=String(row[sku]??'').trim().toUpperCase()
   if(!key||date>=0&&!previousMonth(row[date],p))return
   examined++
   if(!allowed.has(key))return
   let n=amount(row[qty])
   if(n==null){bad++;return}
   if(inventoryField){const pack=packSize(allowed.get(key));if(!pack){bad++;return};n/=pack}
   matched++
   acc.set(key,(acc.get(key)||0)+n)
 })
 if(!matched)invalid(!examined?'No se encontraron filas de '+p.prior+' de '+p.py+'. Verifica la hoja y la fecha.':'No se encontraron códigos y cantidades válidos. Verifica las columnas seleccionadas.')
 const history=new Map([...acc].map(([key,v])=>[key,Math.round(v*1e5)/1e5]))
 return {history,matched,bad,examined}
}
export function csv(rows){
 return '\ufeff'+Papa.unparse(rows.map(r=>r.map(v=>typeof v==='number'?String(v).replace('.',','):v)),{delimiter:';',escapeFormulae:/^\s*(?:[=+@]|-(?!\d+(?:,\d+)?$))|^[\t\r]/})
}
