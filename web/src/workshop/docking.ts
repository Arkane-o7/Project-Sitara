import {$,button,pressed,select,text} from './elements'
import {canDeploy,type Design,type State,type Pair} from './vehicle'

const names:Record<Pair['mode'],string>={
  departing:'Separating',holding:'Holding',approach:'Approach',manual:'Manual',
  latched:'Capturing',docked:'Docked',backing:'Backing off',damaged:'Port damaged'
}
const next:Record<NonNullable<Pair['cue']>,string>={
  '':'',clear:'Clear rails',fifty:'To 50 m',station:'To hold',three:'To 3 m',
  one:'To 1 m',final:'To 10 cm',contact:'Contact',lock:'To lock'
}
const jet:Record<string,string>={a:'-1 0 0',d:'1 0 0',w:'0 1 0',s:'0 -1 0',q:'0 0 1',e:'0 0 -1'}
const distance=(x:number)=>Math.abs(x)<1?Math.round(Math.abs(x)*1000)+' mm':Math.abs(x).toFixed(2)+' m'
function arrow(value:number,negative:string,positive:string){
  return Math.abs(value)<.0005?'0 mm':(value<0?negative:positive)+' '+distance(value)
}

export function pairControls(send:(line:string)=>void){
  function trigger(e:MouseEvent,line:string){
    if(e.detail)$('#view').focus({preventScroll:true})
    send(line)
  }
  for(const btn of document.querySelectorAll<HTMLButtonElement>('[data-jet]')){
    btn.onclick=e=>trigger(e,'jet '+jet[btn.dataset.jet!]+' 5')
  }
  const actions:Record<string,string>={pairNext:'nextpair',deploy:'deploy',hold:'hold',dock:'dock',undock:'undock',
    sendA:'link 1',noLink:'link 0',sendB:'link -1'}
  for(const [id,line] of Object.entries(actions))button(id).onclick=e=>trigger(e,line)
  const key=(s:State,k:string,repeat:boolean)=>{
    if(!s.twins){
      if(k!=='enter'||button('deploy').hidden)return false
      if(!repeat)button('deploy').click()
      return true
    }
    if(k==='n'){
      if(!repeat&&s.twins.cue)button('pairNext').click()
    }else if(Object.hasOwn(jet,k)){
      const btn=$<HTMLButtonElement>('[data-jet="'+k+'"]')
      if(!btn.disabled)btn.click()
    }else if(k==='enter'||k==='h'){
      const btn=button(k==='h'?'hold':'dock')
      if(!repeat&&!btn.disabled)btn.click()
    }else if(!['g','[',']','p','x'].includes(k))return false
    return true
  }
  function draw(s:State,d:Design){
    const t=s.twins
    const deploy=canDeploy(s,d)
    button('deploy').hidden=!deploy
    $('#controls').hidden=!!t||!!s.journey||!!s.planet
    $('#telemetry').hidden=!!t||!!s.journey||!!s.planet
    $('#orbitData').hidden=!!t||!!s.journey||!!s.planet
    $('#dockData').hidden=!t
    $('#rendezvous').hidden=!t
    const track=select('camera').options[1],label=t?'Target':s.landing?'Site':s.planet?'Mars':s.journey?'Moon':s.lab&&s.lab.mode!=='inside'?'Suit':'Ground'
    if(track.text!==label)track.text=label
    if(!t)return
    const docked=t.mode==='docked',latched=t.mode==='latched',failed=t.mode==='damaged'
    const available=!docked&&!latched&&!failed&&t.cleared
    text('pairName',t.twoLaunch?'Sangam':'Saathi · A / B')
    text('pairMode',t.mode==='holding'&&t.cue?(t.gap>t.stopAt+.2?'Closing':'Braking'):names[t.mode])
    button('pairNext').hidden=!t.cue
    if(t.cue)text('pairNext',next[t.cue])
    $('#jetBank').hidden=docked||failed
    $('#pairGuide').hidden=docked||failed
    $('#share').hidden=!docked
    button('hold').disabled=!available
    button('dock').disabled=!available||t.gap<=0||t.mode==='approach'
    button('dock').classList.toggle('bright',!t.cue)
    pressed(button('hold'),t.mode==='holding')
    for(const item of document.querySelectorAll<HTMLButtonElement>('[data-jet]'))item.disabled=!available
    for(const [id,link] of [['sendA',1],['noLink',0],['sendB',-1]] as const)
      pressed(button(id),t.link===link)
    text('gapName',docked?'A battery':'Port gap')
    text('rateName',docked?'B battery':'Closing')
    text('sideName',docked?'A solar':'Target')
    text('highName',docked?'B solar':'Height')
    text('tiltName',docked||failed?'Contact':'Tilt')
    text('gap',docked?t.a.energy.toFixed(1)+' Wh':latched?'0 mm':
      (t.gap<0?'−':'')+distance(t.gap+t.stroke))
    text('closing',docked?t.b.energy.toFixed(1)+' Wh':Math.round(t.closing*1000)+' mm/s')
    text('side',docked?Math.round(t.a.watts)+' W':arrow(t.offset[0],'←','→'))
    text('high',docked?Math.round(t.b.watts)+' W':arrow(t.offset[2],'↓','↑'))
    text('jetFuel',t.a.fuel.toFixed(3)+' kg')
    text('tilt',docked||failed?Math.round(t.contactSpeed*1000)+' mm/s':t.tilt.toFixed(2)+'°')
    $('#closing').classList.toggle('warn',!docked&&t.gap<1&&t.closing>.03)
  }
  return {key,draw}
}
