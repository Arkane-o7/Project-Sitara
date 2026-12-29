import {selector as $,low} from '../../platform'
import type {Edit} from '../edit'
import {shutterAngles,type Project} from '../project'
import {strata} from './shutter'
import {button,input,select} from '../sequence'
import {cadences,forecast,sizes,size,type Job} from './cadence'
import {mix} from './mix'
import {directMovie} from './direct'
import {codec,encodeMovie,type Codec} from './movie'
import {renderFrames,type Stage} from './render'
import {capacity,locationFor} from './storage'

type Hooks={
  edit:()=>Edit
  pause:()=>void
  muted:()=>boolean
  ready:()=>boolean
  backend:string
  begin:(job:Job)=>Stage
  finish:()=>void
  download:(file:Blob,name:string)=>void
  commit:(project:Project)=>void
  warn:(s:string)=>void
}
const frameCount=(n:number)=>n+(n===1?' frame':' frames')
const errorText=(e:unknown)=>e instanceof Error?e.message:String(e)

export function exportPanel(hooks:Hooks){
  const panel=$<HTMLDialogElement>('#filmExportPanel')
  const format=select('Format'),resolution=select('Resolution'),fps=select('Fps')
  const shutter=select('Shutter')
  const start=input('In'),end=input('Out'),resume=input('Resume'),useReel=input('UseReel')
  const reelLabel=useReel.closest('label')!,reelSize=$('#filmReelSize'),build=button('ExportReel')
  build.onclick=()=>{panel.close();button('Reel').click()}
  const forecastLine=$('#filmForecast'),note=$('#filmProgressNote')
  const settings=$<HTMLFieldSetElement>('#filmOutputSettings')
  const progress=$<HTMLProgressElement>('#filmProgress')
  const go=button('Render'),save=button('DownloadFrames'),clear=button('ClearRender')
  const watch=button('Watch'),review=$<HTMLDialogElement>('#filmReviewPanel')
  const player=$<HTMLVideoElement>('#filmReview'),reason=$('#filmReviewNote')
  watch.onclick=()=>{
    if(!movie)return
    reason.textContent='The encoded file uses the film mix. Use the player controls to change volume.'
    player.muted=hooks.muted()
    player.src=URL.createObjectURL(movie)
    review.showModal()
  }
  player.onerror=()=>{reason.textContent='This player cannot decode the movie. Try the WebM in another player or export PNGs and WAVs.'}
  button('ReviewClose').onclick=()=>review.close()
  review.onclose=()=>{
    player.pause()
    const url=player.src
    player.removeAttribute('src')
    player.load()
    URL.revokeObjectURL(url)
  }
  const video=button('DownloadMovie'),tracks=button('DownloadSound')
  const cancel=button('CancelRender'),close=button('ExportClose')
  let controller=new AbortController(),movie:File|undefined,sound:File|undefined
  let running=false,stop=false,clearing=false
  let result:File|undefined,location:Awaited<ReturnType<typeof locationFor>>|undefined
  for(const s of sizes)resolution.add(new Option(s.replace('x',' × '),s))
  for(const angle of shutterAngles)
    shutter.add(new Option(angle?angle+'° · '+strata(angle)+' samples':'Off · Instant exposure',String(angle)))
  for(const s of cadences){
    const [n,d]=s.split('/').map(Number)
    fps.add(new Option(d===1?String(n):(n/d).toFixed(3),s))
  }
  function read():Job{
    const project=structuredClone(hooks.edit().project)
    const [width,height]=resolution.value.split('x').map(Number)
    const [n,d]=fps.value.split('/').map(Number)
    project.frame={...project.frame,width,height,fps:[n,d]}
    if(Number(shutter.value))project.frame.shutter=Number(shutter.value)
    else delete project.frame.shutter
    const reel=useReel.checked?project.reel:undefined
    // Preserve the last single range when switching between the two exports.
    const at=Math.min(project.tick,project.source.end-1)
    const range=reel?project.output??{start:at,end:Math.min(at+40,project.source.end)}:
      {start:start.valueAsNumber,end:end.valueAsNumber}
    project.output={start:range.start,end:range.end,...(reel?{reel:true}:{})}
    project.preview=null
    const bounds=reel?{start:Math.min(...reel.map(c=>c.start)),end:Math.max(...reel.map(c=>c.end)),reel:true}:project.output
    return {project,format:format.value as Job['format'],...bounds,backend:hooks.backend,quality:low?'Low':'High'}
  }
  function message(state:string,s:string){
    panel.dataset.state=state
    note.textContent=s
  }
  function prepare(){
    clearing=false
    clear.textContent='Clear cache'
    result=location=undefined
    movie=sound=undefined
    save.hidden=clear.hidden=watch.hidden=video.hidden=tracks.hidden=true
    go.hidden=false
    const audio=format.value==='audio',direct=format.value==='video',film=direct||format.value==='movie'
    save.textContent=film?'PNGs':'Save ZIP'
    save.classList.toggle('film-gold',!film)
    go.textContent=audio?'Render sound':film?'Render movie':'Render frames'
    cancel.textContent=audio?'Stop mix':film?'Stop render':'Stop after frame'
    resolution.disabled=shutter.disabled=audio
    for(const field of [start,end])field.closest('label')!.hidden=field.disabled=useReel.checked
    resume.closest('label')!.hidden=audio||direct
    $('#filmOutputIntro').textContent=direct?
      'One movie with the stereo mix. Each frame goes straight to the encoder. Stopping means starting again.':film?
      'A clean movie with synchronized sound. Save the numbered frames and separate WAV tracks for editing.':audio?
      '48 kHz stereo mix, engines, vent, structure, breathing, radio and ambience. Uses the selected microphone and film speed, even with preview muted.':
      'Numbered PNGs follow the edit, without guides or overlays.'
    progress.value=0
    try{
      const job=read(),info=forecast(job)
      progress.max=audio?info.ticks:info.count
      forecastLine.textContent=frameCount(info.count)+' · '+info.seconds.toFixed(3)+' s · '+(audio?
        ({camera:'Active camera',range:'Range microphone',cabin:'Crew seat'})[job.project.listener]:job.quality+' · '+job.backend)
      const angle=job.project.frame.shutter
      if(angle&&!audio){
        const [n,d]=job.project.frame.fps
        forecastLine.textContent+=' · '+(1000*angle*d/(360*n)).toFixed(2)+' ms max · '+strata(angle)+' samples/frame'
      }
      message('idle','Allow up to '+size(info.bytes)+' including your download.'+(direct?'':' Cached frames may be evicted.'))
      go.disabled=false
    }catch(e){
      forecastLine.textContent=''
      message('error',errorText(e))
      go.disabled=true
    }
  }
  settings.oninput=prepare
  button('Export').onclick=()=>{
    hooks.pause()
    if(!hooks.ready()){hooks.warn('Wait for the frame to settle.');return}
    const edit=hooks.edit(),p=edit.project
    if(edit.draft){hooks.warn('Add a key before exporting this adjustment.');return}
    const at=Math.min(p.tick,p.source.end-1)
    $('#filmExportRange').replaceChildren(p.reel?reelLabel:build)
    useReel.checked=!!p.reel&&(!p.output||!!p.output.reel)
    reelSize.textContent=p.reel?'Use reel · '+p.reel.length+(p.reel.length===1?' clip':' clips'):''
    start.value=String(p.output?.start??at)
    end.value=String(p.output?.end??Math.min(at+40,p.source.end))
    end.max=String(p.source.end)
    start.max=String(p.source.end-1)
    resolution.value=p.frame.width+'x'+p.frame.height
    fps.value=p.frame.fps.join('/')
    shutter.value=String(p.frame.shutter??0)
    if(!resolution.value)resolution.value='1920x1080'
    if(!fps.value)fps.value='24/1'
    prepare()
    panel.showModal()
    $('#filmOutputBody').scrollTop=0
  }
  function busy(value:boolean){
    running=settings.disabled=close.disabled=go.hidden=value
    clear.hidden=value||!location
    cancel.hidden=!value
    cancel.disabled=false
  }
  close.onclick=()=>{if(!running)panel.close()}
  cancel.onclick=()=>{
    stop=true
    controller.abort()
    cancel.disabled=true
    message('stopping','Closing render files safely…')
  }
  panel.oncancel=e=>{if(running){e.preventDefault();cancel.click()}}
  const filename=()=>useReel.checked?'reel-'+hooks.edit().project.id.slice(0,8):start.value+'-'+end.value
  save.onclick=()=>{if(result)hooks.download(result,'Sitara-'+(format.value==='audio'?'audio':'frames')+'-'+filename()+'.zip')}
  video.onclick=()=>{if(movie)hooks.download(movie,'Sitara-'+filename()+'.webm')}
  tracks.onclick=()=>{if(sound)hooks.download(sound,'Sitara-audio-'+filename()+'.zip')}
  clear.onclick=async()=>{
    if(!location||running)return
    if(!clearing){
      clear.textContent='Confirm removal'
      message('confirm','Remove this render from the browser? Save the files first. The film project stays in the editor.')
      clearing=true
      return
    }
    try{
      await location.parent.removeEntry(location.id,{recursive:true})
      prepare()
      message('idle','Removed the local render cache for this range.')
    }catch(e){message('error',errorText(e))}
  }
  go.onclick=async()=>{
    if(running)return
    stop=false
    controller=new AbortController()
    const job=read(),info=forecast(job),begin=performance.now()
    result=location=undefined
    movie=sound=undefined
    save.hidden=watch.hidden=video.hidden=tracks.hidden=true
    progress.value=0
    busy(true)
    message('working','Checking local storage…')
    const complete=(file:File,encoding:Codec)=>{
      movie=file
      watch.hidden=video.hidden=false
      progress.value=progress.max
      const elapsed=(performance.now()-begin)/1000
      message('done',frameCount(info.count)+' · '+(encoding.video.codec==='vp8'?'VP8':'VP9')+' + Opus · '+size(file.size)+' · '+elapsed.toFixed(1)+' s elapsed')
      go.textContent='Render again'
    }
    let entered=false
    try{
      const encoding=job.format==='movie'||job.format==='video'?await codec(job):undefined
      await capacity(info.bytes)
      location=await locationFor(job)
      if(stop){message('stopped','Stopped before rendering.');return}
      hooks.commit(job.project)
      entered=true
      const stage=hooks.begin(job)
      if(job.format==='audio'){
        const audio=await mix(job,stage,location.folder,()=>stop,(completed,_verified,phase)=>{
          progress.value=completed
          if(!stop)message('working',phase+' · '+completed+' / '+progress.max+' ticks')
        })
        if(!audio){message('stopped','Stopped. Run again to rebuild the sound tracks.');return}
        result=audio.result
        save.hidden=false
        const quiet=audio.tracks.filter(t=>!t.peak).map(t=>t.name)
        message('done',audio.tracks.length+' WAVs · '+size(audio.bytes)+(quiet.length?' · Silent here · '+quiet.join(', '):''))
        go.textContent='Render again'
        return
      }
      if(job.format==='video'&&encoding){
        const file=await directMovie(job,stage,location.folder,encoding,controller.signal,(text,portion)=>{
          progress.value=progress.max*portion
          if(!stop)message('working',text)
        })
        if(file)complete(file,encoding)
        else message('stopped','Stopped. Render again to start the movie from the beginning.')
        return
      }
      const done=await renderFrames(job,stage,location.folder,resume.checked,()=>stop,(completed,verified,phase)=>{
        progress.value=completed*(encoding?.6:1)
        if(!stop)message('working',phase+' · '+completed+' / '+info.count+' · '+verified+' reused')
      })
      if(!done){
        go.textContent='Resume render'
        message('stopped','Stopped at '+Math.round(progress.value/(encoding?.6:1))+' / '+info.count+'. Resume with the same film, range and output settings.')
        resume.checked=true
        return
      }
      result=done.result
      save.hidden=false
      if(encoding){
        const audio=await mix(job,stage,location.folder,()=>stop,(completed,_verified,phase)=>{
          progress.value=progress.max*(.60+.12*completed/info.ticks)
          if(!stop)message('working',phase+' · '+completed+' / '+info.ticks+' ticks')
        })
        if(audio){
          sound=audio.result
          tracks.hidden=false
          const source={folder:location.folder,frames:done.result,pictures:done.pictures,
            mix:sound,master:audio.tracks[0]}
          movie=await encodeMovie(job,source,encoding,controller.signal,(text,portion)=>{
            progress.value=progress.max*(.72+.28*portion)
            if(!stop)message('working',text)
          })
        }
        if(!movie){
          message('stopped','Picture archive ready. Resume to mix the sound and encode the movie again.')
          resume.checked=true
          go.textContent='Resume render'
          return
        }
        complete(movie,encoding)
        return
      }
      const elapsed=(performance.now()-begin)/1000
      message('done',frameCount(info.count)+' · '+done.verified+' reused · '+size(done.bytes)+' ZIP · '+elapsed.toFixed(1)+' s elapsed')
      go.textContent='Render again'
    }catch(e){message('error',errorText(e))}
    finally{
      try{if(entered)hooks.finish()}catch(e){message('error',errorText(e))}
      busy(false)
    }
  }
}
