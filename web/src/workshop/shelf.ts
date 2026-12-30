import type {Catalogue} from './airframe'
import {tankNames,engineNames,jointNames,boosterNames,tankMix,motorMix} from './airframe'
import {payloads} from './vehicle'
import {tag} from './elements'

export const families={payload:'Payloads',tank:'Tanks',engine:'Engines',joint:'Separators',booster:'Boosters',fin:'Fins'}
export type Family=keyof typeof families
export type Item={id:number,type:Family,name:string,meta:string,info:string,mix?:number,diameter?:number}
const tonnes=(kg:number)=>Number((kg/1000).toFixed(2))+' t'
const kn=(force:number)=>Math.round(force/1000)+' kN'
const forMix=(mix:number)=>mix===1?'Storable':mix===3?'Kerosene':'Hydrogen'
export function manifest(c:Catalogue){
  const items:Item[]=[]
  const missions=['Survey from orbit or depart for Mars.','Return to Earth under parachutes.','Lift a heavy orbital test article.',
    'Carry the lab for an EVA repair.','Release a chaser and a target in orbit.','Brake at the Moon and descend.','Rendezvous with a second launch.',
    'Avionics and a sensor package for a sounding flight.','A lightweight orbital test payload.',
    'A packaged communications satellite.','A heavy orbital cargo test article.']
  payloads.forEach((name,id)=>items.push({type:'payload',id,name,diameter:c.payloads[id].diameter,meta:c.payloads[id].diameter+' m · '+tonnes(c.payloads[id].mass),info:missions[id]}))
  c.tanks.forEach((t,i)=>items.push({type:'tank',id:i+1,name:tankNames[i+1]+' tank',mix:t.mix,
    diameter:t.diameter,meta:t.diameter+' m · '+tonnes(t.capacity)+' '+forMix(t.mix),
    info:t.length+' m long. '+tonnes(t.dry)+' empty. Fits '+c.engines.flatMap((e,j)=>e.diameter===t.diameter&&e.mix===t.mix?[engineNames[j+1]]:[]).join(', ')+'.'}))
  c.engines.forEach((e,i)=>items.push({type:'engine',id:i+1,name:engineNames[i+1],mix:e.mix,diameter:e.diameter,meta:e.diameter+' m · '+kn(e.sea)+' · '+(e.mix===1?'L':e.mix===3?'K':e.diameter===4?'C':'H')+' tanks',
    info:kn(e.vacuum)+' in vacuum. '+Math.round(e.flow)+' kg/s at full power. '+e.dry+' kg per engine.'}))
  c.joints.forEach((j,i)=>items.push({type:'joint',id:i+1,name:jointNames[i+1],meta:j.speed+' m/s',
    info:'Fits the upper stage diameter. Attach below the engine to start a lower stage.'}))
  c.boosters.forEach((b,i)=>items.push({type:'booster',id:i+1,name:boosterNames[i+1]+' solid',meta:kn(b.sea)+' · '+b.duration+' s',
    info:tonnes(b.capacity)+' per booster. Fit two or four. Burns until empty.'}))
  for(const n of [2,4])items.push({type:'fin',id:n,name:n+' swept fins',meta:'Fixed',info:'Sized to the stage. Mount aft of the balance point to resist a turn.'})
  return items
}

export function fittedMass(c:Catalogue,item:Item,diameter:number){
  const kg=item.type==='joint'?c.joints[item.id-1].dry:item.id*c.finMass
  return Number((kg*(diameter/4)**2).toFixed(2))+' kg'
}

// Original catalogue art, generated from part family and mount size.
let iconId=0
export function icon(type:Family,id:number){
  const parent=tag('span','','componentIcon')
  parent.setAttribute('aria-hidden','true')
  const mix=type==='tank'?tankMix[id]:type==='engine'?motorMix[id]:0
  const cold=mix===2
  const skin='<defs><linearGradient id="skin"><stop stop-color="#8196ad"/><stop offset=".17" stop-color="#fff"/><stop offset=".6" stop-color="#d5dde3"/><stop offset="1" stop-color="#6f8299"/></linearGradient><linearGradient id="metal"><stop stop-color="#172738"/><stop offset=".3" stop-color="#778592"/><stop offset=".5" stop-color="#37485c"/><stop offset="1" stop-color="#142230"/></linearGradient></defs>'
  const tint=cold?'#53d5c9':mix===3?'#9bbaf7':'#ff9947'
  const body=(x:number,y:number,w:number,h:number,fill='url(#skin)')=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="1" fill="'+fill+'"/>'
  const line=(x:number,y:number,w:number,h=1)=>body(x,y,w,h,'#324559')
  let art=''
  if(type==='tank'||type==='joint'){
    const h=type==='joint'?(id===1?12:8):[38,28,17,38,28,17,16,23,39,16,23,39,19,28,38,21,39][id-1],y=(48-h)/2
    art=body(11,y,26,h,id>=7&&id<=12?'#46566a':id>=16?'#bb7342':'url(#skin)')+'<ellipse cx="24" cy="'+y+'" rx="13" ry="3.5" fill="#b9c5cd" stroke="#748496"/>'
    if(type==='joint')art+='<ellipse cx="24" cy="'+y+'" rx="10.6" ry="2.4" fill="#1c2d3d"/>'
    art+=line(11,y+3,26)+body(11,y+h-5,26,3,tint)+line(11,y+h-2,26,2)+body(32,y+3,1.5,h-3,'#8e9ead')
    if(type==='tank')art+=line(12,y+h*.54,24,.55)+line(18,y+h*.35,2,4)
  }else if(type==='engine'){
    const end=[0,13,10,17,16,10,8,16,12,16,14,17,14][id],y=cold?14:21
    art=body(10,5,28,4)+body(14,9,20,4,'#46576b')+body(18,11,12,y-7,'url(#metal)')+
      '<path d="M14 7 Q6 18 21 '+(y+5)+' M34 7 Q42 19 27 '+(y+5)+'" fill="none" stroke="'+tint+'" stroke-width="2"/>'+
      '<path d="M19 '+y+'L29 '+y+'Q30 30 '+(24+end)+' 41H'+(24-end)+'Q18 30 19 '+y+'" fill="url(#metal)" stroke="#8d999f"/>'+
      body(17,y,14,2,'#c28f62')+body(24-end,39,2*end,2,'#a8aeb7')+line(24-end,41,2*end,2)
  }else if(type==='booster'){
    const w=[0,12,10,7][id]
    for(const x of [15,33])art+=body(x-w*.5,13,w,27)+'<path d="M'+(x-w/2)+' 14 L'+x+' 3 L'+(x+w/2)+' 14" fill="url(#skin)"/>'+
      body(x-w*.5,14,w,2,'#ee8642')+line(x-w*.5,34,w)+body(x-w*.38,40,w*.76,4,'url(#metal)')
  }else if(type==='fin'){
    art='<path d="M8 42V6L39 30L43 42Z" fill="url(#skin)" stroke="#b8c7ce"/><path d="M8 6L39 30L43 42" fill="none" stroke="#f99040" stroke-width="3"/>'+line(7,5,4,39)
    if(id===4)art+=line(13,35,25)
  }else if(id>=7){
    const r=[8,10,12,15][id-7]
    art='<path d="M'+(24-r)+' 41V21Q'+(24-r)+' 9 24 3Q'+(24+r)+' 9 '+(24+r)+' 21V41Z" fill="url(#skin)"/>'+
      body(24-r,27,2*r,3,id===7?'#ff9044':'#435975')+body(24-r,39,2*r,4,'#8398a9')+
      line(24,7,.7,30)+line(24-r,35,2*r,1)
    if(id===7)art+=body(22,2,4,6,'#ea8956')
  }else if(id===1||id===2){
    art='<path d="M8 33L16 12H32L40 33Z" fill="url(#skin)"/>'+body(8,33,32,4,'url(#metal)')+body(15,9,18,4)+line(17,19,6,4)+line(26,19,6,4)+body(8,29,32,2,tint)
    if(id===2)art+=body(11,37,26,7,'#788d9f')
  }else if(id===5){
    art='<path d="M16 25L5 40H14 M32 25L43 40H34 M24 22V7" fill="none" stroke="#b2c5da" stroke-width="2"/>'+body(11,15,26,14,'#e4b058')+body(15,12,18,5)+line(11,23,26,3)
  }else{
    art=body(3,18,42,13,'#49779e')+body(4,19,40,11,'#213b62')+body(15,10,18,29,'url(#skin)')+body(15,18,18,15,'#dba449')+body(21,6,6,5)+line(18,14,12)
    for(const x of [8,12,35,39])art+=body(x,19,.7,11,'#719ab9')
    if(id===4||id===6)art+=line(16,21,16,6)
    if(id===3)art+=body(19,2,10,5)
  }
  const unique='illustration'+(++iconId)+'-'
  parent.innerHTML='<svg viewBox="0 0 48 48" focusable="false">'+(skin+art).replaceAll('skin',unique+'skin')
    .replaceAll('metal',unique+'metal')+'</svg>'
  return parent
}
