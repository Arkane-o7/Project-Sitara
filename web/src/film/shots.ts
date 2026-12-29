import {selector as $} from '../platform'
import type {FlightEvent,Snapshot} from '../pilot'
import {button,input} from './sequence'
import {curves,defaultLens,validLens,type CameraTrack,type Lens,type CameraKey} from './project'
import type {Edit} from './edit'

type Shot=Omit<CameraTrack,'id'>
type Stored={schema:1;shot:Shot;created:number}
const prefix='sitara.shot.1.'
const key=(lens:Lens,tick:number):CameraKey=>({...lens,tick,curve:'ease'})

function save(shot:Shot){
  const keys=shot.keys.map(k=>({...k,tick:k.tick-shot.keys[0].tick}))
  const item:Stored={schema:1,created:Date.now(),shot:{...shot,keys}}
  localStorage.setItem(prefix+crypto.randomUUID(),JSON.stringify(item))
}
function list(){
  const shots:Stored[]=[]
  let invalid=0
  for(let i=0;i<localStorage.length;i++){
    const slot=localStorage.key(i)
    if(!slot?.startsWith(prefix))continue
    try{
      const item:Stored=JSON.parse(localStorage.getItem(slot)!)
      const {keys,name,pose}=item.shot
      if(item.schema!==1||!Number.isSafeInteger(item.created)||typeof name!=='string'||!name.trim()||name.length>64||
        !validLens(pose)||!Array.isArray(keys)||keys.length>10000||
        !keys.every((k,i)=>validLens(k)&&Number.isSafeInteger(k.tick)&&
          (i?k.tick>keys[i-1].tick:k.tick===0)&&Object.hasOwn(curves,k.curve)))
        throw Error('Damaged shot')
      shots.push(item)
    }catch{invalid++}
  }
  return {shots:shots.sort((a,b)=>b.created-a.created),invalid}
}
function reuse(e:Edit,shot:Shot){
  const keys=shot.keys.map(k=>({...k,tick:k.tick+e.tick}))
  if(keys.some(k=>k.tick>e.project.source.end))throw Error('Place this shot earlier. Its last key falls outside the recording.')
  e.useTrack({...shot,keys})
}

// This is an edit on a recording. Offsets in seconds are editorial choices,
// never estimates of an event that the command pilot did not report.
export function launchEdit(e:Edit,events:FlightEvent[],state:Snapshot){
  const ignition=events.find(x=>x.kind==='ignition')
  if(!ignition)throw Error('This recording has no ignition event.')
  const tick=Number(ignition.tick)
  const {project}=e
  if(tick+320>project.source.end)throw Error('This sequence needs 16 seconds of recorded ascent.')
  if(project.cameras.length>29)throw Error('The three-shot edit needs three free camera slots.')
  e.remember()
  const next=Math.max(...project.cameras.map(c=>c.id))+1
  const wide=defaultLens('free')
  const distant=defaultLens('range',Math.hypot(...state.range.optical.pier))
  const on=defaultLens('onboard')
  project.cameras.push(
    {id:next,name:'Pad wide',pose:wide,keys:[key(wide,tick),key({...wide,focal:24},tick+100)]},
    {id:next+1,name:'Range follow',pose:distant,keys:[key(distant,tick+100),key({...distant,focal:410},tick+150)]},
    {id:next+2,name:'Looking back',pose:on,keys:[key(on,tick+320)]})
  const start=events.some(e=>e.kind==='crew-preparation')?Math.max(0,tick-240):0
  const earlier=project.cuts.filter(c=>c.tick<start)
  const later=project.cuts.filter(c=>c.tick>tick+320)
  project.cuts=[...earlier,{tick:start,camera:next},{tick:tick+100,camera:next+1},{tick:tick+320,camera:next+2},...later]
  e.preview=null
  e.seek(tick)
}
type Options={
  edit:()=>Edit; change:(fn:(e:Edit)=>void)=>void; pause:()=>void
  events:()=>FlightEvent[]; state:()=>Snapshot
}
export function shots({edit,change,pause,events,state}:Options){
  const panel=$<HTMLDialogElement>('#filmShotPanel'),name=input('ShotName'),message=$('#filmShotNote')
  function populate(){
    const {shots,invalid}=list()
    const host=$('#filmShotList')
    host.replaceChildren()
    if(!shots.length)host.textContent='No saved camera moves yet.'
    for(const {shot} of shots){
      const row=document.createElement('button')
      row.dataset.template=shot.name
      row.textContent=shot.name+' · '+shot.keys.length+' keys'
      row.onclick=()=>{panel.close();change(e=>reuse(e,shot))}
      host.append(row)
    }
    if(invalid)host.append(invalid+' unreadable shots kept in storage.')
  }
  button('Shots').onclick=()=>{
    pause()
    name.value=edit().track.name
    message.textContent=edit().draft?'Add a key before saving this adjustment.':'Load a shot to preview it from the current tick.'
    button('StoreShot').disabled=edit().draft
    button('LaunchEdit').disabled=!events().some(e=>e.kind==='ignition')
    try{populate()}catch{message.textContent='Local shot storage is unavailable.'}
    panel.showModal()
  }
  button('StoreShot').onclick=()=>{
    const {keys,pose}=edit().track
    try{
      save({name:name.value.trim()||edit().track.name,keys,pose})
      populate()
      message.textContent='Camera saved in this browser.'
    }catch{message.textContent='Saving failed. Check browser storage.'}
  }
  button('ShotClose').onclick=()=>panel.close()
  button('LaunchEdit').onclick=()=>{panel.close();change(e=>launchEdit(e,events(),state()))}
}
