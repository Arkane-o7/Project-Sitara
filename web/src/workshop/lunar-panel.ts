import {$,action,button,clock,contents,distance,panel,pressed,tag,text} from './elements'
import {isBurning,type Simulator,type State,type Route} from './vehicle'

const delta=(n:number)=>Math.round(n)+' m/s'
const span=(time:number)=>time>=86400?Math.floor(time/86400)+'d '+clock(time%86400).slice(0,5):clock(time)
const canBrake=(s:State)=>!!s.journey&&s.journey.moonHeight<=8000000&&s.reserve>=.1

export function lunarHUD(s:State,route:Route|undefined,coasting:boolean){
  const j=s.journey
  button('correctMars').hidden=true
  $('#moonControls').hidden=$('#moonData').hidden=!j
  if(!j||s.landing)return
  text('remoteFuel','Δv left')
  text('remoteHeight','Moon alt.')
  text('remoteSpeed','Speed')
  text('remoteClimb','Vertical')
  text('coastMoon','Closest pass')
  text('approachMoon','Approach')
  button('approachMoon').title='Stop 10 minutes before the pass'
  button('coastMoon').title='Coast to the predicted lunar pass'
  button('coastMoon').classList.add('bright')
  button('halfMoon').classList.remove('bright')
  const burning=isBurning(s)
  const ahead=route&&route.arrival>s.tick&&!j.captured
  const brake=canBrake(s)
  const captured=j.captured
  const approaching=j.outward<0
  text('lunarHeight',distance(j.moonHeight))
  text('lunarSpeed',delta(j.speed))
  text('lunarClimb',delta(j.outward))
  text('lunarFuel',Math.floor(s.reserve)+' m/s')
  text('lunarHighLabel',captured?'Moon high':'Earth alt.')
  text('lunarHigh',distance(captured?j.apoapsis:s.height))
  text('lunarLowLabel',captured?'Moon low':ahead?'Pass est.':'Closest')
  text('lunarLow',captured?distance(j.periapsis):ahead&&route.height<=0?'Impact':distance(ahead?route.height:j.minimum))
  text('moonPhase',coasting?'Coasting':burning?'Brake':captured?'Lunar orbit':ahead?'Until pass':route&&route.arrival===s.tick?'Closest pass':approaching?'Approach':'Departure')
  text('toPass',burning?delta(s.burn.delivered):captured?span(j.period):ahead?span((route.arrival-s.tick)*.05):distance(j.moonHeight))
  button('stopCoast').hidden=!coasting
  button('stopBrake').hidden=!burning
  button('halfMoon').hidden=coasting||burning||!!(ahead&&route.arrival-s.tick<=1200)
  text('halfMoon',ahead?'Halfway':captured?'¼ orbit':brake?'+5 min':'+1 hour')
  button('approachMoon').hidden=coasting||burning||!ahead||route.arrival-s.tick<=12000
  button('coastMoon').hidden=coasting||burning||!ahead
  button('moonLap').hidden=coasting||burning||!captured
  button('lunarBrake').hidden=coasting||burning||!brake
  text('lunarBrake',captured?'Adjust':'Brake')
  button('lunarBrake').classList.toggle('bright',!captured)
  button('moonLap').classList.toggle('bright',captured)
}
export function interval(s:State,route?:Route){
  if(s.journey?.captured)return Math.round(s.journey.period*5)
  if(route&&route.arrival>s.tick)return Math.ceil((route.arrival-s.tick)/2)
  return canBrake(s)?6000:72000
}

type Controls={
  preview:(s?:State,route?:Route)=>void
  commit:(command:string,watch:boolean)=>Promise<void>
  close:()=>void
}

// All values in this panel are predictions from a copy of the current
// vehicle. The actual burn starts with the same integer pilot command.
export function lunarPanel(sim:Simulator,s:State,controls:Controls){
  panel.classList.add('charting','moonPlan')
  const j=s.journey
  const heading=tag('div',j?'Brake opposite your motion around the Moon.':'Aim ahead of the moving Moon. The dotted line is your forecast.','orbitHeading')
  const summary=tag('div','','moonSummary')
  const bar=tag('div','','presets')
  const grid=tag('div','','burnGrid')
  const msg=tag('p')
  msg.id='planAdvice'
  msg.setAttribute('role','status')
  let serial=0,timer=0,command='',committing=false
  const fly=action(j?'Brake now':'Depart',()=>void accept(false),'bright')
  fly.id='flyMoon'
  const watch=action('Watch burn',()=>void accept(true))
  watch.id='watchMoon'
  const footer=tag('div','','burnFooter')
  footer.append(watch,fly)
  function field(id:string,label:string,min:number,max:number,initial:number,step:number,hint:string){
    const box=tag('label')
    const el=tag('input')
    el.id=id
    el.type='number'
    el.title=hint
    el.step=String(step)
    el.min=String(min)
    el.max=String(max)
    el.value=String(initial)
    el.oninput=()=>queue()
    box.append(tag('span',label),el)
    grid.append(box)
    return el
  }
  const fields=j?[
    field('brakeSpeed','Slow by · m/s',0,Math.floor(s.reserve*100)/100,0,.01,'Enter 0 for the suggested braking burn.')
  ]:[
    field('passHeight','Pass · km',50,5000,200,1,'Target height above the mean lunar surface.'),
    field('trim','Forward · m/s',-20,20,0,.01,'Small changes to the calculated departure speed can move the pass by hundreds of kilometres.'),
    field('upTrim','Outward · m/s',-200,200,0,.01,'Fine-tune the departure speed away from Earth.')
  ]
  let suggested=true
  const values=()=>fields.map(el=>el.valueAsNumber)
  const presets=j?['Suggested','Half','Full']:['Low · 100','200 km','High · 800']
  const buttons=presets.map((label,index)=>{
    const b=action(label,()=>{
      if(j){
        fields[0].value=index===0?'0':String(Math.floor(s.reserve*(index===1?50:100))/100)
      }else{
        fields[0].value=String([100,200,800][index])
        fields[1].value=fields[2].value='0'
      }
      queue(0)
    })
    if(j&&index===0)b.id='suggestBrake'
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
      const v=reply.preview,c=reply.course
      if(reply.result||!v||!v.journey||(!j&&!c)){
        msg.textContent=reply.message||'This burn is unavailable.'
        return
      }
      const b=v.burn
      const path=c&&{...c,arrival:v.tick+c.ticks}
      const flyby=v.journey
      summary.replaceChildren()
      if(path){
        read('Ignition in',span((b.ignition-s.tick)*.05))
        read('Travel time',span(path.seconds))
        read('Closest pass',path.height<=0?'Impact':distance(path.height),path.height<=0)
        read('Pass speed',delta(path.speed))
        msg.textContent=path.height<=0?'Impact predicted. Clear your corrections or raise the pass.':
          path.height>8000000?'Distant flyby. Reduce the corrections to get within braking range.':
          'Depart advances to cutoff. Watch burn lets you stop with X.'
        command=path.command
      }else{
        if(suggested)fields[0].value=b.delivered.toFixed(2)
        read('Speed now',delta(j!.speed))
        read('At cutoff',delta(flyby.speed))
        read('Low point',distance(flyby.periapsis),flyby.periapsis<=0)
        read('High point',flyby.period?distance(flyby.apoapsis):'Open')
        msg.textContent=flyby.periapsis<=0?'Impact risk. Reduce the braking speed.':
          flyby.captured?'Bound lunar orbit. Check the new high and low points before committing.':
          'Flyby. You need more braking to stay in orbit.'
        command=line.replace('checkbrake','brake')
      }
      read('Burn',b.delivered.toFixed(2)+' m/s')
      read('Left at cutoff',Math.floor(v.reserve)+' m/s')
      controls.preview(v,path)
      fly.disabled=watch.disabled=false
    }catch(e){if(id===serial)msg.textContent=String(e)}
  }
  function queue(delay=165){
    clearTimeout(timer)
    const id=++serial
    fly.disabled=watch.disabled=true
    command=''
    summary.replaceChildren()
    controls.preview()
    const [height,x,y]=values()
    suggested=!!j&&height===0
    buttons.forEach((b,i)=>pressed(b,j?(i===0&&suggested||i>0&&height===Math.floor(s.reserve*(i===1?50:100))/100):
      height===[100,200,800][i]&&!x&&!y))
    if(fields.some(el=>!el.value||!el.validity.valid)){
      msg.textContent=j?'Choose up to '+(Math.floor(s.reserve*100)/100)+' m/s with two decimal places.':
        'Use 50–5,000 whole km. Forward ±20 m/s, outward ±200 m/s.'
      return
    }
    const line=j?'checkbrake '+Math.round(height*100):'course '+[height,Math.round(x*100),Math.round(y*100)].join(' ')
    msg.textContent=j?'Checking the braking orbit…':'Matching the burn to the moving Moon…'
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
  contents.append(heading,bar,grid,summary,msg,footer)
  queue(0)
  buttons[j?0:1].focus({preventScroll:true})
  panel.scrollTop=0
  return ()=>{
    serial++
    clearTimeout(timer)
    panel.classList.remove('charting','moonPlan')
    controls.close()
  }
}
