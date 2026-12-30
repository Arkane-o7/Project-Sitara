import {button,tell,text} from './elements'
import type {sound} from '../sound'

function notify(message:string){
  const past=document.getElementById('replayStatus')
  if(past)past.textContent=message
  else tell(message)
}

export function save(blob:Blob,filename:string){
  const url=URL.createObjectURL(blob)
  const link=document.createElement('a')
  link.download=filename
  link.href=url
  link.click()
  setTimeout(()=>URL.revokeObjectURL(url),30000)
}

export function cameraFiles(canvas:HTMLCanvasElement,mix:ReturnType<typeof sound>,name:()=>string,render:()=>void){
  let current:MediaRecorder|undefined,closing=false
  const record=button('record')
  function photo(){
    const title=name()
    render()
    canvas.toBlob(blob=>{
      if(blob){save(blob,title+'.png');notify('Photo saved without instruments.')}
      else notify('Photo unavailable. Try a smaller window.')
    },'image/png')
  }
  function stop(){
    if(!current||closing)return
    closing=true
    record.disabled=true
    if(current.state!=='inactive')current.stop()
  }
  function toggle(){
    if(current){stop();return}
    const tap=mix.capture()
    let stream:MediaStream|undefined
    const release=()=>{
      tap?.close()
      stream?.getTracks().forEach(track=>track.stop())
      record.disabled=false
      record.classList.remove('active')
      text('record','Record')
      current=undefined
      closing=false
    }
    try{
      const video=canvas.captureStream(30)
      const audio=tap?.stream.getAudioTracks()??[]
      stream=new MediaStream([...video.getVideoTracks(),...audio])
      const formats=[audio.length?'video/webm;codecs=vp8,opus':'video/webm;codecs=vp8','video/webm','video/mp4']
      const mimeType=formats.find(t=>MediaRecorder.isTypeSupported(t))
      if(!mimeType)throw Error()
      const file=name()+(mimeType.startsWith('video/mp4')?'.mp4':'.webm')
      const writer=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:6000000})
      let length=0,failed=false
      const chunks:Blob[]=[]
      writer.ondataavailable=event=>{
        if(!event.data.size)return
        chunks.push(event.data)
        length+=event.data.size
        if(length>=128e6)stop()
      }
      writer.onerror=()=>{failed=true;notify('Video recording failed.');stop()}
      writer.onstop=()=>{
        if(chunks.length&&!failed){
          save(new Blob(chunks,{type:mimeType}),file)
          notify('Flight recording saved.')
        }else if(!failed)notify('No frames recorded.')
        release()
      }
      writer.start(500)
      current=writer
      record.classList.add('active')
      text('record','Stop')
      notify(audio.length&&!mix.quiet()?'Recording picture and game sound.':'Recording without audible game sound.')
      render()
    }catch{
      release()
      notify('Recording is unavailable in this browser.')
    }
  }
  return {photo,toggle,stop,active:()=>!!current}
}
