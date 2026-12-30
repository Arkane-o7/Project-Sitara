import type {Command,OrbitPreview,Pilot,Snapshot} from './pilot'
import {selector as $} from './platform'
import {hint} from './keyboard'
import {orbitProfile} from './orbit-profile'
import './manoeuvre.css'

const button=(id:string)=>$<HTMLButtonElement>('#'+id)
const write=(el:Element,s:string)=>{if(el.textContent!==s)el.textContent=s}
const field=(id:string,s:string)=>write($('#arc'+id),s)
const km=(m:number)=>(m/1000).toFixed(1)
const degrees=(r:number)=>(r*180/Math.PI).toFixed(3)
const direction=(normal:boolean,positive:boolean)=>normal?(positive?'Normal':'Anti-normal'):(positive?'Prograde':'Retrograde')
const kg=(n:number)=>n.toFixed(1)+' kg'
const active=(f:Snapshot)=>f.steering.active&&f.role===1
const messages={
  power:'Main power lost',alignment:'Alignment lost',handover:'Pilot changed',
  failure:'Flight ended',pilot:'Manual cutoff',complete:'Burn complete',burning:'Burning'
}
type Act=(key:Command,value:number)=>Promise<void>
type Actions={enter:()=>void;leave:()=>void;read:()=>void;refresh:()=>void;act:Act}

export function orbitBurn(pilot:Pilot,canvas:HTMLCanvasElement,actions:Actions){
  const orbit=$('#orbit'),panel=$('#orbitPanel'),plot=$('#arcPlot'),inputs=$('#arcInputs')
  const open=button('planOrbit'),map=button('mapPlan'),back=button('arcBack')
  const fire=button('arcExecute'),cut=button('cutOrbit'),again=button('arcAgain')
  const pro=button('arcPro'),retro=button('arcRetro'),tilt=button('arcTilt')
  const less=button('arcLess'),more=button('arcMore'),slider=$<HTMLInputElement>('#arcTime')
  const profile=document.querySelector<SVGPathElement>('#arcProfile')!
  const passive=document.querySelector<SVGPathElement>('#arcPassive')!
  let showing=false,fromMap=false,normal=false,seconds=60,editingAfter:string|undefined
  let waiting=false,drawn:OrbitPreview|undefined
  const focus=()=>canvas.focus({preventScroll:true})
  const reviewing=(f:Snapshot)=>f.manoeuvre&&(f.manoeuvre.running||f.manoeuvre.start!==editingAfter)
  function clear(){
    pilot.preview=drawn=undefined
    pilot.burnPlan=null
    showing=false
  }
  function toggle(){
    const f=pilot.state
    if(!active(f))return
    if(showing){
      clear()
      if(fromMap)actions.refresh()
      else actions.leave()
    }else{
      fromMap=pilot.mapBody!==null
      showing=true
      editingAfter=undefined
      pilot.burnPlan=f.manoeuvre?null:{seconds,normal}
      if(f.requested>1)void actions.act('rate',1)
      if(fromMap){
        pilot.mapBody=0
        actions.refresh()
        actions.read()
      }else actions.enter()
    }
    focus()
  }
  function choose(next:number,axis=normal){
    if(!showing||waiting||!next||Math.abs(next)>Number(slider.max))return
    if(pilot.burnPlan?.seconds===next&&pilot.burnPlan.normal===axis)return
    normal=axis
    seconds=next
    pilot.preview=drawn=undefined
    pilot.burnPlan={seconds,normal}
    actions.refresh()
    actions.read()
  }
  function steer(direction:number){
    choose(direction*Math.abs(seconds))
  }
  function execute(){
    const f=pilot.state,p=pilot.preview
    if(waiting||f.paused||!active(f))return
    const cutting=f.manoeuvre?.running
    if(!cutting&&(!showing||!p||p.seconds!==seconds||!!p.plane!==normal||!['point','ready'].includes(p.gate)))return
    const align=!cutting&&p?.gate==='point'
    const change=cutting?!!f.manoeuvre?.plane:normal
    const target=change?(seconds>0?7:8):(seconds>0?2:5)
    const value=cutting?0:align?target:seconds
    waiting=true
    focus()
    void actions.act(align?'pointing':change?'planeBurn':'manoeuvre',value).finally(()=>{
      waiting=false
      actions.refresh()
    })
  }
  open.onclick=map.onclick=back.onclick=toggle
  tilt.onclick=()=>choose(seconds,!normal)
  pro.onclick=()=>steer(1)
  retro.onclick=()=>steer(-1)
  less.onclick=()=>choose(Math.sign(seconds)*Math.max(1,Math.abs(seconds)-5))
  more.onclick=()=>choose(Math.sign(seconds)*Math.min(Number(slider.max),Math.abs(seconds)+5))
  slider.oninput=()=>choose(Math.sign(seconds)*slider.valueAsNumber)
  // Keep Tab navigation on its chosen control. After a pointer selection
  // return shortcuts to the viewport, including Enter to align or ignite.
  for(const control of [pro,retro,tilt,less,more])control.addEventListener('click',e=>{
    if(e.detail)focus()
  })
  slider.onpointerup=()=>focus()
  fire.onclick=cut.onclick=execute
  again.onclick=()=>{
    const a=pilot.state.manoeuvre
    if(!a||a.running)return
    editingAfter=a.start
    choose(a.seconds,!!a.plane)
    pro.focus({preventScroll:true})
  }

  function key(k:string){
    const f=pilot.state
    if(!active(f))return false
    if(k==='v')toggle()
    else if(k==='enter'&&(!fire.disabled&&showing||f.manoeuvre?.running))execute()
    else if(k==='escape'&&showing)toggle()
    else if(showing&&['w','s','a','d','g','q'].includes(k)){
      if(!reviewing(f)){
        if(k==='q')tilt.click()
        if(k==='w')more.click()
        if(k==='s')less.click()
        if(k==='a')pro.click()
        if(k==='d')retro.click()
      }
    }else return false
    return true
  }

  function graph(p:OrbitPreview){
    const coast=pilot.forecast
    if(!coast||coast.target!=='stack'||coast.tick!==p.tick)return
    if(drawn!==p){
      const data=orbitProfile(coast.path,p.path,pilot.state.radius,p.plane?pilot.state:undefined)
      if(!data)return
      field('Metric',p.plane?'Cross-track':'Altitude')
      const detail=data.peak===undefined?'Altitude above the reference sphere.':
        'Separation from the coast along the orbit pole at ignition. Largest sampled gap '+data.peak.toFixed(2)+' km.'
      plot.title=detail
      plot.setAttribute('aria-description',detail)
      $('#arcPeak').hidden=data.peak===undefined
      if(data.peak!==undefined)field('Peak','Peak gap '+data.peak.toFixed(2)+' km')
      profile.setAttribute('d',data.burn)
      passive.setAttribute('d',data.coast)
      field('Upper',data.max+' km')
      field('Lower',data.min+' km')
      field('Span','+'+(data.span/60).toFixed(1)+' min')
      drawn=p
    }
    plot.hidden=false
  }
  function compare(baseHigh:number,baseLow:number,high:number,low:number){
    field('HighBase',km(baseHigh))
    field('LowBase',km(baseLow))
    field('High',km(high))
    field('Low',km(low))
  }
  function labels(tilted:boolean,live=false){
    field('HighLabel',tilted?'Inclination':'Apogee')
    field('LowLabel',tilted?'Plane tilt':'Perigee')
    field('First',(live?'Orbit':'Cutoff')+' · '+(tilted?'°':'km'))
  }
  function angles(left:number,leftTilt:number,right:number,rightTilt:number|null){
    field('HighBase',degrees(left))
    field('LowBase',degrees(leftTilt))
    field('High',degrees(right))
    field('Low',rightTilt===null?'—':degrees(rightTilt))
  }
  function showBurn(f:Snapshot,a:NonNullable<Snapshot['manoeuvre']>){
    const remaining=Math.abs(a.seconds)-(Number(f.tick)-Number(a.start))/20
    const live=a.running
    field('Title',live?'Burning':messages[a.reason])
    field('Status',direction(!!a.plane,a.seconds>0)+' · '+
      (live?remaining.toFixed(1)+' s left':((Number(a.stop)-Number(a.start))/20).toFixed(1)+' s'))
    field('Before','Plan')
    field('After',live?'Now':'Flown')
    labels(!!a.plane,live)
    if(a.plane)angles(a.plane.inclination,a.plane.tilt,a.plane.actualInclination??f.inclination!,a.plane.actualTilt??a.plane.currentTilt??null)
    else compare(a.apogee,a.perigee,a.actualApogee??f.apogee!,a.actualPerigee??f.perigee)
    field('Impulse',a.dv.toFixed(2)+' m/s')
    field('Mass',kg(a.mainKg))
    field('ReserveTitle','Jets')
    field('Reserve',a.jetKg.toFixed(3)+' kg')
    field('Hint',live?f.paused?'Paused. Resume before cutoff.':'Cut early to fly a shorter burn.':
      'Fuel left · '+kg(f.parts.find(b=>b.id==='SM')!.propellant))
    write(fire,'Cut engines · Enter')
    fire.disabled=waiting||f.paused
    if(live)editingAfter=undefined
  }
  function showPreview(f:Snapshot){
    const p=pilot.preview
    const span=Math.abs(seconds)
    field('Title',normal?'Plane burn':'Orbit burn')
    tilt.title=hint('Tilt the orbital plane · Q')
    tilt.setAttribute('aria-pressed',String(normal))
    write(pro,direction(normal,true))
    write(retro,direction(normal,false))
    pro.title=normal?'Fire toward the orbital pole. At a northbound equator crossing this increases inclination.':'Fire forward along the horizon.'
    retro.title=normal?'Fire away from the orbital pole. At a northbound equator crossing this decreases inclination.':'Fire backward along the horizon.'
    if(p)slider.max=String(p.limit)
    if(slider.valueAsNumber!==span)slider.value=String(span)
    slider.setAttribute('aria-valuetext',span+' seconds')
    field('Seconds',span+' s')
    pro.setAttribute('aria-pressed',String(seconds>0))
    retro.setAttribute('aria-pressed',String(seconds<0))
    less.disabled=waiting||span<=1
    more.disabled=waiting||span>=Number(slider.max)
    slider.disabled=pro.disabled=retro.disabled=tilt.disabled=waiting
    field('Before','Coast')
    field('After','Burn')
    labels(normal)
    field('ReserveTitle','Reserve')
    if(!p||p.seconds!==seconds||!!p.plane!==normal){
      for(const id of ['High','Low','HighBase','LowBase','Impulse','Mass','Reserve'])field(id,'—')
      field('Status','Calculating…')
      field('Hint','')
      fire.disabled=true
      write(fire,'Checking…')
      return
    }
    graph(p)
    if(p.plane)angles(p.plane.coast,0,p.plane.inclination,p.plane.tilt)
    else compare(p.coastApogee,p.coastPerigee,p.apogee,p.perigee)
    field('Impulse',p.dv.toFixed(2)+' m/s')
    field('Mass',kg(p.mainKg))
    field('Reserve',kg(p.reserveKg))
    const advice={
      ready:'Aligned · engines ready',settle:'Turning to target',point:'Preview · align first',
      power:'Restore main power',return:'Cancel return plan first',envelope:'Outside training limits',
      reserve:'Insufficient return reserve',burning:'Engine already firing',invalid:'Burn unavailable'
    }
    field('Status',f.paused?'Paused · resume to fly':advice[p.gate])
    const fuel=f.parts.find(b=>b.id==='SM')!.propellant
    field('Hint',p.gate==='settle'?'Error '+f.steering.errorDeg!.toFixed(2)+'° · 2 s steady to lock':
      p.gate==='envelope'?'Keep orbit within '+p.floor/1000+'–'+p.ceiling/1000+' km.':
      normal&&p.gate==='point'?'The same burn can raise or lower inclination as you coast.':
      kg(fuel)+' aboard · reserve for jets and return')
    write(fire,p.gate==='point'?'Align · Enter':p.gate==='settle'?'Aligning…':
      p.gate==='ready'?'Ignite · Enter':'Unavailable')
    fire.disabled=waiting||f.paused||!['point','ready'].includes(p.gate)
  }
  function sync(f:Snapshot,live:boolean,onMap:boolean,composing:boolean){
    const allowed=live&&active(f)
    const running=!!f.manoeuvre?.running
    if(showing&&!composing&&(!allowed||!onMap))clear()
    orbit.classList.toggle('plotting',showing)
    orbit.classList.toggle('canPlan',allowed&&onMap)
    plot.hidden=true
    panel.hidden=!showing
    open.hidden=!allowed||running||onMap
    cut.hidden=!allowed||onMap||!running
    cut.disabled=f.paused||waiting
    map.hidden=!allowed||!onMap||showing
    write(open,hint('Burn · V'))
    write(map,hint((running?'Burning':'Orbit burn')+' · V'))
    write(back,hint((fromMap?'Map':'Back')+' · V'))
    if(showing){
      const last=reviewing(f)
      tilt.hidden=inputs.hidden=!!last
      again.hidden=!last||running
      fire.hidden=!!last&&!running
      panel.classList.toggle('firing',running)
      if(last){
        pilot.burnPlan=null
        pilot.preview=undefined
        showBurn(f,f.manoeuvre!)
      }else showPreview(f)
    }
    return !cut.hidden
  }
  return {sync,key,clear}
}
