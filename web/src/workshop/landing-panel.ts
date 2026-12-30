import {$,action,button,contents,distance,panel,pressed,tag,tell,text} from './elements'
import {survey} from './landing-survey'
import {hazard,location} from './landing-advice'
import {isBurning,type State,type Simulator} from './vehicle'

const suffix=(n:number)=>n.toFixed(Math.abs(n)<10?2:1)+' m/s'
export function landingPanel(sim:Simulator,predict:(s?:State)=>void,commit:(line:string)=>Promise<void>){
  panel.classList.add('charting','moonPlan','landingPlan')
  const site=survey()
  const field=tag('input')
  field.type='number'
  field.id='lowPoint'
  field.min='22'
  field.max='45'
  field.step='1'
  field.value='30'
  const label=tag('label','Low point · km')
  label.htmlFor=field.id
  const grid=tag('div','','burnGrid')
  grid.append(label,field)
  const bar=tag('div','','presets')
  const summary=tag('div','','moonSummary')
  const note=tag('p')
  note.id='planAdvice'
  note.setAttribute('role','status')
  const footer=tag('div','','burnFooter')
  let serial=0,timer=0,lock=false
  const fly=action('Release lander',()=>void launch(),'bright')
  fly.id='releaseLander'
  footer.append(fly)
  const points=[25,30,32,40]
  const buttons=points.map(n=>{
    const b=action(n+' km',()=>{field.value=String(n);queue(0)})
    b.id='low'+n
    bar.append(b)
    return b
  })
  async function launch(){
    if(fly.disabled||lock)return
    lock=true
    const items=[fly,field,...buttons]
    items.forEach(i=>i.disabled=true)
    try{await commit('descend '+field.valueAsNumber)}
    catch(e){lock=false;items.forEach(i=>i.disabled=false);note.textContent=String(e)}
  }
  function read(label:string,value:string,risk=false){
    summary.append(tag('span',label),tag('b',value,risk?'risk':''))
  }
  async function preview(id:number,km:number){
    try{
      const reply=await sim.request('checkdown '+km)
      if(id!==serial||!panel.open)return
      const state=reply.preview,d=state?.landing
      if(reply.result||!state||!d){note.textContent=reply.message||'No touchdown forecast.';return}
      read('Predicted site',location(d))
      read('Slope · limit 12°',d.slope.toFixed(1)+'°',d.slope>12)
      read('Vertical speed',suffix(d.vertical),d.vertical< -2)
      read('Drift',suffix(d.speed),d.speed>.5)
      read('Sun elevation',d.sunElevation.toFixed(1)+'°',d.sunElevation<=0)
      read('Fuel left',d.fuel.toFixed(1)+' kg',d.fuel===0)
      const loss=d.mode==='crashed'
      note.textContent=loss?'Impact risk. '+hazard(d):'Soft touchdown predicted. Pause at 150 m to steer or keep guidance on.'
      fly.textContent=loss?'Release despite risk':'Release lander'
      await site.draw(d,()=>id===serial&&panel.open)
      if(id!==serial||!panel.open)return
      fly.disabled=false
      predict(state)
    }catch(e){if(id===serial)note.textContent=String(e)}
  }
  function queue(delay:number){
    const id=++serial
    clearTimeout(timer)
    const km=field.valueAsNumber
    fly.disabled=true
    predict()
    site.clear()
    summary.replaceChildren()
    buttons.forEach((b,i)=>pressed(b,km===points[i]))
    if(!Number.isInteger(km)||!field.validity.valid){
      note.textContent='Enter a whole number from 22 to 45 km.'
      return
    }
    note.textContent='Flying a test descent…'
    timer=window.setTimeout(()=>void preview(id,km),delay)
  }
  field.oninput=()=>queue(150)
  contents.append(tag('div','Change the low point of your orbit to move the landing site.','orbitHeading'),bar,grid,summary,note,footer)
  queue(0)
  buttons[1].focus({preventScroll:true})
  panel.scrollTop=0
  return ()=>{
    serial++
    site.dispose()
    clearTimeout(timer)
    panel.classList.remove('charting','moonPlan','landingPlan')
    predict()
  }
}

const rad=180/Math.PI
const limit=(n:number,min:number,max:number)=>Math.min(max,Math.max(min,Math.round(n)))
export function landerControls(state:()=>State,submit:(line:string)=>void,open:()=>void){
  const trigger=button('landOpen'),next=button('landNext'),direct=button('landDirect')
  const steer=button('landSteer'),guide=button('landGuide'),cut=button('landCut')
  function command(k:string){
    const s=state(),d=s.landing
    if(!d||s.phase!=='flying')return
    if(k==='g')return submit('autoland')
    if(k==='x')return submit('landing 0 0 0')
    if(k==='n'||k==='enter')return submit(d.control==='guided'?'nextland':'step 100')
    if(k==='h'&&d.mode==='survey')return submit('divert 0 0 0')
    const [a,b,c]=d.command
    if(d.control==='direct'||k==='['||k===']'||k==='direct'){
      const manual=d.control==='direct'
      const f=manual?a*rad:0,r=manual?b*rad:0,t=manual?c*100:s.throttle*100
      const pitch=limit(f+(k==='w'?3:k==='s'?-3:0),-45,45)
      const tilt=limit(r+(k==='d'?3:k==='a'?-3:0),-45,45)
      const thrust=limit(t+(['q',']'].includes(k)?2:['e','['].includes(k)?-2:0),0,100)
      return submit('landing '+[pitch,tilt,thrust].join(' '))
    }
    if(d.mode!=='survey'){tell('Steer at 150 m. Direct takes over the engines now.');return}
    const v=k==='w'?350:k==='s'?-350:0,u=k==='a'?-350:k==='d'?350:0
    const z=k==='q'?200:k==='e'?-100:0
    submit('divert '+[v,u,z].join(' '))
  }
  trigger.onclick=open
  next.onclick=()=>command('n')
  direct.onclick=()=>command('direct')
  steer.onclick=()=>command('h')
  guide.onclick=()=>command('g')
  cut.onclick=()=>command('x')
  for(const b of document.querySelectorAll<HTMLButtonElement>('[data-land]'))b.onclick=()=>command(b.dataset.land!)
  function key(k:string,repeat:boolean){
    const d=state().landing
    if(!d&&k==='n'&&!trigger.hidden){if(!repeat)open();return true}
    if(!d||!['n','enter','g','h','x','w','s','a','d','q','e','[',']','p'].includes(k))return false
    if(k!=='p'&&!repeat)command(k)
    return true
  }
  function draw(s:State,payload:number,coasting:boolean){
    const d=s.landing
    trigger.hidden=!!d||payload!==5||!s.journey?.captured||isBurning(s)||coasting
    if(!trigger.hidden)button('moonLap').classList.remove('bright')
    $('#landControls').hidden=!d
    $('#timeControls').hidden=!!d&&s.phase!=='flying'
    if(!d){
      for(const item of document.querySelectorAll('#moonData .danger'))item.classList.remove('danger')
      return
    }
    $('#moonControls').hidden=true
    const ended=s.phase!=='flying'
    const pilot=d.control==='direct',guided=d.control==='guided'
    const survey=d.mode==='survey'
    const phases={lowering:'Deorbit',coasting:'Coast',braking:'Braking',approach:'Approach',survey:'Final descent',landed:'Touchdown',crashed:'Impact'}
    const jumps={lowering:'To cutoff',coasting:'To braking',braking:'To approach',approach:'To 150 m',survey:'Touch down',landed:'',crashed:''}
    const [f,r,z]=d.command
    const axis=f>0?'Forward':f<0?'Back':r<0?'Left':r>0?'Right':z>0?'Rising':z<0?'Sinking':'Hover'
    text('legName',ended?phases[d.mode]:pilot?'Direct · '+Math.round(z*100)+'%':guided?phases[d.mode]:axis)
    text('legData',ended?location(d):pilot?Math.round(f*rad)+'° / '+Math.round(r*rad)+'°':Math.round(s.throttle*100)+'% thrust')
    text('remoteHeight','Clearance')
    text('remoteSpeed','Drift')
    text('remoteClimb','Vertical')
    text('remoteFuel','Fuel')
    text('lunarHighLabel','Slope')
    text('lunarLowLabel','Tilt')
    text('lunarHeight',d.clearance<10?Math.max(0,d.clearance).toFixed(2)+' m':distance(d.clearance))
    text('lunarSpeed',suffix(d.speed))
    text('lunarClimb',suffix(d.vertical))
    text('lunarFuel',d.fuel.toFixed(1)+' kg')
    text('lunarHigh',d.slope.toFixed(1)+'°')
    text('lunarLow',d.tilt.toFixed(1)+'°')
    $('#lunarHigh').classList.toggle('danger',d.slope>12)
    $('#lunarSpeed').classList.toggle('danger',d.clearance<8&&d.speed>.5)
    $('#lunarClimb').classList.toggle('danger',d.clearance<8&&d.vertical< -2)
    $('#landKeys').hidden=ended
    $('#landPad').hidden=guided||ended
    text('landUp',pilot?'+2%':'Rise')
    text('landDown',pilot?'−2%':'Sink')
    text('landNext',guided?jumps[d.mode]:'Fly 5 s')
    text('landSteer',guided?'Steer':'Hover')
    guide.hidden=guided
    steer.hidden=!survey
    cut.hidden=!pilot
    direct.hidden=pilot
    next.classList.toggle('bright',guided)
  }
  return {draw,key}
}
