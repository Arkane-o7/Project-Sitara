import {label,time} from '../telemetry'
import {selector as $} from '../platform'
import {scenes} from './scenes'
import type {Replay} from './replay'
import {cameraColour,type Edit} from './edit'
import {clamp,tickHz,type Project} from './project'

export function clock(ticks:number){
  const t=Math.abs(ticks)
  return (ticks<0?'T−':'T+')+time(Math.floor(t/tickHz)).slice(2)+'.'+String(t%tickHz*5).padStart(2,'0')
}
export function rail(jump:(tick:number)=>void,edit:()=>Edit){
  const active=()=>edit().track
  const input=$<HTMLInputElement>('#filmTick'),scrub=$<HTMLInputElement>('#filmScrub')
  const events=$<HTMLSelectElement>('#filmEvents')
  const ruler=$('#filmRuler'),track=$('#filmTrack'),scale=$('#filmScale'),flags=$('#filmFlags')
  let markers:{name:string;tick:number}[]=[]
  let zoom=false,project:Project,reference=0,from=0,to=1
  const percent=(tick:number)=>100*(tick-from)/(to-from)+'%'
  const stamp=(tick:number)=>clock(tick-reference)
  function update(){
    const {tick}=project
    if(document.activeElement!==input)input.value=String(tick)
    if(tick>to||tick<from)rebuild()
    scrub.value=String(tick)
    scrub.setAttribute('aria-valuetext',stamp(tick)+' · Tick '+tick)
    $('#filmTime').textContent=stamp(tick)
    $('#filmEventName').textContent=markers.find(m=>m.tick===tick)?.name??''
    $('#filmNeedle').style.left=percent(tick)
    for(const b of document.querySelectorAll<HTMLElement>('#filmKeyList [data-time]'))
      b.setAttribute('aria-current',String(Number(b.dataset.time)===tick))
  }
  function rebuild(){
    const {tick,source:{end}}=project
    const span=zoom?Math.min(480,end):end
    from=clamp(tick-Math.floor(span/2),0,end-span)
    to=from+Math.max(1,span)
    input.max=String(end)
    scrub.min=String(from)
    scrub.max=String(to)
    ruler.replaceChildren()
    const count=Math.max(2,Math.floor(ruler.clientWidth/115))
    ruler.style.setProperty('--step',100/(count*5)+'%')
    for(let i=0;i<count;i++){
      const t=Math.round(from+(to-from)*i/count)
      const text=document.createElement('span')
      text.style.left=percent(t)
      text.textContent=stamp(t).slice(0,10)
      ruler.append(text)
    }
    flags.replaceChildren()
    let placed=-100
    for(const m of markers){
      if(m.tick<from||m.tick>to)continue
      const flag=document.createElement('span')
      flag.style.left=percent(m.tick)
      const x=flags.clientWidth*(m.tick-from)/(to-from)
      const edge=x+12+6.9*m.name.length
      if(x>placed+12&&edge<flags.clientWidth&&!active().keys.some(k=>{
        const d=flags.clientWidth*(k.tick-from)/(to-from)
        return d>x-3&&d<edge+6
      })){
        const text=document.createElement('small')
        text.textContent=m.name
        flag.append(text)
        placed=edge
      }
      flags.append(flag)
    }
    track.replaceChildren()
    const list=$('#filmKeyList')
    list.replaceChildren()
    const segments=$('#filmSegments')
    segments.replaceChildren()
    for(const [i,cut] of project.cuts.entries()){
      const left=Math.max(from,cut.tick),right=Math.min(project.cuts[i+1]?.tick??to,to)
      if(right<=left)continue
      const clip=document.createElement('span')
      const width=(right-left)/(to-from)
      clip.style.left=percent(left)
      clip.style.width=width*100+'%'
      clip.style.background=cameraColour(cut.camera)
      if(segments.clientWidth*width>48)
        clip.textContent=project.cameras.find(c=>c.id===cut.camera)!.name
      else clip.style.padding='0'
      segments.append(clip)
    }
    for(const k of active().keys){
      if(k.tick>=from&&k.tick<=to){
        const dot=document.createElement('b')
        dot.style.left=percent(k.tick)
        track.append(dot)
      }
      const key=document.createElement('button')
      key.dataset.time=String(k.tick)
      key.textContent='◆ '+stamp(k.tick)
      const detail=document.createElement('span')
      detail.textContent=+k.focal.toFixed(1)+' mm'
      key.append(detail)
      key.onclick=()=>jump(k.tick)
      list.append(key)
    }
    update()
  }
  function load(recording:Replay){
    project=recording.project
    reference=Number(recording.events.find(e=>e.kind==='ignition'||e.kind==='escape-ignition')?.tick??0)
    zoom=project.source.end>72000
    scale.setAttribute('aria-pressed',String(zoom))
    scale.textContent=zoom?'Full flight':'Zoom in'
    markers=[]
    events.replaceChildren(new Option('Events',''),new Option('Start of recording','0'))
    for(const event of recording.events){
      if(!Number(event.tick))continue
      events.add(new Option(label(event)+' · '+stamp(+event.tick),event.tick))
      if(scenes.some(scene=>scene[2]===event.kind)||
        ['core-start','escape-release','core-release','upper-start','cutoff','separation','hold','escape-ignition','early-cutoff','land-impact'].includes(event.kind))
        markers.push({name:label(event),tick:+event.tick})
    }
    events.add(new Option('End of recording',String(project.source.end)))
    rebuild()
  }
  input.onchange=()=>{
    const target=input.valueAsNumber
    if(!Number.isSafeInteger(target)||!input.validity.valid)input.value=String(project.tick)
    else if(target!==project.tick)jump(target)
  }
  input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();input.blur()}}
  events.onchange=()=>{if(events.value)jump(Number(events.value));events.selectedIndex=0}
  scrub.oninput=()=>jump(scrub.valueAsNumber)
  scale.onclick=()=>{
    zoom=!zoom
    scale.setAttribute('aria-pressed',String(zoom))
    scale.textContent=zoom?'Full flight':'Zoom in'
    rebuild()
  }
  return {load,update,rebuild,stamp}
}
