export const defs=''
export function thumbnail(r,icon){
 const [ic,palette]=/BEBIDAS/.test(r.cat)?['wine','blue']:/HIGIENE|CUIDADO/.test(r.cat)?['drop','mint']:/REFRIGER|CONGEL/.test(r.cat)?['thermometer-cold','blue']:/SNACK|CONFITE|Confite/.test(r.cat)?['cookie','gold']:/VIVERES|Nutricion|Culinarios/.test(r.cat)?['bowl-food','mint']:['package','purple']
 return `<span class="thumb ${palette}">${icon(ic)}</span>`
}
export const priceTag=`<svg viewBox="0 0 160 148" aria-hidden="true" class="priceArt">
  <defs>
   <linearGradient id="tagbg" x1="0" y1="0" x2="1" y2="0.85"><stop stop-color="#f8f6ff"/><stop offset=".32" stop-color="#dbd0ff"/><stop offset=".8" stop-color="#a694fa"/><stop offset="1" stop-color="#8f76ee"/></linearGradient>
   <linearGradient id="side" x1="0" y1=".1" x2=".8" y2="1"><stop stop-color="#e7dfff"/><stop offset=".6" stop-color="#997feb"/><stop offset=".7" stop-color="#c1abff"/><stop offset="1" stop-color="#8a6ce7"/></linearGradient>
   <linearGradient id="cord"><stop stop-color="#8f7cf4"/><stop offset=".5" stop-color="#dcd5ff"/><stop offset="1" stop-color="#9375ec"/></linearGradient>
   <path id="tagpath" fill-rule="evenodd" d="M17 60Q13 54 20 49L72 14Q76 11 82 12L119 18Q126 19 127 26L132 60Q133 66 127 71L76 109Q68 115 61 108Z M106 28a9 9 0 1 0 .1 0Z"/>
  </defs>
  <g transform="translate(2 20) rotate(-8 80 74)">
   <use href="#tagpath" transform="translate(3 6)" fill="#5236c9" opacity=".65"/>
   <use href="#tagpath" transform="translate(3 4)" fill="url(#side)" stroke="url(#side)" stroke-width="4"/>
   <use href="#tagpath" fill="url(#tagbg)" stroke="#d7ccff" stroke-width="1.3"/>
   <g transform="rotate(-35 73 62)" fill="none" stroke-width="7" stroke-linecap="round">
    <g stroke="#e8ddff" transform="translate(0 1.6)"><path d="M58 81l30-38"/><circle cx="58" cy="50" r="7"/><circle cx="88" cy="74" r="7"/></g>
    <g stroke="#7655db"><path d="M58 81l30-38"/><circle cx="58" cy="50" r="7"/><circle cx="88" cy="74" r="7"/></g>
   </g>
   <path d="M104 39 C112 -3 140 -14 176 -23 M109 37 C132 6 152 6 180 -30" fill="none" stroke="url(#cord)" stroke-width="3.4" stroke-linecap="round"/>
  </g></svg>`
