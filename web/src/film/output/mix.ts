import {levels} from '../listen'
import {keyed,onAir} from '../project'
import {cadence,sampleRate,type Job} from './cadence'
import type {Progress,Stage} from './render'
import type {Packet,streamStem} from './pcm'
import {request} from './storage'

export type Track=ReturnType<ReturnType<typeof streamStem>['finish']>
let synth:WebAssembly.Module|undefined
async function compile(){
  if(!synth){
    const r=await fetch('/mixer.wasm')
    if(!r.ok)throw Error('The flight sound module is missing.')
    synth=await WebAssembly.compile(await r.arrayBuffer())
  }
  return synth
}

export async function mix(job:Job,stage:Stage,folder:FileSystemDirectoryHandle,stopped:()=>boolean,report:Progress){
  const {project,start,end}=job
  const clock=cadence(job),gains=levels(project)
  const module=await compile()
  const worker=new Worker(new URL('./mix.worker.ts',import.meta.url),{type:'module'})
  const call=request(worker)
  let closed=false
  try{
    await call({action:'open',folder,module,gains,samples:clock.samples,masterOnly:job.format==='video'})
    const packetBatch:Packet[]=[]
    const changes:{clip?:number;tick:number;sample:number;camera:number;delay:number;cabin:number}[]=[]
    const edits=new Set(project.cuts.map(c=>c.tick))
    let completed=0
    for(const span of clock.spans){
      const {start,end,camera}=span
      const cutsAt=(t:number)=>camera===undefined&&edits.has(t)
      const at=(t:number)=>Math.min(clock.samples,Math.round(clock.time(t,span)*sampleRate))
      let lastCamera=0,lastMount=''
      // Prime filters and source clocks from real poses before the in point.
      // Start a fresh listener for each occurrence, even on the same camera.
      for(let tick=Math.max(0,start-4);tick<end;tick++){
        if(stopped())return
        const {state}=await stage.seek(tick)
        if(+state.tick!==tick)throw Error('Stale microphone pose at tick '+tick+'.')
        const track=onAir(project,tick,camera),lens=keyed(track,tick)
        const cut=cutsAt(tick)||lastCamera!==track.id||lastMount!==lens.mount
        const params=stage.listen(state,lens,project.listener)
        // An interior camera can become available exactly at this in point.
        // Skip only unavailable priming poses. A missing audible pose fails.
        if(!params&&tick<start){lastCamera=0;continue}
        if(!params)throw Error('No microphone position at tick '+tick+'.')
        if(tick===start||tick>start&&(cut||state.releaseTick===state.tick))
          changes.push({...(job.reel?{clip:span.index}:{}),tick,sample:at(tick),camera:track.id,delay:params[14],cabin:params[4]})
        const next=onAir(project,tick+1,camera)
        const move=project.listener==='camera'&&(cutsAt(tick+1)||next.id!==track.id||keyed(next,tick+1).mount!==lens.mount)
        packetBatch.push({params:params.slice(),start:tick<start?-1:at(tick),end:at(tick+1),
          fadeIn:job.reel&&tick===start,reset:lastCamera===0||project.listener==='camera'&&cut,fade:move||tick+1===end})
        lastCamera=track.id
        lastMount=lens.mount
        if(packetBatch.length>=8||tick+1===end){
          await call({action:'synth',packets:packetBatch})
          packetBatch.length=0
          report(completed+Math.max(0,tick+1-start),0,'Mixing')
        }
      }
      completed+=end-start
    }
    if(stopped())return
    const {record,...source}=project.source
    const manifest={format:1,start,end,sampleRate,samples:clock.samples,frame:project.frame,channels:2,
      clips:job.reel?clock.spans:undefined,source,listener:project.listener,changes,gains,events:clock.ledger(stage.events),speeds:project.speeds,cuts:project.cuts}
    const {bytes,levels:tracks}=await call<{bytes:number;levels:Track[]}>({action:'finish',manifest,project})
    closed=true
    const result=await (await folder.getFileHandle('audio.zip')).getFile()
    if(result.size!==bytes)throw Error('Incomplete mix archive. Render the sound again.')
    return {result,bytes,tracks,verified:0}
  }finally{
    try{if(!closed)await call({action:'close'})}finally{worker.terminate()}
  }
}
