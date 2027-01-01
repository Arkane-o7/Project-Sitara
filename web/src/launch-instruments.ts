import {selector as $} from './platform'
import type {Pilot,Snapshot} from './pilot'
import {navMarkup,navigation} from './navigation'
import {offAxis} from './burn-cue'
import {fields} from '../../missions/gaganyaan/vehicle.json'
import {game_acceptance as goal} from '../../missions/gaganyaan/reference.json'
import './launch-instruments.css'
import {desktopAscent} from './ascent-layout'
import './launch-deck.css'
import {symbol} from './symbol'

const names=['Flight','Fuel','Orbit','Nav']
const banks=[
  {name:'HS200',label:'Two boosters',ids:['HS.1','HS.2'],mask:3,reserve:fields.ejection_load.value},
  {name:'Core',label:'Liquid core',ids:['LC'],mask:4,reserve:0},
  {name:'Upper',label:'Cryogenic upper stage',ids:['CY'],mask:8,reserve:0},
  {name:'Service',label:'Service module',ids:['SM'],mask:16,reserve:0}
]
const rows=['boosters','core','upper']
const rowNames=['Boosters','Core','Upper']
function tankReading(f:Snapshot,bank:typeof banks[number]){
  const attached=f.parts.filter(x=>x.attached&&bank.ids.includes(x.id))
  const amount=attached.reduce((n,p)=>n+p.propellant-bank.reserve,0)
  const total=attached.reduce((n,p)=>n+p.initial-bank.reserve,0)
  const status=!attached.length?'Away':f.firing&bank.mask?'Firing':
    amount<1e-5?'Spent':amount<total?'Idle':'Ready'
  return {status,amount,fraction:total>0?amount/total:0}
}
const levels=[goal.minimum_apsis_altitude_m/1000,goal.maximum_apsis_altitude_m/1000]
const set=(node:HTMLElement,value:string)=>{
  if(node.textContent!==value)node.textContent=value
}
const value=(n:number,d=1)=>Math.abs(n)<.5*10**-d?(0).toFixed(d):n.toFixed(d).replace('-','−')
const field=(name:string,label:string,unit:string,tip:string)=>
  '<div title="'+tip+'"><dt>'+label+'</dt><dd><b id="'+name+'"></b> <span>'+unit+'</span></dd></div>'

function stage(f:Snapshot){
  if(f.phase==='failed')return 'Flight ended'
  if(f.firing===7)return 'HS200 + core'
  if(f.firing&3)return 'HS200'
  if(f.firing&4)return 'L110-G'
  if(f.firing&8)return 'C32-G'
  if(f.firing&16)return 'Service burn'
  if(f.releaseTick===null)return 'HLVM3'
  if(f.attached&4)return 'Core cutoff'
  if(f.attached&8)return f.pilot&&!f.pilot.staged?'Coast':'Upper cutoff'
  return 'Orbital module'
}

function verdict(f:Snapshot){
  if(f.phase==='failed')return 'Orbit missed'
  if(f.phase==='orbit'&&f.manoeuvre)return f.manoeuvre.running?'Firing':'Coasting'
  if(f.phase==='orbit')return 'Orbit verified'
  if(f.releaseTick===null)return 'On the pad'
  if(!f.bound)return 'Open path'
  if(f.intersects)return 'Crosses Earth'
  if(f.phase==='qualifying')return 'Checking orbit'
  if(f.phase==='circularizing'){
    const error=offAxis(f)
    if(error)return error
    if(f.insertion&&f.insertion.along<0)return 'Thrust backward'
    if(!f.inBand)return 'Service burn'
  }
  if(f.inBand)return 'In target band'
  if(f.apogee!==null&&f.apogee<goal.minimum_apsis_altitude_m)return 'Apogee too low'
  if(f.apogee!==null&&f.apogee>goal.maximum_apsis_altitude_m)return 'Apogee too high'
  return 'Raise perigee'
}

// The pages share altitude and the active engine bank. All changes
// are local presentation choices and never enter the command tape.
export function launchInstruments(pilot:Pilot,canvas:HTMLCanvasElement){
  for(const [id,icon] of [['showSystems','settings'],['howTo','info'],['fullPanel','grid'],
    ['missionControl','speaker'],['inspect','focus'],['log','book']] as const){
    const control=$('#'+id)
    if(!control.title)control.title=control.getAttribute('aria-label')||control.textContent!.trim()
    const glyph=symbol(icon)
    glyph.classList.add('deckIcon')
    control.prepend(glyph)
  }
  const root=$('#launchReadings')
  root.innerHTML=`
    <div class="readTop" id="readTopLine"><span id="readStage"></span><span class="readDatum" title="Height above the reference sphere">Altitude</span>
      <span class="readHeight"><b id="readHeight"></b> <span id="readUnit"></span></span></div>
    <div class="readTabs" role="group" aria-label="Flight instruments">
      ${names.map((name,i)=>'<button id="readSection'+i+'" aria-keyshortcuts="'+(5+i)+'" title="'+name+' · '+(5+i)+'">'+name+'</button>').join('')}
    </div>
    <div class="readBody">
      <button id="readNext"><span></span><i aria-hidden="true">›</i></button>
      <div id="readPage0">
        <div id="launchBanks" role="group" aria-label="Active propellant" hidden>
          ${rows.map((key,i)=>`<div data-bank="${key}" hidden>
            <span>${rowNames[i]}</span><progress max="1" value="0" aria-label="${banks[i].label} propellant remaining"></progress>
            <strong></strong></div>`).join('')}
        </div>
        <dl class="readTable">
          ${field('readClimb','Climb','m/s','Vertical speed along the local radius')}
          ${field('readGround','Ground','m/s','Horizontal speed relative to rotating Earth at this height')}
          ${field('readInertial','Inertial','m/s','Total speed relative to the Earth-centred inertial frame')}
          ${field('readThrust','Thrust','kN','Total current main engine thrust')}
        </dl>
        <div class="readFoot"><span>Load <b id="readLoad"></b> g</span><span>Dyn. <b id="readPressure"></b> kPa</span></div>
      </div>
      <div id="readPage1" hidden>
        <div class="bankList">
          ${banks.map((b,i)=>`<div class="bank" title="${b.label}">
           <strong>${b.name}</strong><span class="readoutState" id="bankState${i}"></span>
           <span class="bankMass"><b id="bankKg${i}"></b><span> kg</span></span>
           <progress max="1" value="0" id="bankLevel${i}" aria-label="${b.label} propellant remaining"></progress>
          </div>`).join('')}
        </div>
        <div class="readFoot">Propellant · excludes separation motors</div>
      </div>
      <div id="readPage2" hidden>
        <div class="readGoal"><span id="orbitGoal">Goal ${levels.join('–')} km</span><b id="orbitVerdict"></b></div>
        <dl class="readTable">
          ${field('readHigh','Apogee','km','Highest altitude on the current two-body orbit')}
          ${field('readLow','Perigee','km','Lowest osculating altitude. Negative is below the reference sphere.')}
          ${field('readInclination','Inclination','°','Inclination to the equator')}
          ${field('readTurn','Coast','%','Unpowered revolution completed during the orbit check')}
        </dl>
        <div class="readFoot">Current orbit · no future thrust</div>
      </div>
      ${navMarkup}
    </div>`
  const nav=navigation(pilot,canvas)
  const tabs=names.map((_,i)=>$('#readSection'+i))
  const pages=names.map((_,i)=>$('#readPage'+i))
  const next=$('#readNext')
  const altitude=$('#readHeight'),unit=$('#readUnit'),engine=$('#readStage')
  const climb=$('#readClimb'),ground=$('#readGround'),speed=$('#readInertial'),force=$('#readThrust')
  const load=$('#readLoad'),pressure=$('#readPressure')
  const goalLabel=$('#orbitGoal')
  const high=$('#readHigh'),low=$('#readLow'),inclination=$('#readInclination'),turn=$('#readTurn'),state=$('#orbitVerdict')
  const tanks=banks.map((b,i)=>({...b,meter:$<HTMLProgressElement>('#bankLevel'+i),
    amount:$('#bankKg'+i),status:$('#bankState'+i)}))
  const live=$('#launchBanks')
  const bars=rows.map((key,i)=>{
    const row=$('[data-bank="'+key+'"]')
    return {row,level:row.querySelector('progress')!,value:row.querySelector('strong')!,bank:banks[i]}
  })
  const hud=$('#hud')
  let page=0,holding=false,inOrbit=false
  function ascent(f:Snapshot){
    const open=!root.hidden&&desktopAscent(f)
    hud.classList.toggle('ascentDeck',open)
    hud.classList.toggle('onPad',open&&f.phase==='countdown')
    // Nav has an enlarged readout. On the other three pages keep
    // the same live sphere in place even when checking fuel or apsides.
    const full=page===3
    const front=open&&page===0
    const showNav=open||full
    if(pages[3].hidden===showNav)pages[3].hidden=!showNav
    if(live.hidden===front)live.hidden=!front
    if(open&&!full)nav.update(f)
    if(!front)return
    // Only show the lowest attached bank plus any others currently firing.
    const first=bars.find(b=>f.attached&b.bank.mask)
    for(const item of bars){
      const {bank,row,level,value}=item
      const show=item===first||!!(f.firing&bank.mask)
      if(row.hidden===show)row.hidden=!show
      if(!show)continue
      const {fraction,status}=tankReading(f,bank)
      if(row.dataset.state!==status)row.dataset.state=status
      if(level.value!==fraction)level.value=fraction
      const amount=Math.max(0,100*fraction)
      set(value,status==='Spent'?'Spent':amount>0&&amount<1?'<1%':Math.round(amount)+'%')
    }
  }
  function choose(i:number,focus=true){
    page=i
    root.dataset.view=names[i].toLowerCase()
    tabs.forEach((node,j)=>{
      pages[j].hidden=j!==i
      node.setAttribute('aria-pressed',String(j===i))
    })
    set(next.querySelector('span')!,names[i])
    next.setAttribute('aria-label',names[i]+' readings. Show '+names[(i+1)%names.length].toLowerCase())
    if(focus){update(pilot.state);canvas.focus({preventScroll:true})}
  }
  function update(f:Snapshot){
    ascent(f)
    set(engine,stage(f))
    set(altitude,f.altitude<1000?value(f.altitude):value(f.altitude/1000,2))
    set(unit,f.altitude<1000?'m':'km')
    if(page===0){
      // The air-relative flow plus model wind cancels the air motion.
      // Subtract the radial component for horizontal ground speed.
      const relative2=f.relative.reduce((total,v,i)=>total+(v+f.wind[i])**2,0)
      set(ground,value(Math.sqrt(Math.max(0,relative2-f.vertical**2))))
      set(climb,value(f.vertical))
      set(speed,value(f.speed))
      set(force,value(f.thrust/1000))
      set(load,value(f.proper/9.80665,2))
      set(pressure,value(f.dynamic/1000,2))
    }else if(page===1){
      for(const bank of tanks){
        const {status,amount,fraction}=tankReading(f,bank)
        set(bank.status,status)
        set(bank.amount,status==='Away'?'—':value(amount,0))
        if(bank.meter.value!==fraction)bank.meter.value=fraction
        const row=bank.status.parentElement!
        if(row.dataset.state!==status)row.dataset.state=status
      }
    }else if(page===3)nav.update(f)
    else{
      set(goalLabel,f.manoeuvre?'Initial lap verified':'Goal '+levels.join('–')+' km')
      set(state,verdict(f))
      set(high,f.releaseTick===null||f.apogee===null?'—':value(f.apogee/1000))
      set(low,f.releaseTick===null?'—':value(f.perigee/1000))
      set(inclination,f.inclination===null?'—':value(f.inclination*180/Math.PI,2))
      set(turn,value(100*Math.min(1,f.turns/goal.unpowered_revolutions)))
    }
  }
  tabs.forEach((node,i)=>node.onclick=()=>choose(i))
  next.onclick=()=>choose((page+1)%pages.length)
  choose(0,false)
  function eligible(f:Snapshot){
    return f.role===1&&!f.escape?.fired&&!f.yard?.live&&!f.prep&&f.home.entry==null&&
      ['countdown','ascent','transfer','circularizing','qualifying','orbit','failed'].includes(f.phase)&&
      (!!f.authority||f.steering.active||pilot.events.some(e=>
        (e.kind==='flight-control'||e.kind==='manual-upper'||e.kind==='manual-insertion')&&e.value!==0))
  }
  function sync(f:Snapshot,visible:boolean){
    const hand=f.steering.active&&f.steering.mode==='hold'
    if(hand&&!holding)choose(3,false)
    else if(f.steering.active&&!inOrbit&&page===0)choose(2,false)
    inOrbit=f.steering.active
    holding=hand
    const show=visible&&eligible(f)
    if(show===root.hidden)root.hidden=!show
    if(show)update(f)
    else if(hud.classList.contains('ascentDeck'))ascent(f)
    return show
  }
  function key(k:string){
    if(root.hidden||!['5','6','7','8'].includes(k))return false
    if(k==='8'&&page===3)nav.toggle()
    else choose(Number(k)-5)
    return true
  }
  return {sync,key,eligible,reset:()=>{inOrbit=holding=false;nav.reset();choose(0,false)}}
}
