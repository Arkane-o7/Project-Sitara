import {selector as $} from './platform'
import {indexCapture} from './capture-index'
import {time} from './telemetry'
import type {Cameras,CameraName} from './cameras'
import type {sound} from './sound'
import type {Snapshot} from './pilot'
import './flight-capture.css'

type Choice=CameraName|'cinematic'
type Audio=ReturnType<typeof sound>
type Session={
  canvas:HTMLCanvasElement
  sound:Audio
  lens:Cameras
  camera:HTMLSelectElement
  current:()=>Snapshot
  canOpen:()=>boolean
  bookmark:()=>()=>void
  mapZoom:()=>number
  freeze:(value:boolean)=>void
  settle:()=>Promise<void>
  choose:(name:Choice)=>void
  reset:()=>void
  draw:()=>void
  message:(note:string)=>void
}
const content=(item:HTMLElement,text:string)=>{
  if(item.textContent!==text)item.textContent=text
}
function download(blob:Blob,name:string){
  const url=URL.createObjectURL(blob)
  const a=document.createElement('a')
  a.href=url
  a.download=name
  a.click()
  setTimeout(()=>URL.revokeObjectURL(url),30000)
}
const filename=(f:Snapshot)=>'Sitara-'+f.run+'-'+f.branch+'-'+f.tick.padStart(8,'0')
const duration=(n:number)=>[Math.floor(n/60),n%60].map(x=>String(x).padStart(2,'0')).join(':')

function supported(audio:boolean){
  if(!globalThis.MediaRecorder||typeof HTMLCanvasElement.prototype.captureStream!=='function')return
  const types=audio?['video/webm;codecs=vp8,opus','video/webm','video/mp4']:
                    ['video/webm;codecs=vp8','video/webm','video/mp4']
  return types.find(mime=>MediaRecorder.isTypeSupported(mime))
}

// One real-time take from the flight renderer. No microphone or display
// permissions. Compress at presentation speed on the active graphics tier.
function recorder({canvas,sound,current,message}:Session){
  const stop=$<HTMLButtonElement>('#recordStop'),clock=$('#recordTime')
  let active:MediaRecorder|undefined,began=0,width=0,height=0
  let reason='',closing=false,elapsed=0
  function finish(note=''){
    if(!active||closing)return
    closing=true
    reason=note
    elapsed=performance.now()-began
    stop.disabled=true
    if(active.state!=='inactive')active.stop()
  }
  function start(){
    if(active)return false
    let tap:ReturnType<Audio['capture']>
    let video:MediaStream|undefined
    const dispose=()=>{
      tap?.close()
      video?.getTracks().forEach(track=>track.stop())
    }
    try{
      tap=sound.capture()
      if(tap&&!supported(true)){tap.close();tap=undefined}
      const mimeType=supported(!!tap)
      if(!mimeType)throw Error('Live recording is unavailable in this browser.')
      width=canvas.width
      height=canvas.height
      const name=filename(current())+(mimeType.startsWith('video/mp4')?'.mp4':'.webm')
      const pieces:Blob[]=[]
      let bytes=0,fault=false
      video=canvas.captureStream(30)
      const stream=new MediaStream([...video.getVideoTracks(),...(tap?.stream.getAudioTracks()??[])])
      const writer=new MediaRecorder(stream,{
        mimeType,videoBitsPerSecond:Math.max(2400000,Math.min(18000000,width*height*6)),
        ...(tap?{audioBitsPerSecond:160000}:{})
      })
      writer.ondataavailable=event=>{
        if(!event.data.size)return
        pieces.push(event.data)
        bytes+=event.data.size
        // Bound the in-memory take on small computers. Always finalize
        // what has been encoded instead of silently dropping the tail.
        if(bytes>=96*1024*1024)finish('Clip reached 96 MiB.')
      }
      writer.onerror=()=>{fault=true;finish('Recording interrupted.')}
      writer.onstop=async()=>{
        dispose()
        const blob=new Blob(pieces,{type:writer.mimeType||mimeType})
        pieces.length=0
        let output=blob,warning=''
        if(bytes&&!fault){
          try{output=await indexCapture(blob,t=>{warning=t.warning(!!tap,elapsed)})}
          catch{reason+=' Saved original stream. Seeking may be limited.'}
        }
        active=undefined
        stop.disabled=false
        stop.hidden=true
        if(!bytes){message('No video frames were recorded. Try a longer take.');return}
        download(output,name)
        message(warning?'Clip saved. '+warning+' Try another take in replay.':
          [reason,fault?'Check the partial video.':'Video download ready.'].filter(Boolean).join(' '))
      }
      writer.start(1000)
      active=writer
      began=performance.now()
      reason=''
      elapsed=0
      closing=false
      content(clock,'00:00')
      stop.hidden=false
      if(!tap)message('Recording video only · No game audio')
      else if(sound.quiet())message('Recording · Game muted')
      return true
    }catch(error){
      dispose()
      message(error instanceof Error?error.message:'Could not start recording.')
      return false
    }
  }
  function update(){
    if(!active||closing)return
    if(width!==canvas.width||height!==canvas.height)finish('The picture size changed.')
    content(clock,duration(Math.floor((performance.now()-began)/1000)))
  }
  stop.onclick=()=>finish()
  document.addEventListener('visibilitychange',()=>{if(document.hidden)finish('Flight hidden.')})
  return {start,finish,update,active:()=>!!active}
}

export function flightCapture(port:Session){
  const {canvas,lens,camera,sound}=port
  const layer=$('#photoMode'),open=$<HTMLButtonElement>('#captureOpen')
  const select=$<HTMLSelectElement>('#shotCamera'),stamp=$('#shotTime')
  const grid=$('#thirds'),angle=$('#shotAngle'),note=$('#shotMessage')
  const photo=$<HTMLButtonElement>('#takePhoto'),movie=$<HTMLButtonElement>('#recordFlight')
  const clip=recorder(port)
  let saved:(()=>void)|undefined
  let entering=false,generation=0
  const active=()=>!!saved||entering
  const format=()=>canvas.width+' × '+canvas.height
  const instructions=()=>{
    const record=movie.disabled?'Video unavailable':sound.seconds()===undefined?'Picture only':sound.quiet()?'Game muted':'Game audio'
    return format()+' · PNG · '+record+(movie.disabled?'':' · 96 MiB per clip')
  }
  function update(){
    clip.update()
    if(!saved)return
    const dolly=lens.mode==='chase'||lens.mode==='director'
    if(lens.mode==='map')content(angle,port.mapZoom().toFixed(2)+'×')
    else content(angle,dolly?(1/lens.zoom).toFixed(2)+'×':lens.camera.fov.toFixed(1)+'°')
  }
  function back(restore=true){
    if(entering){
      generation++
      entering=false
      port.freeze(false)
      canvas.focus({preventScroll:true})
      return
    }
    if(!saved)return
    const before=saved
    saved=undefined
    layer.hidden=true
    if(restore)before()
    port.freeze(false)
    port.draw()
    canvas.focus({preventScroll:true})
  }
  async function show(){
    if(active()||!port.canOpen())return
    if(clip.active()){port.message('Finish the current video before opening photo mode.');return}
    entering=true
    const ticket=++generation
    port.freeze(true)
    try{
      // Let an outstanding physics response settle before reading a tick.
      await port.settle()
      if(ticket!==generation)return
      saved=port.bookmark()
      const flight=port.current()
      const fixed=!!flight.prep||!!flight.yard?.live||!!flight.field
      select.hidden=fixed
      select.replaceChildren()
      if(!fixed)for(const item of camera.options){
        if(item.matches(':disabled')||item.hidden||item.parentElement?.hidden||item.value==='engineer'||
          item.value==='walk'&&item.value!==lens.mode||item.value==='map'&&lens.mode!=='map'||item.value==='cinematic')continue
        select.add(new Option(item.text.replace(/ · [A-Z0-9]$/,''),item.value))
      }
      if(![...select.options].some(x=>x.value===lens.mode))select.add(new Option('Current view',lens.mode))
      select.value=lens.mode
      content(stamp,$('#met').textContent||time(flight.met))
      movie.disabled=!supported(true)&&!supported(false)
      content(note,instructions())
      layer.hidden=false
      port.draw()
      canvas.focus({preventScroll:true})
    }catch(e){
      if(ticket!==generation)return
      layer.hidden=true
      saved=undefined
      port.freeze(false)
      port.message(e instanceof Error?e.message:'Cannot open photo mode.')
    }finally{if(ticket===generation)entering=false}
  }
  function video(){
    if(clip.active()){clip.finish();return}
    if(entering||!saved&&!port.canOpen())return
    if(clip.start()&&saved)back(false)
    else if(movie.disabled&&saved)content(note,instructions())
  }
  function still(){
    if(!saved||photo.disabled)return
    photo.disabled=true
    const name=filename(port.current())+'.png'
    try{
      // Draw and read in the same task. DOM instruments and guides never
      // enter the WebGL or WebGPU drawing buffer.
      port.draw()
      canvas.toBlob(blob=>{
        photo.disabled=false
        if(blob){
          download(blob,name)
          content(note,'PNG ready · '+name)
        }else content(note,'Frame unavailable. Take another photo.')
      },'image/png')
    }catch{
      photo.disabled=false
      content(note,'Frame unavailable. Try another view.')
    }
  }
  function change(name:Choice){
    port.choose(name)
    select.value=lens.mode
    content(note,instructions())
    port.draw()
  }
  function magnify(amount:number){
    lens.magnify(amount)
    port.draw()
  }
  function cycle(){
    if(select.hidden)return
    select.selectedIndex=(select.selectedIndex+1)%select.options.length
    change(select.value as Choice)
  }
  function key(e:KeyboardEvent,letter:string){
    if(letter==='f2'||letter==='f3'){
      if(!e.repeat){
        if(letter==='f3')video()
        else if(active())back()
        else void show()
      }
      return true
    }
    if(!active())return false
    if(e.target instanceof HTMLButtonElement&&(letter==='enter'||letter===' '))return false
    if(!e.repeat&&letter==='escape')back()
    else if(!e.repeat&&saved){
      if(letter==='enter')still()
      else if(letter==='c')cycle()
      else if(letter==='home')port.reset()
    }
    return !['tab','shift'].includes(letter)
  }
  open.onclick=()=>void show()
  $('#photoBack').onclick=()=>back()
  $('#shotZoomIn').onclick=()=>magnify(.85)
  $('#shotZoomOut').onclick=()=>magnify(1/.85)
  $('#shotReset').onclick=()=>{port.reset();port.draw()}
  $('#shotGrid').onclick=()=>{
    grid.hidden=!grid.hidden
    $('#shotGrid').setAttribute('aria-pressed',String(!grid.hidden))
  }
  select.onchange=()=>{change(select.value as Choice);canvas.focus({preventScroll:true})}
  photo.onclick=still
  movie.onclick=video
  return {back,video,still,key,update,cycle,recording:clip.active,finish:clip.finish}
}
