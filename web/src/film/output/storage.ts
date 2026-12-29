import type {Job,Picture} from './cadence'
import {size} from './cadence'

export async function locationFor(job:Job){
  if(!navigator.storage?.getDirectory||!crypto.subtle)
    throw Error('Offline renders need a secure origin with local file storage. Try localhost.')
  const {source,cameras,cuts,speeds,frame,listener,mix}=job.project
  // Exclude playhead, preview speed and browser record ID. Reopening a
  // portable edit must resolve to the same partial render on this device.
  const key={format:1,kind:job.format,visualRevision:13,filmRevision:2,lighting:['bloom','exposure','indirect'].map(name=>new URLSearchParams(location.search).get(name)),source,cameras,cuts,speeds,frame,listener,mix,
    audioRevision:5,backend:job.backend,quality:job.quality,start:job.start,end:job.end,reel:job.reel?job.project.reel:undefined}
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(key)))
  const id=Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('')
  const root=await navigator.storage.getDirectory()
  const parent=await root.getDirectoryHandle('sitara-renders',{create:true})
  const folder=await parent.getDirectoryHandle(id,{create:true})
  return {parent,id,folder}
}
export async function capacity(need:number){
  const {quota,usage}=await navigator.storage.estimate()
  if(quota===undefined||usage===undefined)throw Error('This browser cannot estimate remaining storage.')
  const free=Math.max(0,quota-usage)
  if(need>free)throw Error('Insufficient browser storage. Allow '+size(need)+' peak. About '+size(free)+' available. Shorten the range or reduce the frame size.')
  return free
}

export function request(worker:Worker){
  // Deliberate backpressure. There is never a second frame being queued
  // behind the outstanding write, even when rendering is faster than disk.
  function call<T>(data:object,transfer:Transferable[]=[]):Promise<T>{
    return new Promise((resolve,reject)=>{
      worker.onmessage=({data})=>data.error?reject(Error(data.error)):resolve(data.value)
      worker.onerror=e=>reject(Error(e.message||'Could not write render data.'))
      worker.onmessageerror=()=>reject(Error('Could not transfer this frame.'))
      worker.postMessage(data,transfer)
    })
  }
  return call
}

export function outputFiles(){
  const worker=new Worker(new URL('./archive.worker.ts',import.meta.url),{type:'module'})
  let closed=false
  const call=request(worker)
  return {
    open:(folder:FileSystemDirectoryHandle,count:number,resume:boolean)=>call<number>({action:'open',folder,count,resume}),
    verify:(picture:Picture)=>call<boolean>({action:'verify',picture}),
    append:(picture:Picture,png:ArrayBuffer)=>call<number>({action:'append',picture,png},[png]),
    async finish(project:object,manifest:object){
      const output=await call<{bytes:number;pictures:Float64Array}>({action:'finish',project,manifest})
      closed=true
      return output
    },
    async close(){
      try{if(!closed)await call({action:'close'})}finally{worker.terminate()}
    }
  }
}
