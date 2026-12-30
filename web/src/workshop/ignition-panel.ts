import './ignition.css'
import {action,contents,panel,pressed,tag} from './elements'
import type {Design,Reading,Simulator,State} from './vehicle'

type Trial={delay:number,end:State,trace:Reading[],color:string,dash:number[]}
type Metric='Height'|'Speed'|'Load'
const units={Height:'km',Speed:'m/s',Load:'g'}
const style:[string,number[]][]=[
  ['#93d1ff',[]],['#8de6be',[7,4]],['#ffae62',[]],['#d7b5ff',[3,3]],['#ff9494',[10,3,2,3]],['#ffe17e',[12,4]]
]
function stamp(t:number){return 'T+'+t+' s'}
function start(t:number){return t<0?'No start':t===0?'Liftoff':stamp(t)}
function result(t:Trial){
  const s=t.end
  return s.inserted?'Orbit':s.phase==='ready'?'No lift':s.phase==='impact'?'Impact':s.phase==='breakup'?'Breakup':'No orbit'
}
const value=(kind:Metric,t:Trial,r:Reading)=>kind==='Height'?
  (Math.hypot(r[1],r[2],r[3])-t.end.radius)*.001:kind==='Speed'?r[4]:r[7]
const precision={Height:1,Speed:0,Load:2}

// Read from the shared sample grid. A lost flight ends at its last real point.
function read(t:Trial,seconds:number){
  const i=t.trace.findIndex(r=>r[0]===seconds*20)
  return i>=0?t.trace[i]:undefined
}

function plot(trials:Trial[],canvas:HTMLCanvasElement,kind:Metric,seconds:number,horizon:number,pick?:number){
  const ctx=canvas.getContext('2d')
  const w=canvas.clientWidth,h=canvas.clientHeight
  if(!ctx||!w||!h)return
  const density=Math.min(2,devicePixelRatio)
  canvas.width=Math.round(w*density)
  canvas.height=Math.round(h*density)
  ctx.scale(density,density)
  const maximum=Math.max(1,...trials.flatMap(t=>t.trace.map(r=>value(kind,t,r))))
  const unit=10**(Math.floor(Math.log10(maximum))-1)
  const top=Math.ceil(maximum/unit)*unit
  const x=(s:number)=>7+(w-14)*s/horizon
  const y=(v:number)=>h-21-Math.max(0,v)/top*(h-34)
  ctx.lineWidth=1
  ctx.strokeStyle='#a2cbf023'
  ctx.font='11px SFMono-Regular, Consolas, monospace'
  ctx.fillStyle='#c0d3e8'
  ctx.beginPath()
  for(let i=0;i<=4;i++){
    const a=i/4
    ctx.moveTo(7,y(a*top));ctx.lineTo(w-7,y(a*top))
    ctx.moveTo(x(a*horizon),13);ctx.lineTo(x(a*horizon),h-21)
    if(w<360&&i%2)continue
    ctx.textAlign=i===0?'left':i===4?'right':'center'
    ctx.fillText(a*horizon+' s',x(a*horizon),h-5)
  }
  ctx.stroke()
  ctx.textAlign='left'
  ctx.fillText(Number(top.toPrecision(4))+' '+units[kind],9,12)
  const marker=x(seconds)
  ctx.beginPath()
  ctx.strokeStyle='#e4eff7b8'
  ctx.moveTo(marker,9);ctx.lineTo(marker,h-17);ctx.stroke()
  const list=pick===undefined?trials:[...trials.filter(t=>t.delay!==pick),...trials.filter(t=>t.delay===pick)]
  ctx.lineJoin='round'
  for(const t of list){
    if(t.end.phase==='ready')continue
    ctx.beginPath()
    ctx.globalAlpha=pick===undefined||pick===t.delay?1:.32
    ctx.setLineDash(t.dash)
    ctx.lineWidth=pick===t.delay?3:2
    ctx.strokeStyle=t.color
    for(const r of t.trace)ctx.lineTo(x(r[0]*.05),y(value(kind,t,r)))
    ctx.stroke()
    ctx.setLineDash([])
    ctx.fillStyle=t.color
    const point=read(t,seconds)
    const dot=(r:Reading,size:number)=>{
      ctx.beginPath()
      ctx.arc(x(r[0]*.05),y(value(kind,t,r)),size,0,2*Math.PI)
      ctx.fill()
    }
    if(point)dot(point,3.5)
    dot(t.trace.at(-1)!,2.5)
  }
}

export function timingPanel(sim:Simulator,d:Design,fleet:boolean,apply:(delay:number)=>void){
  let closed=false
  let observer:ResizeObserver|undefined
  const current=d.coreDelay??0
  const choices=[0,60,111,135,-1]
  if(!choices.includes(current))choices.splice(choices.findIndex(n=>n>current),0,current)
  const trials:Trial[]=[]
  const container=tag('div')
  container.id='startTrials'
  container.setAttribute('aria-busy','true')
  const title=tag('p',d.name+' · Guidance and auto stage · '+(fleet?'Fleet clock':'Solo flight'))
  const status=tag('p')
  status.setAttribute('role','status')
  contents.append(title,status,container)
  panel.classList.add('starting')
  panel.scrollTop=0
  async function calculate(){
    for(const [i,n] of choices.entries()){
      status.textContent='Testing '+(i+1)+' of '+choices.length+' · '+start(n)
      const reply=await sim.request('trial '+n+' '+Number(fleet))
      if(closed||!panel.open)return
      if(reply.result||!reply.preview||!reply.trace?.length)throw Error(reply.message||'No flight samples available.')
      const [color,dash]=style[i]
      trials.push({delay:n,end:reply.preview,trace:reply.trace,color,dash})
    }
    status.textContent='Choose a row to set ignition. No start leaves the decision to you.'
    let kind:Metric='Height',pick:number|undefined
    const rail=tag('div','','trialRail')
    const sample=tag('span','','compareTime')
    const canvas=tag('canvas')
    canvas.id='startChart'
    canvas.setAttribute('role','img')
    const horizon=Math.max(120,Math.ceil(Math.max(...trials.map(t=>t.end.time))/60)*60)
    const slider=tag('input')
    slider.type='range'
    slider.id='lookTime'
    slider.min='0';slider.max=String(horizon);slider.step='2';slider.value='110'
    slider.setAttribute('aria-label','Compare at elapsed time')
    const label=tag('div','','trialColumns trialLegend')
    const here=tag('span')
    label.append(tag('span','Start'),tag('span','Result'),tag('span','Reserve'),here)
    const outputs:HTMLElement[]=[]
    const buttons=new Map<Metric,HTMLButtonElement>()
    let at=110
    const select=(n?:number)=>{
      pick=n
      plot(trials,canvas,kind,at,horizon,pick)
    }
    function refresh(){
      const raw=slider.valueAsNumber
      at=raw<=240?raw:10*Math.round(raw/10)
      const metric=kind==='Speed'?'Surface speed':kind==='Load'?'Acceleration':'Height'
      const unit=units[kind]
      for(const [key,b] of buttons)pressed(b,key===kind)
      sample.textContent=stamp(at)
      here.textContent=kind==='Height'?'km':kind==='Speed'?'m/s':'g'
      const desc=[stamp(at)]
      for(const [i,t] of trials.entries()){
        const r=read(t,at)
        const reading=r&&t.end.phase!=='ready'?value(kind,t,r).toFixed(precision[kind]):'—'
        outputs[i].textContent=reading
        outputs[i].setAttribute('aria-label',metric+' at '+stamp(at)+' '+(reading==='—'?'no sample':reading+' '+unit))
        desc.push(start(t.delay)+' '+(reading==='—'?'no sample':reading+' '+unit))
      }
      canvas.setAttribute('aria-label',metric+' compared over '+horizon+' seconds. Values listed below.')
      slider.setAttribute('aria-valuetext',desc.join(', '))
      select(pick)
    }
    for(const name of ['Height','Speed','Load'] as const){
      const b=action(name,()=>{kind=name;refresh()})
      b.id='plot'+name
      buttons.set(name,b)
      rail.append(b)
    }
    rail.append(sample)
    slider.oninput=refresh
    slider.onkeydown=e=>{
      const delta=e.key==='ArrowLeft'||e.key==='ArrowDown'?-1:e.key==='ArrowRight'||e.key==='ArrowUp'?1:0
      if(!delta)return
      e.preventDefault()
      slider.value=String(at+delta*((delta<0?at>240:at>=240)?10:2))
      refresh()
    }
    canvas.onclick=e=>{
      slider.value=String(horizon*(e.offsetX-7)/(canvas.clientWidth-14))
      refresh()
    }
    container.append(rail,canvas,slider,label)
    for(const t of trials){
      const s=t.end
      const b=action('',()=>apply(t.delay),'trialColumns')
      b.dataset.delay=String(t.delay)
      b.style.setProperty('--curve',t.color)
      if(t.delay===current)b.setAttribute('aria-current','true')
      const name=tag('span',start(t.delay))
      name.append(tag('small',t.delay<0?'Pilot · I':t.delay===current?'Current':'Set start'))
      const outcome=tag('span',result(t))
      outcome.append(tag('small',s.phase==='ready'?'T/W '+s.twr.toFixed(2):Number(s.time.toFixed(2))+' s'))
      const reserve=tag('span',s.inserted?Math.round(s.reserve)+' m/s':'—')
      reserve.append(tag('small',s.phase==='ready'?'':s.maxLoad.toFixed(2)+' g peak'))
      const reading=tag('b')
      outputs.push(reading)
      b.append(name,outcome,reserve,reading)
      b.onfocus=b.onpointerenter=()=>select(t.delay)
      b.onblur=b.onpointerleave=()=>select()
      container.append(b)
    }
    const footer=tag('p','Reserve is the ideal speed change left in the current stage at insertion. Trials stop at orbit, loss or 20 minutes. The fleet clock stays put.')
    container.append(footer)
    refresh()
    observer=new ResizeObserver(()=>select(pick))
    observer.observe(canvas)
    container.setAttribute('aria-busy','false')
  }
  void calculate().catch(e=>{
    if(!closed){
      status.textContent='Comparison unavailable. '+String(e)
      container.setAttribute('aria-busy','false')
    }
  })
  return ()=>{closed=true;observer?.disconnect();panel.classList.remove('starting')}
}
