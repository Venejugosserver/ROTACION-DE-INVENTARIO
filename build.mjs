import {build} from 'esbuild'
import {readFileSync as file,writeFileSync} from 'node:fs'
const assets='node_modules/'
const b64=path=>file(path).toString('base64')
const icons='squares-four package tag storefront gear-six upload-simple download-simple sliders-horizontal calendar-blank caret-down caret-right caret-left arrow-right arrow-up-right arrow-down-right arrows-clockwise trend-down shopping-bag cart shopping-cart chart-bar chart-line chart-line-up question info x magnifying-glass check check-circle warning warning-circle funnel-simple file-xls file-csv file-arrow-up arrow-left trash arrows-down-up arrow-up arrow-down seal-percent percent push-pin bookmark-simple stack dots-three caret-up lock-simple target list-checks cloud-arrow-up boxes cube barcode lighter cookie basket fish wine handbag coffee bean bowl-food drop milk carton seal-warning thermometer-cold'.split(' ').filter(x=>!['cart','boxes','bean','milk','carton','lighter'].includes(x))
const library={}
for(const n of icons)library[n]=file(assets+'@phosphor-icons/core/assets/regular/'+n+'.svg','utf8').replace(/^.*?<svg[^>]*>/,'').replace(/<\/svg>.*/,'')
const css=file('style.css','utf8').replaceAll(/FONT\((.*?)\)/g,(_,name)=>'url(data:font/woff2;base64,'+b64(assets+'@fontsource-variable/'+name+'/files/'+name+'-latin-wght-normal.woff2')+') format("woff2")')
const js=(await build({entryPoints:['app.mjs'],bundle:true,format:'iife',write:false,minify:true,target:'es2021',
  define:{ICON_LIBRARY:JSON.stringify(library)}})).outputFiles[0].text
const licenses=['@fontsource-variable/dm-sans','@fontsource-variable/plus-jakarta-sans','@phosphor-icons/core','papaparse','@e965/xlsx'].map(p=>p+'\n'+file(assets+p+'/LICENSE','utf8')).join('\n')
const html=`<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; img-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'; object-src 'none'">
<meta name="color-scheme" content="light"><meta name="theme-color" content="#6545df">
<title>Rotia · Rotación de inventario</title>
<link rel="icon" href="data:,">
<style>${css}</style></head>
<body><a href="#main" class="skip">Saltar al contenido</a><header id="header"></header><main id="main" tabindex="-1"></main>
<dialog id="dialog" aria-labelledby="modalHeading"></dialog>
<div id="toast" role="status" hidden></div>
<noscript>Activa JavaScript para consultar las ventas y las promociones.</noscript>
<script id="engine">${js.replace(/<\/script/gi,'<\\/script')}</script>
<!-- ${licenses.replace(/\r/g,'').replace(/[ \t]+$/gm,'').replaceAll('--','- -')} -->
</body></html>`
writeFileSync('index.html',html)
