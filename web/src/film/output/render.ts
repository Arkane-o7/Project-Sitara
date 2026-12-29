import type {FlightEvent,Snapshot} from '../../pilot'
import {onAir,keyed,segment,tickHz,type Lens,type Project} from '../project'
import {cadence,type Job,type Picture} from './cadence'
import {sampler} from './sample'
import {shutterPlan} from './shutter'
import {integrator} from './integrator'
import {outputFiles} from './storage'

export type Stage={
  canvas:HTMLCanvasElement
  renderer:Parameters<typeof integrator>[0]
  resolve:(lens:Lens,draw:()=>void)=>void
  requireDevice:()=>void
  seek:(tick:number)=>Promise<{state:Snapshot}>
  events:FlightEvent[]
  paint:(state:Snapshot,lens:Lens)=>void
  listen:(state:Snapshot,lens:Lens,source:Project['listener'])=>Float64Array|undefined
}
export type Progress=(completed:number,verified:number,phase:string)=>void
function capture(canvas:HTMLCanvasElement){
  return new Promise<Blob>((resolve,reject)=>canvas.toBlob(
    b=>b?.type==='image/png'?resolve(b):reject(Error('Could not read the clean frame.')),'image/png'))
}
// Plan each frame once. A resumable archive can validate the plan before
// drawing. Direct video asks for one drawn picture at a time and never
// writes an intermediate image to local storage.
export function picturePlan(job:Job,stage:Stage,stopped:()=>boolean){
  const {project}=job
  const {frame}=project
  const clock=cadence(job)
  // Keep at most one frame of replay states for the continuity check.
  // The maximum rate is 100x and the lowest output cadence is 20 Hz.
  const fastest=frame.shutter?Math.max(...project.speeds.map(k=>k.rate)):0
  const sample=sampler(stage.seek,3+Math.ceil(fastest*tickHz*clock.d/clock.n))
  const expose=shutterPlan(job,clock,stage.events)
  let light:ReturnType<typeof integrator>|undefined
  async function prepare(index:number){
    const pts=clock.pts(index),tick=clock.tick(pts[0]/pts[1])
    const {index:clip,camera}=clock.span(pts[0]/pts[1])
    const track=onAir(project,tick,camera)
    const {shown,source,blend}=await sample(tick)
    // A survey slot can have a different physical eye after a cut.
    // The camera ID alone cannot identify the shot in the movie.
    const shot=clip*project.cuts.length+(camera===undefined?segment(project.cuts,tick):0)
    const picture:Picture={index,pts,tick,camera:track.id,shot,source,blend,...(job.reel?{clip}:{})}
    let exposure=expose(index)
    if(exposure){
      const stop=await sample.holdAt(tick,exposure.ticks.at(-1)!)
      if(stop!==undefined)exposure=expose(index,stop)
      picture.exposure=exposure
    }
    async function draw(){
      if(stopped())return
      const lens=keyed(track,tick)
      if(exposure){
        const {ticks}=exposure
        light??=integrator(stage.renderer,frame.width,frame.height,ticks.length)
        for(const [i,t] of ticks.entries()){
          if(stopped())return
          if(track!==onAir(project,t,camera))throw Error('Exposure crossed a camera cut.')
          const frame=await sample(t)
          light.accumulate(i,()=>stage.paint(frame.shown,keyed(track,t)))
        }
        // Lens movement and focus vary during the exposure. Apply the
        // grade and compensation once, at its opening timestamp.
        stage.resolve(lens,light.resolve)
      }else stage.paint(shown,lens)
      if(stage.canvas.width!==frame.width||stage.canvas.height!==frame.height)throw Error('Frame size changed during export.')
    }
    return {picture,draw}
  }
  return {clock,prepare,dispose:()=>light?.dispose()}
}

export async function renderFrames(job:Job,stage:Stage,folder:FileSystemDirectoryHandle,resume:boolean,
  stopped:()=>boolean,report:Progress){
  const {project,start,end,backend,quality}=job
  const {frame}=project
  const {clock,prepare,dispose}=picturePlan(job,stage,stopped)
  const zip=outputFiles()
  let verified=0
  try{
    let reusable=await zip.open(folder,clock.count,resume)
    for(let index=0;index<clock.count;index++){
      if(stopped())return
      const {picture,draw}=await prepare(index)
      if(index<reusable&&await zip.verify(picture)){
        report(index+1,++verified,'Checking')
        continue
      }
      reusable=0
      await draw()
      if(stopped())return
      const png=await (await capture(stage.canvas)).arrayBuffer()
      stage.requireDevice()
      await zip.append(picture,png)
      report(index+1,verified,'Rendering')
    }
    if(stopped())return
    report(clock.count,verified,'Finishing ZIP')
    const {record,...source}=project.source
    const manifest={format:1,source,start,end,clips:job.reel?clock.spans:undefined,frame,quality,backend,count:clock.count,
      seconds:clock.seconds,duration:clock.duration,events:clock.ledger(stage.events),cuts:project.cuts,speeds:project.speeds}
    const {bytes,pictures}=await zip.finish(project,manifest)
    const result=await (await folder.getFileHandle('frames.zip')).getFile()
    if(result.size!==bytes)throw Error('Incomplete archive. Reopen and resume.')
    return {result,verified,bytes,pictures}
  }finally{
    try{dispose()}finally{await zip.close()}
  }
}
