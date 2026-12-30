import {hint} from './keyboard'
import type {Command,OrbitMark,Pilot,Snapshot} from './pilot'
import {selector as $} from './platform'
import './coast.css'

type Kind=OrbitMark['kind']
const order:Kind[]=['north','low','south','high']
const names={north:'Northbound equator',south:'Southbound equator',low:'Low point',high:'High point'}
const pinLabels={north:'North ↑',south:'South ↓',low:'Low',high:'High'}
const control=(id:string)=>$<HTMLButtonElement>('#'+id)
const label=(el:Element,text:string)=>{if(el.textContent!==text)el.textContent=text}
const mmss=(seconds:number)=>{
  const whole=Math.max(0,Math.round(seconds))
  return Math.floor(whole/60)+':'+String(whole%60).padStart(2,'0')
}

export function coastPanel(pilot:Pilot,canvas:HTMLCanvasElement,act:(name:Command,value:number)=>Promise<void>,refresh:()=>void){
  const globe=$('#orbit'),pane=$('#coastPane'),opener=control('mapCoast'),back=control('coastBack')
  const early=control('coastEarly'),at=control('coastAt'),go=control('coastExecute')
  const burn=control('coastBurn')
  const status=$('#coastStatus'),help=$('#coastHint')
  const rows=order.map(kind=>{
    const button=control('coast'+kind[0].toUpperCase()+kind.slice(1))
    button.title=names[kind]
    button.onclick=()=>{pick(kind);update()}
    return {kind,button,value:button.querySelector('b')!}
  })
  let showing=false,pending=false,lead=240,chosen:Kind|undefined,epoch=0
  let arrival=0
  let marker:OrbitMark|undefined
  function points(){
    const p=pilot.forecast,f=pilot.state
    if(p&&p.target==='stack'&&p.tick===f.tick&&p.events===f.events)return p.marks??[]
    return []
  }
  function pick(kind?:Kind){
    const m=points().find(point=>point.kind===kind)
    arrival=0
    chosen=m?.kind
    epoch=m?Number(pilot.state.tick)+m.offset*20:0
  }
  function focus(){canvas.focus({preventScroll:true})}
  function close(){
    showing=false
    marker=undefined
    globe.classList.remove('coasting')
    pane.hidden=true
  }
  function toggle(){
    if(showing)close()
    else if(!opener.hidden){
      showing=true
      lead=240
      // Settle the map at live speed for an explicit choice. Reopening
      // during a coast must not cancel an already recorded command.
      const f=pilot.state
      if(!f.coastEnd&&f.requested>1)void act('rate',1)
      const marks=points()
      pick(f.coastEnd?undefined:(marks.find(p=>p.offset>=lead+1)??marks[0])?.kind)
      update()
    }
    // Reset map framing immediately, even with the flight clock paused.
    refresh()
    focus()
  }
  function advice(f:Snapshot,until:number,arrived:boolean){
    if(f.paused)return ['Paused',f.coastEnd?'Cancel at any time':'Resume to coast']
    if(f.coastEnd)return ['1× in '+mmss(until),'Cancel at any time']
    if(arrived){
      if(marker&&lead)return ['On approach',mmss(marker.offset)+' to point']
      return [Number(f.tick)-epoch<20?'At point':'Past point','Select next point']
    }
    if(!marker)return ['Choose a point',hint('Select · A/D')]
    if(until<1)return lead?['Too close for 4 min','Try At point']:['Point reached',hint('Next · A/D')]
    if(!f.canCoast){
      if(f.home.armed||f.home.window?.pending)return ['Return planned','Check return orders']
      if(f.steering.mode!=='drift'&&!f.steering.locked)return ['Turning','Wait for lock']
      if(f.steering.lockTick&&Number(f.tick)-Number(f.steering.lockTick)<40)return ['Lock acquired','Wait two seconds']
      return ['Coast unavailable','Check flight duties']
    }
    const km=(Math.hypot(...marker.r)-f.radius)/1000
    return ['Coast for '+mmss(until),km.toFixed(1)+' km · forecast']
  }
  function update(){
    pane.hidden=!showing
    globe.classList.toggle('coasting',showing)
    if(!showing)return
    const f=pilot.state,running=!!f.coastEnd,marks=points()
    const now=Number(f.tick)
    marker=marks.find(m=>m.kind===chosen&&Math.abs(now+20*m.offset-epoch)<10)
    for(const {kind,button,value} of rows){
      const point=marks.find(m=>m.kind===kind)
      const text=point?'+'+mmss(point.offset):'—'
      label(value,text)
      button.disabled=pending||running||!point
      button.setAttribute('aria-label',names[kind]+(point?' in '+Math.round(point.offset)+' seconds':' unavailable'))
      button.setAttribute('aria-pressed',String(!!marker&&marker.kind===kind))
    }
    at.disabled=early.disabled=running||pending
    // An outside save carries the deadline alone. Do not infer a
    // particular target or lead from a similar-looking clock value.
    const timingKnown=!running||arrival===Number(f.coastEnd)
    early.setAttribute('aria-pressed',String(lead>0&&timingKnown))
    at.setAttribute('aria-pressed',String(!lead&&timingKnown))
    const until=running?(Number(f.coastEnd)-now)/20:(marker?.offset??0)-lead
    const arrived=!running&&arrival>0&&now>=arrival&&now<epoch+20*15&&
      pilot.events.some(e=>e.kind==='coast-arrived'&&Number(e.tick)===arrival)
    burn.hidden=!arrived
    go.hidden=arrived
    label(burn,hint('Orbit burn · V'))
    const [title,detail]=advice(f,until,arrived)
    label(status,title)
    label(help,detail)
    go.classList.toggle('stop',running)
    label(go,running?'Stop · Enter':'Coast · Enter')
    go.disabled=arrived||pending||!running&&(!marker||until<1||!f.canCoast||f.paused)
  }
  async function execute(){
    if(pending||!showing)return
    update()
    if(go.disabled)return
    const f=pilot.state
    // Only the absolute world tick becomes an order. Recheck the same
    // physical point so a passed crossing cannot roll to a different lap.
    const destination=f.coastEnd?0:Number(f.tick)+Math.floor(marker!.offset*20)-lead*20
    arrival=destination
    pending=true
    update()
    focus()
    try{await act('coast',destination)}
    finally{pending=false;update()}
  }
  opener.onclick=back.onclick=toggle
  burn.onclick=()=>control('mapPlan').click()
  early.onclick=()=>{arrival=0;lead=240;update()}
  at.onclick=()=>{arrival=0;lead=0;update()}
  go.onclick=execute
  for(const b of [early,at,...rows.map(r=>r.button)])b.addEventListener('click',e=>{if(e.detail)focus()})
  function key(k:string){
    if(k==='j'&&(showing||!opener.hidden))toggle()
    else if(!showing)return false
    else if(k==='escape')toggle()
    else if(k==='enter')void execute()
    else if(k==='w')early.click()
    else if(k==='s')at.click()
    else if(k==='a'||k==='d'){
      const enabled=rows.filter(r=>!r.button.disabled)
      const i=enabled.findIndex(r=>r.kind===chosen)
      if(enabled.length){
        const next=k==='a'?Math.max(0,i)-1:i+1
        enabled[(next+enabled.length)%enabled.length].button.click()
      }
    }else if(k!=='g')return false
    return true
  }
  function sync(f:Snapshot,live:boolean,composing:boolean){
    const allowed=live&&f.role===1&&f.phase==='orbit'&&pilot.mapBody===0&&!f.manoeuvre?.running&&
      !globe.classList.contains('plotting')&&!globe.classList.contains('charting')
    if(!allowed&&!composing)close()
    opener.hidden=!allowed
    const remaining=f.coastEnd?mmss((Number(f.coastEnd)-Number(f.tick))/20):''
    opener.classList.toggle('counting',!!remaining)
    label(opener,hint('Coast · J')+(remaining?'\n1× in '+remaining:''))
    label(back,hint('Map · J'))
    update()
  }
  return {sync,key,active:()=>showing,position:()=>marker?.r,
    label:()=>marker?pinLabels[marker.kind]:'',element:pane}
}
