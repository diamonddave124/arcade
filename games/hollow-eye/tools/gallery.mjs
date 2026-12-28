// Lossless positioning of the original browser captures. Requires ImageMagick 6.
import {execFileSync as run} from 'node:child_process'
import fs from 'node:fs'
import {COMBOS} from '../src/combos.js'
const dest='shots/gallery'
fs.mkdirSync(dest,{recursive:true})
const A=process.env.LATO || '/usr/share/fonts/truetype/artifacts/lato/Lato_700Bold.ttf'
const B=process.env.GARAMOND || '/usr/share/fonts/truetype/artifacts/cormorant-garamond/CormorantGaramond_700Bold.ttf'
const buttons={light:'Attack',heavy:'Heavy',dodge:'Dodge',parry:'Parry',overdrive:'Overdrive',rift:'Rift',grasp:'Grasp',crescent:'Crescent'}
const white='#f6efdf',gold='#e8bb79',muted='#b3aba5'
const names=[]
let args
function canvas(w,h){args=['-size',w+'x'+h,'xc:#121114','-gravity','NorthWest']}
function label(x,y,size,text,fill=white,font=A){args.push('-font',font,'-pointsize',String(size),'-fill',fill,'-annotate','+'+x+'+'+y,text)}
function pic(path,x,y,w){args.push('(',path); if(w)args.push('-resize',w+'x');args.push(')','-geometry','+'+x+'+'+y,'-composite')}
function save(file){run('convert',[...args,'-sampling-factor','4:4:4','-quality','92',file])}
const rows=new Map()
for(let sky=0;sky<2;sky++)for(let build of ['before20','release']){
 for(let line of fs.readFileSync('shots/'+build+'/'+sky+'.csv','utf8').trim().split(/\r?\n/).slice(1)){
  let [id,v,peak]=line.split(',')
  rows.set([id,v,sky,build].join(),{file:'shots/'+build+'/'+sky+'-'+id.replace('>','_')+'-'+v+'.jpg', pct:(+peak).toFixed(1)+'%'})
 }
}
const items=Object.entries(COMBOS)
for(let [i,[id,name]] of items.entries()){
 const number=('0'+(i+1)).slice(-2),file=number+'-'+name.toLowerCase().replace(/ +/g,'-')+'.jpg'
 names.push([file,name])
 if(process.env.BONUS || process.env.ONLY && !process.env.ONLY.split(',').includes(number))continue
 canvas(1552,2526)
 label(32,22,19,'T H E   H O L L O W   E Y E      /      '+number+'   OF   35',gold)
 label(29,46,64,name,white,B)
 label(790,73,27,id.split('>').map(k=>buttons[k]).join('   then   '),gold)
 for(let sky=0;sky<2;sky++)for(let v=0;v<3;v++){
  let y=137+386*(v+sky*3)+(sky?12:0)
  for(let side=0;side<2;side++){
   let x=32+752*side
   const {file,pct}=rows.get([id,v,sky,side?'release':'before20'].join())
   label(x,y,20,(side?'AFTER':'BEFORE')+'     /     '+(sky?'BRIGHT':'DARK')+'     /     '+['I','II','III'][v],side?gold:muted)
   label(x+650,y,20,pct,side?white:muted)
   pic(file,x,y+34)
  }
 }
 label(32,2474,21,'Each side shows its own peak. The percentage measures how much of the frame changed when the effect was visible.',muted)
 save(dest+'/'+file)
 console.log(file)
}
if(process.env.ONLY)process.exit()
const specials=[
  ['star','Falling Star',[[27,'Cuts'],[57,'Rise'],[83,'Landing']]],
  ['shatter','Shatter',[[4,'Contact'],[13,'Burst'],[27,'Fragments']]]
]
function extra(title,subtitle,rows){
 const num=names.length+1,file=num+'-'+title.toLowerCase().replace(/ +/g,'-')+'.jpg'
 names.push([file,title])
 canvas(1552,192+386*rows.length)
 label(32,22,19,'T H E   H O L L O W   E Y E     /     '+subtitle,gold)
 label(29,46,64,title,white,B)
 for(let [i,[sky,id,t,name]] of rows.entries()){
   let y=136+i*386
   for(let side=0;side<2;side++){
     let x=32+752*side
     label(x,y,20,(side?'AFTER':'BEFORE')+'     /     '+(sky?'BRIGHT':'DARK')+'     /     '+name.toUpperCase(),side?gold:muted)
     pic('shots/'+(side?'encounters':'past')+'/'+sky+'-'+id+'-'+t+'.jpg',x,y+34)
   }
 }
 label(32,139+386*rows.length,21,'Matched by elapsed game time from the same combat event.',muted)
 save(dest+'/'+file)
}
for(let [id,name,times] of specials)
 extra(name,'HUNTER',[0,1].flatMap(sky=>times.map(([t,stage])=>[sky,id,t,stage])))
const attacks=[
 ['sweep',13,'Long Sweep'],['lie',13,'Lying Eye'],['clash',8,'Grinding Arm'],['hand',19,'Reaching Hand'],['hammer',19,'Head Hammer'],
 ['leap',19,'Falling Eye'],['erupt',13,'Ink Eruption'],['lightning',8,'Red Lightning'],['gaze',39,'Spiral Gaze'],['beam',27,'Burning Gaze']
]
for(const sky of [0,1])for(let part=0;part<2;part++)
 extra('The Warden  '+(sky?'Bright':'Dark')+'  '+(part?'II':'I'),'BOSS ATTACKS',attacks.slice(5*part,5*part+5).map(row=>[sky,...row]))

fs.writeFileSync(dest+'/index.html',`<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>The Hollow Eye • Combat comparisons</title><style>body{margin:auto;background:#121114;max-width:980px}nav{display:flex;gap:8px;padding:8px;position:sticky;top:0;background:#121114}select,button{font:bold 16px system-ui;color:#ffe4be;background:#242126;border:1px solid #635b51;border-radius:5px;min-height:44px}select{min-width:0;flex:1;padding:0 10px}button{width:56px}img{width:100%;display:block}</style><nav><button aria-label="Previous" onclick="change(-1)">←</button><select aria-label="Combo" id="combo" onchange="change(0)">${names.map(([f,n])=>'<option value="'+f+'">'+f.slice(0,2)+'   '+n+'</option>').join('')}</select><button aria-label="Next" onclick="change(1)">→</button></nav><img id="shot" alt="Before and after"><script>const combo=document.querySelector("#combo"),shot=document.querySelector("#shot");function change(i){combo.selectedIndex=(combo.selectedIndex+i+combo.length)%combo.length;shot.src=combo.value;scrollTo(0,0)}onkeydown=e=>{if(e.target!==combo&&e.key.startsWith('Arrow'))change(e.key==='ArrowLeft'?-1:1)};change(0)</script></html>`)
if(process.env.BONUS)process.exit()
canvas(2026,4866)
label(20,10,54,'The Hollow Eye',white,B)
label(520,34,20,'ALL 35 COMBOS     /     FIRST VARIATION     /     DARK SKY',gold)
for(let [i,[id,name]] of items.entries()){
 let x=20+1000*Math.floor(i/18),y=93+263*(i%18)
 label(x,y,23,('0'+(i+1)).slice(-2)+'    '+name)
 for(let side=0;side<2;side++){
  const {file,pct}=rows.get([id,0,0,side?'release':'before20'].join())
  label(x+340+492*side,y+3,18,(side?'AFTER    ':'BEFORE    ')+pct,side?gold:muted)
  pic(file,x+492*side,y+32,484)
 }
}
label(1020,4620,34,'Peak effect coverage',gold,B)
label(1020,4675,22,'Each pair shows the peak frame from each build.',muted)
label(1020,4710,22,'The full collection includes all three versions under both skies.',muted)
save('shots/the-hollow-eye-overview.jpg')
