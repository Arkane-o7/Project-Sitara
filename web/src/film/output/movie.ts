import {cadence,sampleRate,type Job} from './cadence'
import type {Track} from './mix'

export type MovieSource={
  folder:FileSystemDirectoryHandle
  frames:File
  pictures:Float64Array
  mix:File
  master:Track
}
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
      bitrate:Math.max(2000000,Math.min(80000000,Math.round(width*height*framerate*.23)))}
    if((await VideoEncoder.isConfigSupported(video)).supported)return {audio,video}
  }
  throw Error(unavailable)
}
export async function encodeMovie(job:Job,source:MovieSource,options:Codec,signal:AbortSignal,
  progress:(message:string,portion:number)=>void){
  const {n,d}=cadence(job)
  const worker=new Worker(new URL('./movie.worker.ts',import.meta.url),{type:'module'})
  const cancel=()=>worker.postMessage({stop:true})
  if(signal.aborted){worker.terminate();return}
  signal.addEventListener('abort',cancel)
  try{
    const size=await new Promise<number>((resolve,reject)=>{
      worker.onmessage=({data})=>{
        if(data.error)reject(Error(data.error))
        else if(data.progress)progress(data.progress,data.portion)
        else resolve(data.bytes)
      }
      worker.onerror=e=>reject(Error(e.message||'Video worker stopped.'))
      worker.onmessageerror=()=>reject(Error('Could not load the picture sequence.'))
      const request:MovieRequest={...source,...options,n,d}
      worker.postMessage(request,[source.pictures.buffer])
    })
    if(signal.aborted||!size)return
    const result=await (await source.folder.getFileHandle('movie.webm')).getFile()
    if(result.size!==size)throw Error('Incomplete movie. Retry with the same frames.')
    return result
  }finally{
    signal.removeEventListener('abort',cancel)
    worker.terminate()
  }
}
