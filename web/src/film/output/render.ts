import type {FlightEvent,Snapshot} from '../../pilot'
import {onAir,keyed,type Lens,type Project} from '../project'
import {cadence,type Job,type Picture} from './cadence'
import {sampler} from './sample'
import {outputFiles} from './storage'

export type Stage={
  canvas:HTMLCanvasElement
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
export async function renderFrames(job:Job,stage:Stage,folder:FileSystemDirectoryHandle,resume:boolean,
  stopped:()=>boolean,report:Progress){
  const {project,start,end,backend,quality}=job
  const {frame}=project
  const clock=cadence(job),sample=sampler(stage.seek)
  const zip=outputFiles()
  let verified=0
  try{
    let reusable=await zip.open(folder,clock.count,resume)
    for(let index=0;index<clock.count;index++){
      if(stopped())return
      const pts=clock.pts(index),tick=clock.tick(pts[0]/pts[1])
      const track=onAir(project,tick)
      const {shown,source,blend}=await sample(tick)
      const picture:Picture={index,pts,tick,camera:track.id,source,blend}
      if(index<reusable&&await zip.verify(picture)){
        report(index+1,++verified,'Checking')
        continue
      }
      reusable=0
      if(stopped())return
      stage.paint(shown,keyed(track,tick))
      if(stage.canvas.width!==frame.width||stage.canvas.height!==frame.height)throw Error('Frame size changed during export.')
      const png=await (await capture(stage.canvas)).arrayBuffer()
      stage.requireDevice()
      await zip.append(picture,png)
      report(index+1,verified,'Rendering')
    }
    if(stopped())return
    report(clock.count,verified,'Finishing ZIP')
    const {record,...source}=project.source
    const manifest={format:1,source,start,end,frame,quality,backend,count:clock.count,
      seconds:clock.seconds,duration:clock.duration,events:clock.ledger(stage.events),cuts:project.cuts,speeds:project.speeds}
    const {bytes,pictures}=await zip.finish(project,manifest)
    const result=await (await folder.getFileHandle('frames.zip')).getFile()
    if(result.size!==bytes)throw Error('Incomplete archive. Reopen and resume.')
    return {result,verified,bytes,pictures}
  }finally{await zip.close()}
}
