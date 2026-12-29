const icons=ICON_LIBRARY
export const icon=(name,size=18)=>`<svg width="${size}" height="${size}" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">${icons[name]}</svg>`
export const esc=x=>String(x??'').replace(/[<>"'&]/g,c=>({'<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','&':'&amp;'}[c]))
export const $=s=>document.querySelector(s)
const nf=new Intl.NumberFormat('es-CO')
export const num=n=>n==null?'—':nf.format(n)
export const dec=(n,d=2)=>n==null?'—':n.toLocaleString('es-CO',{minimumFractionDigits:d,maximumFractionDigits:d})
export const times=n=>n==null?'—':dec(n,n>0&&n<.1?3:2)+'×'
export const coverage=n=>n==null?'—':n===Infinity?'Sin ventas':num(Math.ceil(n))+' días'
export const money=n=>n==null?'—':'$'+dec(n)
export const delta=x=>x==null?'—':`<span class="delta ${x>0?'up':x<0?'down':'flat'}">${x!==0?icon(x>0?'arrow-up-right':'arrow-down-right',15):''}${x<0?'−':x>0?'+':''}${dec(Math.abs(x),1)}%</span>`
export const option=(value,text,selected)=>`<option value="${esc(value)}" ${selected===value?'selected':''}>${esc(text)}</option>`
export const logo=`<svg width="35" height="36" viewBox="0 0 36 36" aria-hidden="true"><path fill="#9277FF" d="M1 14 16.3 5.4a3.6 3.6 0 0 1 3.4 0L35 14v7L18 11.6 1 21z" transform="translate(0 -3)"/><path fill="#6D4CEB" d="m1 19 17-9.4L35 19v7l-17-9.4L1 26Z"/><path fill="#5133CE" d="m1 27 17-9.5L35 27l-6.2 3.5L18 24l-10.8 6.5Z"/><path fill="#8165F9" d="m10 32 8-4.9 8 4.9-6.3 3.4a3.6 3.6 0 0 1-3.4 0Z"/></svg>`
