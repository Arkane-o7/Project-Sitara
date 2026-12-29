import {indiaViews} from './overflight'
import type {FlightEvent,Snapshot} from '../pilot'
import {defaultLens,keyed,reelLimit,type CameraTrack,type Lens,type Clip,type Mount,type Project} from './project'
import {timeMap} from './time-map'

// The program clock can visit a mission tick more than once. A source to
// program conversion therefore always needs its occurrence in the edit.
export function program(p:Project,clips:Clip[]){
  if(!clips.length||clips.length>reelLimit)throw Error('Choose between one and '+reelLimit+' clips.')
  const clock=timeMap(p)
  let duration=0,ticks=0
  const spans=clips.map(({name,start,end,camera},index)=>{
    if(!Number.isInteger(start)||!Number.isInteger(end)||start<0||end>p.source.end||end<=start)
      throw Error('Check the in and out points of clip '+(index+1)+'.')
    if(camera!==undefined&&!p.cameras.some(c=>c.id===camera))throw Error('Check the camera of clip '+(index+1)+'.')
    const offset=duration,origin=clock.seconds(start)
    duration+=clock.seconds(end)-origin
    ticks+=end-start
    return {name,start,end,camera,index,offset,origin,stop:duration}
  })
  const span=(seconds:number)=>{
    let a=0,b=spans.length
    while(a+1<b){
      const mid=(a+b)>>>1
      if(spans[mid].offset<=seconds+1e-9)a=mid
      else b=mid
    }
    return spans[a]
  }
  function tick(seconds:number){
    const s=span(seconds)
    return Math.min(s.end,clock.source(s.origin+Math.max(0,seconds-s.offset)))
  }
  const time=(t:number,s=spans[0])=>s.offset+(clock.seconds(t)-s.origin)
  return {duration,spans,span,tick,time,ticks}
}
export type Program=ReturnType<typeof program>

// Editorial handles around pilot events. A flight with no matching
// marker contributes no clip. Each interval remains editable afterward.
const moments:[string,string,number,number][]=[
  ['second-booster-seated','Set the booster',30,8],
  ['turnback-stop','At the junction',48,22],
  ['suit-test','Pressure check',10,34],
  ['crew-van','Departure',16,20],
  ['crew-seated','Strapped in',15,30],
  ['ignition','Lift off',20,157],
  ['booster-release','Booster release',14,42],
  ['module-release','Free flight',15,34],
  ['earth-observed','At the window',69,48],
  ['service-release','Coming home',14,32],
  ['plasma-loss','Blackout',12,29],
  ['main-descent','Under canopy',12,32],
  ['splashdown','Splashdown',23,52],
  ['stern-handoff','Stern handoff',18,45],
  ['crew-recovered','Recovery',38,8]
]
export function highlights(events:FlightEvent[],end:number){
  const out:Clip[]=[]
  for(const [kind,name,before,after] of moments){
    const event=events.find(e=>e.kind===kind)
    if(!event)continue
    const t=Number(event.tick)
    const start=Math.max(0,t-before),stop=Math.min(end,t+after)
    if(t>=0&&t<end&&start<stop)out.push({name,start,end:stop})
  }
  return out.sort((a,b)=>a.start-b.start)
}

// In a rehearsal that starts already strapped in, the edit begins on the
// pad. Offer a separate interior track for this occurrence only. An actual
// boarding sequence keeps its own walk-to-seat cut.
export function highlightEdit(p:Project,events:FlightEvent[]){
  const clips=highlights(events,p.source.end)
  let added:CameraTrack|undefined
  const seat=clips.find(c=>c.start===0&&c.name==='Strapped in')
  if(seat&&events.some(e=>e.kind==='crew-seated'&&+e.tick===0)){
    const interior=(m:Mount)=>m==='cabin'||m==='seat'
    const prior=p.cameras.find(c=>interior(keyed(c,0).mount)&&c.keys.every(k=>k.tick>=seat.end||interior(k.mount)))
    if(prior)seat.camera=prior.id
    else if(p.cameras.length<32){
      let id=1
      while(p.cameras.some(c=>c.id===id))id++
      added={id,name:'Crew wide',pose:defaultLens('cabin'),keys:[]}
      seat.camera=id
    }else seat.name='Before ignition'
  }
  return {clips,added}
}

// A suggested short film uses separate tracks pinned to their clips. It
// must be safe to preview or reject without touching the player's timeline.
// Cut offsets are editorial choices around recorded events, in 20 Hz ticks.
export function flightEdit(p:Project,events:FlightEvent[],state:Snapshot,india=false){
  const stamp=(kind:string)=>Number(events.find(e=>e.kind===kind)?.tick)
  const fire=stamp('ignition'),seat=stamp('crew-seated')
  const release=stamp('booster-release'),sight=stamp('earth-observed')
  if(!(seat<=fire&&fire+202<=p.source.end))return
  const tracks:CameraTrack[]=[],clips:Clip[]=[]
  const used=new Set(p.cameras.map(t=>t.id))
  const sensor=p.frame.sensor/36
  function shot(name:string,label:string,start:number,end:number,mount:Mount,a:Partial<Lens>,b:Partial<Lens>){
    let id=1
    while(used.has(id))id++
    used.add(id)
    const pose={...defaultLens(mount),...a}
    const out={...pose,...b}
    for(const lens of [pose,out])lens.focal=Math.max(8,Math.min(5000,Math.round(lens.focal*sensor)))
    tracks.push({id,name:label,pose,keys:[
      {...pose,tick:start,curve:'ease'},{...out,tick:end-1,curve:'ease'}]})
    clips.push({name,start,end,camera:id})
  }
  // The tracking microphone stays at the measured-in-world pier during
  // the opening. Only the audio renderer decides when the sound arrives.
  const range=Math.hypot(...state.range.optical.pier)
  const focal=defaultLens('range',range).focal
  shot('Ignition','Range lens',Math.max(0,fire-32),fire+148,'range',
    {focal:focal*.96,exposure:-.22},{focal:focal*.84,exposure:-.10})
  shot('Under thrust','Cabin push',fire+148,fire+202,'cabin',
    {focal:16,exposure:.28},{focal:18,exposure:.36})
  if(release-18>=fire+202&&release+54<=p.source.end)
    shot('Booster release','Looking aft',release-18,release+54,'onboard',
      {focal:16,exposure:.18},{focal:14})
  const [first,later]=india?indiaViews(events):[]
  const include=first&&later&&first.start>=clips.at(-1)!.end&&later.end<=p.source.end
  if(include)shot(first.name,'Peninsula',first.start,first.end,'earth',first.a,first.b)
  if(sight-86>=clips.at(-1)!.end&&sight+68<=p.source.end){
    shot('Watching Earth','Starboard profile',sight-86,sight-12,'starboardProfile',
      {focal:23,pan:8,tilt:-5,exposure:.38},{focal:19,pan:-1,tilt:1,exposure:.12})
    shot('Through the glass','Starboard sightline',sight-12,sight+68,'right',
      {focal:20,exposure:.12},{focal:30,exposure:.02})
  }
  const earth=tracks.at(-1)!.pose.mount==='right'
  if(earth&&include)shot(later.name,'Inland',later.start,later.end,'earth',later.a,later.b)
  const limit=p.cameras.length+tracks.length>32?'Free up '+tracks.length+' camera slots.':
    (p.reel?.length??0)+clips.length>reelLimit?'The reel needs room for '+clips.length+' clips.':''
  return {clips,tracks,limit,earth}
}
