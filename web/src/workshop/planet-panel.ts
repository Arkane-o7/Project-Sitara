import {$,action,button,clock,contents,distance,panel,pressed,tag,text} from './elements'
import {isBurning,canCapture,canRetarget,type Simulator,type State,type PlanetRoute} from './vehicle'

const span=(t:number)=>t<86400?clock(t):Math.floor(t/86400)+'d '+clock(t%86400).slice(0,5)
const range=(n:number)=>n>=1e9?(n/1e9).toFixed(1)+' Mkm':n>=1e7?Math.round(n/1e6)+'k km':distance(n)
const velocity=(v:number)=>Math.abs(v)<10000?Math.round(v)+' m/s':(v/1000).toFixed(2)+' km/s'
const end=420*1728000
const left=(s:State)=>Math.round(end-s.world*20)
const burnable=(s:State)=>canCapture(s)&&!s.planet?.captured

// Reuse the deep-space instruments and controls. The time of closest
// approach and the start of a finite burn are distinct clock events.
export function marsCoast(s:State,c:PlanetRoute|undefined,action:'short'|'approach'|'gate'|'lap'){
  const m=s.planet
  if(!m||isBurning(s))return 0
  const pass=(c?.arrival??0)-s.tick
  const gate=(c?.gate??0)-s.tick
  const ticks=action==='lap'?(m.captured?Math.round(m.period*20):0):
    action==='approach'?(!m.captured?pass-72000:0):
    action==='gate'?(!m.captured?(gate>0?gate:pass):0):
    m.captured?Math.round(m.period*5):
    gate>72000?Math.ceil(gate/2):pass>0?0:
    m.height<1e7?6000:1728000
  return ticks>0&&ticks<=left(s)?ticks:0
}

export function planetHUD(s:State,c:PlanetRoute|undefined,coasting:boolean){
  const m=s.planet
  if(!m)return
  text('remoteFuel','Δv left')
  $('#moonControls').hidden=$('#moonData').hidden=false
  const burn=isBurning(s)
  const ahead=c&&s.tick<c.arrival&&!m.captured
  const before=ahead&&c.gate>s.tick
  const far=m.height>1e9
  const wait=before?c.gate-s.tick:ahead?c.arrival-s.tick:0
  const phase=coasting?'Coasting':burn?(m.correcting?'Correcting':'Braking'):m.captured?'Mars orbit':
    before?'Until braking':ahead&&s.tick===c.gate?'Braking point':ahead?'Until pass':m.outward<0?'Approach':'Departure'
  text('time','T+'+span(s.time))
  text('remoteHeight',far?'To Mars':'Mars alt.')
  text('lunarHeight',range(far?m.distance:m.height))
  text('remoteSpeed',far?'Sun speed':'Speed')
  text('lunarSpeed',velocity(far?m.solarSpeed:m.speed))
  text('remoteClimb',far?'Signal':'Vertical')
  text('lunarClimb',far?span(m.lightTime):velocity(m.outward))
  text('lunarFuel',Math.floor(s.reserve)+' m/s')
  text('lunarHighLabel',m.captured?'Mars high':'To Earth')
  text('lunarHigh',m.captured?distance(m.apoapsis):range(m.earthRange))
  text('lunarLowLabel',m.captured?'Mars low':ahead?'Pass est.':'Closest')
  text('lunarLow',m.captured?distance(m.periapsis):ahead&&c.height<=125000?'Entry':range(ahead?c.height:m.minimum))
  text('moonPhase',phase)
  text('toPass',burn?(m.correcting?(s.burn.delivered*1000).toFixed(1)+' mm/s':velocity(s.burn.delivered)):wait?span(wait*.05):m.captured?span(m.period):range(m.height))
  text('halfMoon',m.captured?'¼ orbit':ahead?'Halfway':m.height<1e7?'+5 min':'+1 day')
  text('approachMoon','Approach')
  text('coastMoon',before?'Braking point':'Fly past')
  text('lunarBrake','Brake')
  button('approachMoon').title='Stop an hour before the pass'
  button('coastMoon').title=before?'Coast until it is time to turn and brake':'Coast to the closest pass without braking'
  const correction=canRetarget(s,c)
  const hazard=!!ahead&&c.height<=125000
  const early=hazard&&!correction&&before&&c.intercept-s.tick>7*1728000
  button('halfMoon').classList.toggle('bright',!!early)
  button('coastMoon').classList.toggle('bright',!!before&&!(hazard&&correction||early))
  button('stopCoast').hidden=!coasting
  button('stopBrake').hidden=!burn
  button('correctMars').hidden=coasting||!correction
  button('correctMars').classList.toggle('bright',hazard)
  button('halfMoon').hidden=coasting||!marsCoast(s,c,'short')
  button('approachMoon').hidden=coasting||!marsCoast(s,c,'approach')
  button('coastMoon').hidden=coasting||!marsCoast(s,c,'gate')
  button('moonLap').hidden=coasting||!marsCoast(s,c,'lap')
  button('moonLap').classList.toggle('bright',m.captured)
  button('lunarBrake').hidden=coasting||!burnable(s)
  button('lunarBrake').classList.toggle('bright',!before)
  if(!left(s))text('advice','End of the dated flight window. Return to the hangar from Flight log.')
  else if(!coasting&&!burn&&early)text('advice','Entry risk. Choose Halfway to plan a correction.')
  else if(!coasting&&correction)text('advice',hazard?'Entry risk. Correct the pass before approach.':'Correct changes the pass. Approach skips to the final hour.')
  else if(!burn&&!coasting&&c&&c.gate===s.tick)text('advice','Brake now to enter orbit. Fly past skips the burn.')
}

type Controls={
  preview:(s?:State,route?:PlanetRoute)=>void
  commit:(command:string,watch:boolean)=>Promise<void>
  close:()=>void
}

export function planetPanel(sim:Simulator,s:State,controls:Controls,current?:PlanetRoute){
  panel.classList.add('charting','planetPlan')
  const correction=canRetarget(s,current)
  const m=correction?undefined:s.planet
  const heading=tag('div',correction?'Trim the pass with two small jets. Angle turns the approach away from the sunlit side.':m?'Turn the probe and slow down before the pass.':'Plan the crossing from your parking orbit.','orbitHeading')
  const summary=tag('div','','moonSummary')
  const bar=tag('div','','presets')
  const main=tag('div','','burnGrid')
  const details=tag('details')
  details.id='marsFine'
  const fine=tag('div','','burnGrid')
  details.append(tag('summary','Fine adjustments'),fine)
  const msg=tag('p')
  msg.id='planAdvice'
  msg.setAttribute('role','status')
  let serial=0,timer=0,command='',committing=false
  const fly=action(correction?'Correct now':m?'Brake now':'Depart',()=>void accept(false),'bright')
  fly.id='flyMars'
  const watch=action('Watch burn',()=>void accept(true))
  watch.id='watchMars'
  const footer=tag('div','','burnFooter')
  footer.append(watch,fly)
  function field(id:string,label:string,min:number,max:number,value:number,step:number,hint:string,holder=main){
    const box=tag('label'),el=tag('input')
    Object.assign(el,{id,type:'number',min:String(min),max:String(max),step:String(step),title:hint,value:String(value)})
    el.oninput=()=>queue()
    box.append(tag('span',label),el)
    holder.append(box)
    return el
  }
  const fields=m?[field('redBrake','Slow by · m/s',0,Math.floor(s.reserve*100)/100,0,.01,'Enter zero for guidance.')]:[
    correction?field('redAngle','Angle · °',-180,180,0,1,'Rotate the target about the arrival velocity. Zero faces the Sun.'):
      field('redDays','Travel · days',230,294,268,1,'Days from now to the encounter.'),
    field('redPass','Pass · km',180,6000,correction?500:400,1,'Target above the mean surface before braking.'),
    field('redTrim','Forward · mm/s',-250,250,0,1,correction?'Speed along the solar orbit.':'Extra speed along the orbit at departure.',fine),
    field('redUp','Outward · mm/s',-2500,2500,0,1,correction?'Speed away from the Sun.':'Extra speed away from Earth at departure.',fine)
  ]
  const presets=correction?['500 km','Side pass','High pass']:m?['Suggested','Half Δv','Full Δv']:['245 days','268 days','High pass']
  const targets=correction?[[0,500,0,0],[90,500,0,0],[0,1600,0,0]]:m?[[0],[Math.floor(s.reserve*50)/100],[Math.floor(s.reserve*100)/100]]:
    [[245,400,0,0],[268,400,0,0],[268,1600,0,0]]
  const buttons=presets.map((label,index)=>{
    const b=action(label,()=>{
      fields.forEach((el,k)=>el.value=String(targets[index][k]))
      queue(0)
    })
    if(m&&index===0)b.id='suggestCapture'
    bar.append(b)
    return b
  })
  function read(label:string,value:string,warning=false){
    summary.append(tag('span',label),tag('b',value,warning?'risk':''))
  }
  async function predict(id:number,line:string){
    try{
      const reply=await sim.request(line)
      if(id!==serial||!panel.open)return
      const v=reply.preview,c=reply.planetRoute,p=v?.planet
      if(reply.result||!v||!p||(!m&&!c)){
        msg.textContent=reply.message||'Update the shared pilot to fly this mission.'
        return
      }
      const b=v.burn
      const path=c&&{...c,arrival:v.tick+c.ticks,gate:v.tick+c.brakeAt}
      if(path){
        read('Ignition in',span((b.ignition-s.tick)*.05))
        read(correction?'Correction':'Departure burn',correction?b.delivered.toFixed(3)+' m/s':velocity(b.delivered))
        read('Closest pass',path.height<=125000?'Entry':range(path.height),path.height<=125000)
        read('At Mars',velocity(path.speed))
        read('Braking estimate',velocity(path.brake),path.brake>v.reserve)
        read(correction?'Δv left':'Probe capacity',velocity(v.reserve))
        msg.textContent=path.height<=125000?'The probe will enter the atmosphere. Reset the trims or raise the pass.':
          path.height>7000000?'Flyby only. Reduce the trims to get closer to Mars.':
          path.brake>v.reserve?'The probe may run out of fuel. Try a lower pass or a slower crossing.':
          correction?'Correct now runs to cutoff. Watch burn lets you cancel with X and see the revised pass.':
          'Depart runs to probe release. Watch burn lets you interrupt with X.'
        command=path.command
      }else{
        if(fields[0].valueAsNumber===0)fields[0].value=b.delivered.toFixed(2)
        read('Speed at cutoff',velocity(p.speed))
        read('Low point',distance(p.periapsis),p.periapsis<=125000)
        read('High point',p.period?distance(p.apoapsis):'Open',!p.captured)
        read('Burn time',span((b.finish-b.ignition)*.05))
        read('Fuel left',p.propellant.toFixed(1)+' kg')
        read('Δv left',velocity(v.reserve))
        msg.textContent=p.entry||p.periapsis<=125000?'Atmosphere risk. Change the braking speed or timing.':
          p.captured?'Closed Mars orbit. Choose Brake now or watch the burn.':
          'This burn leaves an open or very wide trajectory. Try Suggested to aim for orbit.'
        command=line.replace('trycapture','capture')
      }
      controls.preview(v,path)
      fly.disabled=watch.disabled=false
    }catch(e){if(id===serial)msg.textContent=String(e)}
  }
  function queue(delay=180){
    clearTimeout(timer)
    const id=++serial
    fly.disabled=watch.disabled=true
    command=''
    summary.replaceChildren()
    controls.preview()
    const values=fields.map(el=>el.valueAsNumber)
    buttons.forEach((b,i)=>pressed(b,values.every((v,k)=>v===targets[i][k])))
    if(fields.some(el=>!el.value||!el.validity.valid)){
      msg.textContent=correction?'Choose −180° to 180° and 180–6,000 km. Trims use whole mm/s.':m?'Enter up to '+(Math.floor(s.reserve*100)/100)+' m/s with two decimal places.':
        'Choose 230–294 whole days and 180–6,000 km. Trims use whole mm/s.'
      return
    }
    const line=correction&&current?'retarget '+[current.intercept,values[1],values[0],values[2],values[3]].join(' '):
      m?'trycapture '+Math.round(values[0]*100):'red '+values.join(' ')
    msg.textContent=correction?'Solving a new approach…':m?'Checking the braking orbit…':'Calculating a departure for your rocket…'
    timer=window.setTimeout(()=>void predict(id,line),delay)
  }
  async function accept(live:boolean){
    if(!command||committing)return
    committing=true
    const items=[...buttons,...fields,fly,watch]
    items.forEach(b=>b.disabled=true)
    try{await controls.commit(command,live)}
    catch(e){
      committing=false
      items.forEach(b=>b.disabled=false)
      msg.textContent=String(e)
    }
  }
  contents.append(heading,bar,main)
  if(!m)contents.append(details)
  contents.append(summary,msg,footer)
  queue(0)
  buttons[m||correction?0:1].focus({preventScroll:true})
  panel.scrollTop=0
  return ()=>{
    serial++
    clearTimeout(timer)
    panel.classList.remove('charting','planetPlan')
    controls.close()
  }
}
