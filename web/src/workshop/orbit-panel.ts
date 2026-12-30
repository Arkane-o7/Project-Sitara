import {action,contents,distance,panel,pressed,tag} from './elements'
import {suggestion,type Change,type Preset} from './transfer'
import type {Simulator,State} from './vehicle'

type Controls={
  preview:(s?:State)=>void,
  commit:(command:string,watch:boolean)=>Promise<void>,
  close:()=>void
}
export function orbitPanel(sim:Simulator,s:State,controls:Controls){
  panel.classList.add('charting')
  const presets=tag('div','','presets')
  const grid=tag('div','','burnGrid')
  const forecasts=tag('div','','orbitReadout')
  const info=tag('p')
  info.id='planAdvice'
  info.setAttribute('role','status')
  const fuel=tag('div','','burnFuel')
  const summary=tag('div','','orbitHeading')
  const foot=tag('div','','burnFooter')
  const watch=action('Watch burn',()=>void accept(true))
  const fly=action('Fly now',()=>void accept(false),'bright')
  watch.id='watchBurn'
  fly.id='flyBurn'
  foot.append(watch,fly)
  const fields=[
    ['delay','Wait · s','Earliest engine start, from now. The spacecraft must finish turning.'],
    ['prograde','Forward · m/s','Along the local horizon. Negative slows you down.'],
    ['radial','Outward · m/s','Away from Earth. Negative aims towards Earth.'],
    ['normal','Normal · m/s','Across the orbit plane. Reverse the sign to tilt the other way.']
  ].map(([id,name,hint],i)=>{
    const box=tag('label')
    const field=tag('input')
    field.type='number'
    field.min=i?'-12000':'0'
    field.max=i?'12000':'7200'
    field.step='1'
    field.id=id
    field.title=hint
    field.oninput=()=>{select();queue()}
    box.append(tag('span',name),field)
    grid.append(box)
    return field
  })
  const options=(['Raise','Round','Lower'] as Preset[]).map(key=>{
    const choose=action(key,()=>select(key))
    choose.id='preset'+key
    presets.append(choose)
    return choose
  })
  let revision=0,timer=0,command='',waiting=false
  function select(key?:Preset){
    options.forEach(el=>pressed(el,el.textContent===key))
    if(!key)return
    suggestion(s,key).forEach((value,i)=>fields[i].value=String(value))
    queue(0)
  }
  function render(future?:State){
    const read=(v:State)=>[v.period?distance(v.apoapsis):'Open',distance(v.periapsis),
      v.inclination.toFixed(2)+'°',Math.floor(v.reserve)+' m/s']
    const now=read(s),after=future&&read(future)
    forecasts.replaceChildren(tag('span','Orbit'),tag('span','━ Now'),tag('span','┄ After'))
    for(const [i,label] of ['High','Low','Tilt','Δv left'].entries()){
      forecasts.append(tag('span',label),tag('b',now[i]),tag('b',after?.[i]??'—'))
    }
    if(!future){
      fuel.textContent='Available · '+Math.floor(s.reserve)+' m/s'
      controls.preview()
      return
    }
    const b=future.burn
    fuel.textContent=(s.mass-future.mass).toFixed(1)+' kg fuel  ·  '+((b.finish-b.ignition)*.05).toFixed(1)+' s burn'
    info.textContent=!future.period?'Open trajectory. You may leave Earth orbit.':
      future.periapsis<100000?'Low point crosses the atmosphere. You risk losing this rocket.':
      b.target-s.tick>1200?'Watch skips to 12 s before ignition. Fly now advances to cutoff.':
      b.ignition>b.target?'Ignition waits '+((b.ignition-b.target)*.05).toFixed(1)+' s for the turn.':
      'Fly now advances to cutoff. Watch burn lets you follow the turn and stop with X.'
    controls.preview(future)
  }
  async function forecast(ticket:number,values:Change){
    try{
      const line=values.join(' ')
      const reply=await sim.request('preview '+line)
      if(ticket!==revision||!panel.open)return
      if(!reply.preview||reply.result){
        info.textContent=reply.message||'Unable to calculate this burn.'
        return
      }
      render(reply.preview)
      command='plan '+line
      fly.disabled=watch.disabled=false
    }catch(e){if(ticket===revision)info.textContent=String(e)}
  }
  function queue(delay=140){
    clearTimeout(timer)
    const ticket=++revision
    command=''
    fly.disabled=watch.disabled=true
    render()
    if(fields.some(el=>!el.value||!el.validity.valid)){
      info.textContent='Use whole numbers and a wait of 0 to 7,200 seconds.'
      return
    }
    const values=fields.map(el=>el.valueAsNumber) as Change
    info.textContent='Simulating the turn and burn…'
    timer=window.setTimeout(()=>void forecast(ticket,values),delay)
  }
  async function accept(live:boolean){
    if(!command||waiting)return
    waiting=true
    const items=[...fields,...options,fly,watch]
    items.forEach(el=>el.disabled=true)
    try{
      await controls.commit(command,live)
    }catch(e){
      waiting=false
      items.forEach(el=>el.disabled=false)
      info.textContent=String(e)
    }
  }
  function cleanup(){
    clearTimeout(timer)
    revision++
    panel.classList.remove('charting')
    controls.close()
  }
  summary.textContent='Flight paused · Negative values reverse direction'
  contents.append(summary,presets,grid,forecasts,fuel,info,foot)
  select(s.apoapsis>430000&&s.periapsis<s.apoapsis-30000?'Round':'Raise')
  options[0].focus({preventScroll:true})
  panel.scrollTop=0
  return cleanup
}
