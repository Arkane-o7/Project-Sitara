import {selector as $,low} from '../../platform'
import type {Edit} from '../edit'
import type {Project} from '../project'
import {button,input,select} from '../sequence'
import {cadences,forecast,sizes,size,type Job} from './cadence'
import {renderFrames,type Stage} from './render'
import {capacity,locationFor} from './storage'

type Hooks={
  edit:()=>Edit
  pause:()=>void
  ready:()=>boolean
  backend:string
  begin:(job:Job)=>Stage
  finish:()=>void
  download:(file:Blob,name:string)=>void
  commit:(project:Project)=>void
  warn:(s:string)=>void
}
const errorText=(e:unknown)=>e instanceof Error?e.message:String(e)

export function exportPanel(hooks:Hooks){
  const panel=$<HTMLDialogElement>('#filmExportPanel')
  const resolution=select('Resolution'),fps=select('Fps')
  const start=input('In'),end=input('Out'),resume=input('Resume')
  const forecastLine=$('#filmForecast'),note=$('#filmProgressNote')
  const settings=$<HTMLFieldSetElement>('#filmOutputSettings')
  const progress=$<HTMLProgressElement>('#filmProgress')
  const go=button('Render'),save=button('DownloadFrames'),clear=button('ClearRender')
  const cancel=button('CancelRender'),close=button('ExportClose')
  let running=false,stop=false,clearing=false
  let result:File|undefined,location:Awaited<ReturnType<typeof locationFor>>|undefined
  for(const s of sizes)resolution.add(new Option(s.replace('x',' × '),s))
  for(const s of cadences){
    const [n,d]=s.split('/').map(Number)
    fps.add(new Option(d===1?String(n):(n/d).toFixed(3),s))
  }
  function read():Job{
    const project=structuredClone(hooks.edit().project)
    const [width,height]=resolution.value.split('x').map(Number)
    const [n,d]=fps.value.split('/').map(Number)
    project.frame={...project.frame,width,height,fps:[n,d]}
    project.output={start:start.valueAsNumber,end:end.valueAsNumber}
    project.preview=null
    return {project,...project.output,backend:hooks.backend,quality:low?'Low':'High'}
  }
  function message(state:string,s:string){
    panel.dataset.state=state
    note.textContent=s
  }
  function prepare(){
    clearing=false
    clear.textContent='Clear cache'
    result=location=undefined
    save.hidden=clear.hidden=true
    go.hidden=false
    go.textContent='Render frames'
    progress.value=0
    try{
      const job=read(),info=forecast(job)
      progress.max=info.count
      forecastLine.textContent=info.count+' frames · '+info.seconds.toFixed(3)+' s · '+job.quality+' · '+job.backend
      message('idle','Allow up to '+size(info.bytes)+' including a downloaded copy. The browser keeps a local cache until cleared or evicted.')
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
    start.value=String(p.output?.start??at)
    end.value=String(p.output?.end??Math.min(at+40,p.source.end))
    end.max=String(p.source.end)
    start.max=String(p.source.end-1)
    resolution.value=p.frame.width+'x'+p.frame.height
    fps.value=p.frame.fps.join('/')
    if(!resolution.value)resolution.value='1920x1080'
    if(!fps.value)fps.value='24/1'
    prepare()
    panel.showModal()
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
    cancel.disabled=true
    message('stopping','Closing the current frame safely…')
  }
  panel.oncancel=e=>{if(running){e.preventDefault();cancel.click()}}
  save.onclick=()=>{if(result)hooks.download(result,'Sitara-'+start.value+'-'+end.value+'.zip')}
  clear.onclick=async()=>{
    if(!location||running)return
    if(!clearing){
      clear.textContent='Confirm removal'
      message('confirm','Remove this render from the browser? Save the ZIP first. The film project stays in the editor.')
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
    const job=read(),info=forecast(job),begin=performance.now()
    result=location=undefined
    save.hidden=true
    progress.value=0
    busy(true)
    message('working','Checking local storage…')
    let entered=false
    try{
      await capacity(info.bytes)
      location=await locationFor(job)
      if(stop){message('stopped','Stopped before rendering.');return}
      hooks.commit(job.project)
      entered=true
      const stage=hooks.begin(job)
      const done=await renderFrames(job,stage,location.folder,resume.checked,()=>stop,(completed,verified,phase)=>{
        progress.value=completed
        if(!stop)message('working',phase+' · '+completed+' / '+info.count+' · '+verified+' reused')
      })
      if(!done){
        go.textContent='Resume render'
        message('stopped','Stopped at '+progress.value+' / '+info.count+'. Resume with the same film, range and output settings.')
        resume.checked=true
        return
      }
      result=done.result
      save.hidden=false
      const elapsed=(performance.now()-begin)/1000
      message('done',info.count+' frames · '+done.verified+' reused · '+size(done.bytes)+' ZIP · '+elapsed.toFixed(1)+' s elapsed')
      go.textContent='Render again'
    }catch(e){message('error',errorText(e))}
    finally{
      try{if(entered)hooks.finish()}catch(e){message('error',errorText(e))}
      busy(false)
    }
  }
}
