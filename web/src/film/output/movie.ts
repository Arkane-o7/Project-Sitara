import {cadence,sampleRate,videoRate,type Job} from './cadence'
import type {Track} from './mix'

type Soundtrack={folder:FileSystemDirectoryHandle;mix:File;master:Track}
type Archive={frames:File;pictures:Float64Array}
export type Delivery={index:number;shot:number;image:ImageBitmap}
export type Feed=(index:number)=>Promise<Delivery|undefined>
export type MovieSource=Soundtrack&(Archive|{count:number})
export type Codec={video:VideoEncoderConfig;audio:AudioEncoderConfig}
export type MovieRequest=MovieSource&Codec&{n:number;d:number}
const unavailable='Direct video is unavailable here. Export numbered PNGs and the WAV mix instead.'
export async function codec(job:Job):Promise<Codec>{
  if(!globalThis.AudioEncoder||!globalThis.VideoEncoder||!globalThis.VideoFrame||!globalThis.AudioData)
    throw Error(unavailable)
  const {n,d}=cadence(job),{width,height}=job.project.frame
  const audio={codec:'opus',numberOfChannels:2,sampleRate,bitrate:192000}
  if(!(await AudioEncoder.isConfigSupported(audio)).supported)throw Error(unavailable)
  const framerate=n/d
  const level=width>2560?(framerate>30?51:50):width>1920?50:width>1280?(framerate>30?41:40):framerate>30?40:31
  // Prefer the path verified with both the system browser player and FFmpeg.
  // On our Mac, VideoToolbox accepted VP9 but failed at the first picture.
  for(const codec of ['vp8','vp09.00.'+level+'.08']){
    const video:VideoEncoderConfig={codec,width,height,framerate,latencyMode:'quality',
      bitrate:videoRate(width,height,framerate)}
    if((await VideoEncoder.isConfigSupported(video)).supported)return {audio,video}
  }
  throw Error(unavailable)
}
export async function encodeMovie(job:Job,source:MovieSource,options:Codec,signal:AbortSignal,
  progress:(message:string,portion:number)=>void,feed?:Feed){
  const {n,d}=cadence(job)
  if(('count' in source)!==!!feed)throw Error('Missing movie picture source.')
  const worker=new Worker(new URL('./movie.worker.ts',import.meta.url),{type:'module'})
  const cancel=()=>worker.postMessage({stop:true})
  if(signal.aborted){worker.terminate();return}
  signal.addEventListener('abort',cancel)
  let painting:Promise<void>|undefined
  let expected=0
  let paintError:Error|undefined
  async function supply(index:number){
    if(!feed||!('count' in source)||index!==expected++||index>=source.count)
      throw Error('Unexpected request for picture '+index+'.')
    if(signal.aborted)return
    const frame=await feed(index)
    if(signal.aborted){frame?.image.close();return}
    if(!frame)throw Error('No picture at frame '+index+'.')
    try{worker.postMessage(frame,[frame.image])}
    catch(e){frame.image.close();throw e}
  }
  try{
    const size=await new Promise<number>((resolve,reject)=>{
      worker.onmessage=({data})=>{
        if(data.error)reject(Error(data.error))
        else if(data.need!==undefined){
          if(painting){paintError=Error('Concurrent requests for a picture.');cancel()}
          else painting=supply(data.need).catch(e=>{
            // A failed readback still has an open movie and packet spool.
            // Cancel the pending read and let the worker close both handles.
            paintError=e instanceof Error?e:Error(String(e))
            cancel()
          }).finally(()=>{painting=undefined})
        }
        else if(data.progress)progress(data.progress,data.portion)
        else if(paintError)reject(paintError)
        else resolve(data.bytes)
      }
      worker.onerror=e=>reject(Error(e.message||'Video worker stopped.'))
      worker.onmessageerror=()=>reject(Error('Could not load the picture sequence.'))
      const request:MovieRequest={...source,...options,n,d}
      worker.postMessage(request,'pictures' in source?[source.pictures.buffer]:[])
    })
    if(signal.aborted||!size)return
    const result=await (await source.folder.getFileHandle('movie.webm')).getFile()
    if(result.size!==size)throw Error('Incomplete movie. Try rendering again.')
    return result
  }finally{
    signal.removeEventListener('abort',cancel)
    worker.terminate()
    await painting
  }
}
