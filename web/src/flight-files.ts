import {type LocalRecording, listRecordings, readRecording, recordingInfo, recordingName} from './recording-data'
import {checkpointName,rangeTime,type Checkpoints} from './checkpoints'
import type {Pilot} from './pilot'
import './flight-files.css'

type FileMenu={
  pilot:Pilot;checkpoints:Checkpoints;active:boolean
  drawer:HTMLDialogElement;body:HTMLElement
  open:(heading:string)=>void
  option:(label:string,click:()=>void,warn?:boolean)=>HTMLButtonElement
  paragraph:(message:string)=>void
  notice:(error:unknown)=>void
  restore:(record:string)=>Promise<boolean>
  back:()=>void
}

function download(record:string){
  const url=URL.createObjectURL(new Blob([record],{type:'application/octet-stream'}))
  const link=document.createElement('a')
  link.href=url
  link.download=recordingName(record)
  document.body.append(link)
  try{link.click()}finally{
    link.remove()
    // Let the browser start the download before releasing the local URL.
    setTimeout(()=>URL.revokeObjectURL(url),30000)
  }
}

// The main drawer owns the focus trap. All file and checkpoint screens
// suspend advancement without issuing a pause command into the recording.
export async function flightFiles(ui:FileMenu) {
  const {drawer,body,open,option,paragraph,pilot,active}=ui
  const page=(heading:string)=>{
    open(heading)
    drawer.dataset.panel='checkpoints'
    drawer.scrollTop=0
  }
  const visible=(n:HTMLElement)=>drawer.open && body.contains(n)
  const heading=(name:string)=>{
    const h=document.createElement('h3')
    h.className='shelfTitle'
    h.textContent=name
    body.append(h)
    return h
  }
  const details=({name,record}:LocalRecording,external=false)=>{
    const info=recordingInfo(record)
    page('Recording details')
    const title=heading(name)
    title.tabIndex=-1
    title.focus({preventScroll:true})
    if(info){
      const line=document.createElement('strong')
      line.className='shelfTime'
      line.textContent=rangeTime(info.tick)
      body.append(line)
      paragraph('Range time · Run '+info.run+' · Branch '+info.branch)
      paragraph('Model '+info.model.slice(0,12)+' · '+info.commands+(info.commands===1?' command':' commands'))
      if(info.model===pilot.state.model){
        paragraph(active?'Loading replaces your open flight. Local saves stay on this device.':'The simulator checks the recording before opening it.')
        const load=option('Load recording',async()=>{
          if(load.disabled)return
          load.disabled=true
          try{
            if(await ui.restore(record))return
          }catch(error){if(visible(load))ui.notice(error)}
          if(visible(load)){load.disabled=false;load.focus({preventScroll:true})}
        },active)
      }else paragraph('This recording needs model '+info.model.slice(0,12)+'. Open it in the matching build. This build uses '+pilot.state.model.slice(0,12)+'.')
    }else paragraph('The header of this recording is unreadable. You can still keep a copy.')
    if(!external)option('Download .sitara',()=>download(record))
    option('Back to flight files',show)
  }
  const item=(row:LocalRecording)=>{
    const info=recordingInfo(row.record)
    const button=option(row.name,()=>details(row))
    button.className='shelfRow'
    if(!info)return
    const when=document.createElement('code')
    when.textContent=rangeTime(info.tick)
    const text=document.createElement('small')
    text.textContent=(info.model!==pilot.state.model?'Needs model ':'Model ')+info.model.slice(0,12)+' · Branch '+info.branch
    button.append(when,text)
  }
  const previous=(model:string)=>{
    page('Earlier checkpoints')
    heading('Model '+model.slice(0,12))
    paragraph('Use the matching build to fly these recordings.')
    const back=option('Back to flight files',show)
    back.focus({preventScroll:true})
    void ui.checkpoints.list(model).then(rows=>{
      if(!visible(back))return
      if(!rows.length)paragraph('No recordings remain for this model.')
      for(const row of rows)item({name:checkpointName(row),record:row.record})
    }).catch(()=>{if(visible(back))paragraph('Cannot open these recordings.')})
  }
  let current:string|undefined
  function show(){
    page('Flight files')
    const chooser=document.createElement('input')
    chooser.type='file'
    chooser.accept='.sitara'
    chooser.hidden=true
    chooser.setAttribute('aria-label','Recording file')
    const choose=option('Open a .sitara file…',()=>chooser.click())
    chooser.onchange=async()=>{
      const file=chooser.files?.[0]
      chooser.value=''
      if(!file)return
      choose.disabled=true
      try{
        const record=await readRecording(file)
        if(visible(choose))details({name:file.name,record},true)
      }catch(error){
        if(visible(choose))ui.notice(error)
      }finally{
        choose.disabled=false
        if(visible(choose))choose.focus({preventScroll:true})
      }
    }
    body.append(chooser)
    if(current){
      const record=current
      option('Download current flight',()=>download(record))
    }
    paragraph('Keep a copy outside browser storage. Recordings contain the mission inputs and require the same model. Files stay on this computer.')
    option('Back to checkpoints',ui.back)
    choose.focus({preventScroll:true})
    try{
      const saved=listRecordings()
      if(saved.length){heading('On this device');saved.forEach(item)}
    }catch{paragraph('Browser storage is unavailable. File transfer still works.')}
    // Load independently so private browsing or an IndexedDB error cannot
    // block file access, or append old buttons after another screen opens.
    void ui.checkpoints.previousModels().then(models=>{
      if(!visible(choose)||!models.length)return
      heading('Earlier checkpoints')
      for(const model of models)option('Model '+model.slice(0,12),()=>previous(model))
    }).catch(()=>{
      if(visible(choose))paragraph('Cannot read earlier checkpoints on this device.')
    })
    void ui.checkpoints.list().then(rows=>{
      if(!visible(choose)||!rows.length)return
      heading('Automatic checkpoints')
      for(const row of rows)item({name:checkpointName(row),record:row.record})
    }).catch(()=>{if(visible(choose))paragraph('Cannot read automatic checkpoints on this device.')})
  }
  page('Flight files')
  if(active){
    const mark=option('Reading flight…',()=>{})
    mark.disabled=true
    try{current=(await pilot.run('save')).save}
    catch{current=undefined}
    if(!visible(mark))return
  }
  show()
  if(active&&!current)ui.notice('Unable to read the current flight. Saved recordings are still available.')
}
