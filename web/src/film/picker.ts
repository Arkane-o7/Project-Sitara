import {selector as $} from '../platform'
import {readRecording} from '../recording-data'
import type {Progress} from '../load-flight'
import type {Edit} from './edit'
import {button,input} from './sequence'
import {eventTick,sceneTick,scenes,fromDeparture,fromGround,type Scene} from './scenes'
import type {Replay,Take} from './replay'

export type Draft={edit:Edit;saved:boolean}
type Options={
  current:()=>Replay;stamp:(tick:number)=>string;pause:()=>void;ready:()=>boolean
  jump:(tick:number)=>void;open:(take:Take,draft?:Draft)=>Promise<void>
  report:(error:unknown)=>void
}

export function picker({current,stamp,pause,ready,jump,open,report}:Options){
  const panel=$<HTMLDialogElement>('#filmScenePanel')
  const build=$<HTMLDialogElement>('#filmBuild')
  const cancel=button('BuildCancel'),meter=$<HTMLProgressElement>('#filmBuildMeter')
  const drafts=new Map<string,Draft>()
  const heading=(parent:HTMLElement,text:string)=>{
    const title=document.createElement('h3')
    title.textContent=text
    parent.append(title)
  }
  function row(parent:HTMLElement,title:string,detail:string,run:()=>void){
    const choice=document.createElement('button')
    choice.textContent=title
    if(detail){
      const sub=document.createElement('small')
      sub.textContent=detail
      choice.append(sub)
    }
    choice.onclick=()=>{panel.close();run()}
    parent.append(choice)
    return choice
  }
  function show(){
    pause()
    if(!ready()){report(Error('Wait for the frame to settle.'));return}
    const {project,events}=current()
    const list=$('#filmSceneList'),shelf=$('#filmDrafts')
    $('#filmBranchInfo').textContent='Branch '+project.source.branch+' · '+stamp(project.tick)
    list.replaceChildren()
    shelf.replaceChildren()
    const absent:Scene[]=[],crew:Scene[]=[],ground:Scene[]=[]
    const isExercise=events.some(e=>e.kind==='crew-preparation')
    const here=document.createElement('div')
    here.className='film-scenes'
    for(const scene of scenes){
      const [id,name]=scene
      if(fromDeparture(scene)&&!isExercise){crew.push(scene);continue}
      const tick=sceneTick(events,scene)
      if(tick===undefined){(fromGround(scene)?ground:fromDeparture(scene)?crew:absent).push(scene);continue}
      const item=row(here,name,stamp(tick),()=>jump(tick))
      item.dataset.scene=id
      if(tick===project.tick)item.setAttribute('aria-current','true')
    }
    for(const [kind,name] of [
      ['hold','Count on hold'],['escape-ignition','Escape ignition'],['early-cutoff','Early cutoff'],
      ['land-impact','Ground contact']
    ]){
      const tick=eventTick(events,kind)
      if(tick===undefined)continue
      const item=row(here,name,stamp(tick),()=>jump(tick))
      item.dataset.scene=kind
      if(tick===project.tick)item.setAttribute('aria-current','true')
    }
    if(here.childElementCount){
      heading(list,'In this take')
      list.append(here)
    }
    for(const group of [absent,crew,ground]){
      if(!group.length)continue
      heading(list,group===ground?'Assembly and rollout · New exercise':group===crew?'Crew departure · New exercise':'Full rehearsal · New take')
      const other=document.createElement('div')
      other.className='film-scenes'
      for(const scene of group)
        row(other,scene[1],'',()=>void open({scene})).dataset.scene=scene[0]
      list.append(other)
    }
    if(drafts.size)heading(shelf,'Other takes in this tab')
    for(const draft of drafts.values()){
      const p=draft.edit.project
      row(shelf,p.name,(draft.saved?'Saved':'Unsaved')+' · Tick '+p.tick,()=>void open({project:p},draft))
    }
    panel.showModal()
    panel.scrollTop=0
  }
  button('Scenes').onclick=show
  button('SceneClose').onclick=()=>panel.close()
  const file=input('FlightFile')
  button('FlightImport').onclick=()=>file.click()
  file.onchange=async()=>{
    const item=file.files?.[0]
    file.value=''
    if(!item)return
    try{
      const record=await readRecording(item)
      if(!panel.open)return
      panel.close()
      await open({record})
    }catch(error){panel.close();report(error)}
  }
  function begin(take:Take):Progress{
    let cancelled=false
    cancel.textContent='Cancel'
    cancel.disabled=false
    cancel.onclick=()=>{cancelled=true;cancel.disabled=true;cancel.textContent='Cancelling…'}
    build.oncancel=e=>{e.preventDefault();cancel.click()}
    $('#filmBuildTitle').textContent='fork' in take?'Simulating branch '+take.fork.branch:'scene' in take?
      (fromGround(take.scene)?'Ground to flight · ':fromDeparture(take.scene)?'Crew departure · ':'Full rehearsal · ')+take.scene[1]:'Restoring the flight'
    meter.max=1
    meter.value=0
    const status=$('#filmBuildTime')
    status.textContent='Checking the recording…'
    build.showModal()
    cancel.focus()
    return step=>{
      if(cancelled)return false
      if(!step.target&&!step.ready){
        meter.removeAttribute('value')
        status.textContent='Preparing ground exercise · Tick '+step.tick
        return true
      }
      meter.max=Math.max(1,step.target)
      meter.value=step.ready?meter.max:step.tick
      const text=step.ready?'Framing the scene…':Math.floor(100*meter.value/meter.max)+'% simulated'
      if(text!==status.textContent)status.textContent=text
      if(step.ready)cancel.disabled=true
      return true
    }
  }
  // Preserve lens drafts, undo history and save state, but release inactive
  // simulation workers and their checkpoints. Reopen only on request.
  function store(prior:Draft,id:string){
    drafts.delete(id)
    if(prior.edit.project.id!==id)drafts.set(prior.edit.project.id,prior)
  }
  return {begin,finish:()=>build.close(),store}
}
