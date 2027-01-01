import './flight-deck.css'
import {steeringPad} from '../steering-pad'
import {flightDesktop} from './flight-desktop'
import type {State,Design} from './vehicle'
import {waitingForCore,canPlan,isBurning} from './vehicle'
import {icon} from './shelf'
import {tankNames,engineNames,boosterNames} from './airframe'
import {button,pressed,tag,select,text,$} from './elements'
import {stageDue,orbit} from './attitude'
import type {pilotStick} from './stick'

const amount=(kg:number)=>kg>=1000?(kg/1000).toFixed(1)+' t':Math.floor(kg)+' kg'
const code=(n:number)=>String(n).padStart(2,'0')

function stageList(){
  const root=$('#supplyList')
  let signature='',open=false
  let redraw:(()=>void)|undefined
  let updates:((s:State)=>void)[]=[]
  button('resourceToggle').onclick=()=>{
    open=!open
    button('resourceToggle').setAttribute('aria-expanded',String(open))
    text('expandResources',open?'−':'＋')
    button('resourceToggle').title=open?'Hide tank breakdown':'Show each tank'
    $('#stageRack').classList.toggle('detail',open)
    redraw?.()
    root.scrollTop=root.scrollHeight
  }
  function build(s:State,design:Design){
    root.replaceChildren()
    updates=[]
    function line(label:string,kind:'engine'|'booster'|'tank',id:number,name:string,capacity:number,
                  read:(s:State)=>number,active:boolean){
      const row=tag('div','','motorLine')
      row.classList.toggle('current',active)
      row.classList.toggle('supply',kind==='tank')
      const title=tag('div','','feedLabel')
      const value=tag('b')
      const gauge=tag('div','','cellGauge')
      gauge.setAttribute('aria-hidden','true')
      const strip=tag('i')
      gauge.append(strip)
      const part=icon(kind,id)
      title.append(tag('span',name),value)
      row.append(tag('strong',label),part,title,gauge)
      root.append(row)
      let last=''
      updates.push(t=>{
        const kg=read(t)
        const portion=capacity?Math.min(1,kg/capacity):0
        const seconds=kind==='booster'?portion*(t.solidDuration??135):0
        const status=!kg?'Empty':kind==='booster'&&!open?Math.ceil(seconds)+' s':amount(kg)
        const fraction=portion.toFixed(4)
        if(last===status+fraction)return
        last=status+fraction
        value.textContent=status
        strip.style.transform='scaleX('+fraction+')'
        row.classList.toggle('reserve',portion<.125)
        row.title=name+' · '+Math.round(kg)+' kg left of '+Math.round(capacity)+' kg loaded'
      })
    }
    for(let j=s.stages.length-1;j>=s.active;j--){
      const stage=s.stages[j],motor=stage.motor!,n=design.stages[j].engines
      line(code(j+1),'engine',motor,(n>1?n+'× ':'')+engineNames[motor],
        stage.tanks!.reduce((kg,t)=>kg+t.loaded,0),t=>t.fuel[j],j===s.active)
      if(open)for(let i=stage.tanks!.length-1;i>=0;i--){
        const item=stage.tanks![i]
        line('','tank',item.id,tankNames[item.id],item.loaded,t=>t.stages[j].tanks![i].fuel,false)
      }
    }
    if(s.solids)line('B','booster',s.strap!,s.solids+'× '+boosterNames[s.strap!],
      s.solidCapacity*s.solids,t=>t.solidFuel*t.solids,true)
    root.scrollTop=root.scrollHeight
  }
  return (s:State,d:Design)=>{
    const key=[d.name,s.active,s.solids,s.strap,s.startMass,s.length,d.stages.length].join('/')+
      d.stages.map(t=>t.kit?.motor+'.'+t.engines+'.'+t.kit?.tanks.map(c=>c.id+'-'+c.fill)).join(':')
    const render=()=>{
      build(s,d)
      for(const update of updates)update(s)
    }
    redraw=render
    if(signature!==key){
      signature=key
      render()
    }else for(const update of updates)update(s)
    text('stageMass',amount(s.mass))
  }
}

export function advice(s:State,paused:boolean,base:string,map=false){
  if(!s.tick)return 'Hold vertical until you clear the tower.'
  if(stageDue(s))return s.solids?'Boosters empty. Space releases them.':'Stage empty. Space fires the next stage.'
  if(waitingForCore(s))return 'I ignites the core. Keep liquid power above zero.'
  if(canPlan(s))return base
  if(orbit(s)&&s.lever)return 'Orbit reached. X cuts liquid power.'
  if(!s.stick)return base
  if(s.load>=9)return 'High load. Reduce power with Ctrl or cut with X.'
  if(s.vertical<0&&s.height<3000)return 'Descending. Check throttle and point the nose up.'
  if(!s.fuel[s.active]&&!s.solids)return base
  if(!s.lever)return s.solidFuel?'Solid motors still burning. Z restores liquid power.':'Coasting. Z restores full throttle.'
  if(paused)return map?'Space resumes. M returns to flight.':'Space resumes. P pauses. M opens the map.'
  if(s.stick.mode===0)return 'Free rotation. Tap T to steady the rocket.'
  if(s.height<350)return 'Stay vertical until clear.'
  if(s.pressure>40000)return 'Dense air. Keep your nose near the mint speed marker.'
  return 'For orbit aim '+Math.round(s.cue)+'° toward east. G delegates steering.'
}

export function flightDeck(stick:ReturnType<typeof pilotStick>,paint:()=>void){
  const supply=stageList(),desktop=flightDesktop()
  const flight=$('#flight')
  steeringPad($('#steering'),$('#dpad'))
  const axes=Array.from(document.querySelectorAll<HTMLButtonElement>('#dpad button'))
  const deck=['deckReadouts','energyLine','engineOutput','engineStops']
  const sheets=['Steer','Power','Attitude','Stages']
  function sheet(next:string){
    flight.dataset.sheet=next
    for(const key of sheets)pressed(button('compact'+key),key===next)
  }
  for(const key of sheets)button('compact'+key).onclick=()=>sheet(key)
  sheet('Steer')
  const frame=button('velocityFrame')
  let preferOrbit:boolean|undefined,speedOrbit=false,shown=false
  frame.onclick=()=>{
    preferOrbit=!speedOrbit
    paint()
    $('#view').focus({preventScroll:true})
  }
  const shortcut=(id:string,key:string,desc:string)=>{
    const b=button(id)
    b.setAttribute('aria-keyshortcuts',key)
    b.title=desc+' · '+key
  }
  function toggle(active:boolean){
    if(active===shown)return
    shown=active
    desktop.active(active)
    flight.classList.toggle('pilotDeck',active)
    for(const id of deck)$('#'+id).hidden=!active
    for(const b of axes)if(b.classList.contains('twist'))b.hidden=!active
    if(!active){
      sheet('Steer')
      preferOrbit=undefined
      shortcut('pause','Space','Pause or resume')
      shortcut('planOrbit','P','Change orbit')
    }
  }
  function update(s:State,d:Design,active:boolean,pilot:boolean,paused:boolean,automatic:boolean,guided:boolean){
    toggle(active)
    speedOrbit=active?preferOrbit??s.height>=100000:s.height>=100000
    if(!active)return speedOrbit
    supply(s,d)
    desktop.sync()
    const control=s.stick
    const stage=button('stage'),busy=isBurning(s)
    const zero=!s.tick&&paused
    const pauseKey=pilot?'P':'Space'
    shortcut('pause',pauseKey,'Pause or resume')
    shortcut('planOrbit',pilot?'O':'P','Change orbit')
    shortcut('mapSwitch',pilot?'M':'4','Switch map')
    text('pause',zero?'Launch':paused?'Resume':'Pause')
    const map=flight.classList.contains('chart')
    text('mapSwitch',map?'Follow':'Map')
    pressed(button('mapSwitch'),map)
    text('velocityName',speedOrbit?'Orbit':'Surface')
    text('velocityValue',(speedOrbit?s.inertial:s.speed).toFixed(s.speed<100&&!speedOrbit?1:0))
    text('orbitalTilt',s.inclination.toFixed(1)+'°')
    text('dynamicQ',(s.pressure/1000).toFixed(1)+' kPa')
    text('actualPower',((s.thrust+s.boosterThrust)/1000).toFixed(0)+' kN')
    text('motorState',!s.tick?'Ready':s.boosterThrust?'Boost':s.thrust?'Burn':'Coast')
    $('#engineOutput').title='Total thrust · Liquid delivery '+Math.round(s.throttle*100)+'%'
    for(const id of ['jets','fine','lockPose','cut','full'])button(id).disabled=busy
    select('reference').disabled=busy
    select('reference').value=String(guided?-1:stick.mode())
    pressed(button('lockPose'),!guided&&stick.mode()!==0)
    pressed(button('fine'),!guided&&stick.precision())
    pressed(button('jets'),!guided&&stick.jets())
    text('controlEffort',guided?'Guidance active':control?.flow&&control.flow>=.005?
      'RCS '+control.flow.toFixed(2)+' kg/s':control?.mode&&control.mode>=2?
      'Error '+control.error.toFixed(1)+'°':'Roll '+s.roll.toFixed(1)+'°/s')
    if(pilot&&!stage.disabled&&!stage.hidden&&!waitingForCore(s)){
      shortcut('stage','Space Enter','Release stage')
      stage.title='Release stage · Space or Enter'
    }
    const due=stageDue(s)
    const aim=handHint(s,zero,paused,pilot,due)
    text('pressKey',aim[0])
    text('keyHint',aim[1])
    $('#phaseHint').classList.toggle('next',due||zero)
    const warn=s.load>=9||s.pressure>=100000
    $('#telemetry').classList.toggle('risk',warn)
    $('#stageRack').classList.toggle('ready',due)
    text('assist',guided?'Guidance':'Manual')
    text('automatic',automatic?'Auto stage':'Stage by hand')
    return speedOrbit
  }
  return {update}
}

function handHint(s:State,first:boolean,paused:boolean,pilot:boolean,due:boolean){
  if(first)return ['Space','Launch']
  if(paused)return ['Space','Resume']
  if(waitingForCore(s)&&!s.solidFuel)return ['I','Ignite core']
  if(due)return [pilot?'Space':'Enter',s.solids?'Drop boosters':'Next stage']
  if(isBurning(s))return ['X','Stop burn']
  if(orbit(s)&&s.lever&&!s.assisted)return ['X','Cut power']
  if(s.fuel[s.active]&&!s.lever&&!s.assisted)return [pilot?'Z':']','Throttle up']
  return pilot?['P','Pause']:['Space','Pause']
}
