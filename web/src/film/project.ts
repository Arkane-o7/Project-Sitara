import {peninsula} from './overflight'
import type {Snapshot,V3} from '../pilot'
import {recordingInfo} from '../recording-data'

export const tickHz=20
export const shutterAngles=[0,90,180,270,360]
export const mounts={
  free:'Free camera',range:'Range tracker',tower:'Service tower',chase:'Chase',onboard:'Onboard',
  seat:'Crew seat',cabin:'Crew wide',portCrew:'Port portrait',centreCrew:'Centre portrait',
  starboardCrew:'Starboard portrait',portProfile:'Port at window',starboardProfile:'Starboard at window',
  left:'Port window',right:'Starboard window',earth:'Virtual orbital camera',swimmer:'Follow swimmer',
  yardWide:'Ground wide',yardDetail:'Ground detail',yardAlternate:'Ground reverse',
  fitting:'Suit room',chair:'Suit close-up',dial:'Pressure gauge',side:'Suit profile',
  van:'Van follow',road:'Approach',passenger:'Front passenger',riders:'Van interior',walk:'On foot'
}
export type Mount=keyof typeof mounts
export const targets={stack:'Launch vehicle',crew:'Crew module',base:'Engine bells',pad:'Launch table',fixed:'Fixed heading',native:'Mount axis',surface:'Surface coordinates'}
export type Target=keyof typeof targets
export const curves={linear:'Linear',ease:'Ease in and out',hold:'Hold'}
export type Lens={
  mount:Mount; target:Target; pos:V3; pan:number; tilt:number; roll:number
  latitude?:number; longitude?:number; level?:boolean
  focal:number; focus:number; iris:number; exposure?:number
  warmth?:number; contrast?:number; saturation?:number; gradeMix?:number
}
export type CameraKey=Lens & {tick:number; curve:keyof typeof curves}
export type CameraTrack={id:number; name:string; pose:Lens; keys:CameraKey[]}
export type Cut={tick:number; camera:number}
export type Clip={start:number;end:number;name:string;camera?:number}
export const reelLimit=256
export type Flight=Pick<Snapshot,'scenario'|'revision'|'model'|'seed'|'run'|'branch'>&{record:string; end:number}
export type Project={
  schema:1; id:string; name:string; saved:number; source:Flight; tick:number
  origin?:{id:string;tick:number;branch:number}
  preview?:number|null; cameras:CameraTrack[]; cuts:Cut[]; speeds:{tick:number;rate:number}[]
  frame:{width:number;height:number;fps:[number,number];sensor:number;shutter?:number}
  output?:{start:number;end:number;reel?:boolean}
  reel?:Clip[]; screenClean?:boolean
  listener:'camera'|'range'|'cabin'; mix:{exterior:number;crew:number;radio:number;ambience?:number;structure?:number}
}
export const clamp=(v:number,min:number,max:number)=>Math.max(min,Math.min(max,v))
export const sourceOf=({scenario,revision,model,seed,run,branch,tick}:Snapshot,record:string):Flight=>
  ({scenario,revision,model,seed,run,branch,record,end:Number(tick)})
export function defaultLens(mount:Mount,range=3000):Lens{
  const near=!['free','tower','range'].includes(mount)
  const focal={free:21,range:Math.round(range*20.25/78),tower:16,chase:28,onboard:16,seat:21,cabin:16,portCrew:32,centreCrew:31,starboardCrew:32,
    portProfile:19,starboardProfile:19,left:19,right:19,earth:40,swimmer:48,
    yardWide:14,yardDetail:20,yardAlternate:18,
    fitting:18,chair:29,dial:32,side:29,van:31,road:27,passenger:17,riders:16,walk:15}
  return {mount,...(mount==='earth'?peninsula:{}),target:mount==='earth'?'surface':near?'native':'stack',pos:mount==='swimmer'?[4.2,1.1,.85]:[0,-78,1.6],pan:0,tilt:0,roll:0,
    focal:clamp(focal[mount],8,5000),focus:0,iris:0,exposure:mount==='swimmer'?1.8:0}
}
export const createProject=(source:Flight,tick:number):Project=>({
  schema:1,id:crypto.randomUUID(),name:'Gaganyaan · Liftoff',saved:0,source,tick,
  cameras:[{id:1,name:'Camera A',pose:defaultLens('free'),keys:[]}],cuts:[{tick:0,camera:1}],
  speeds:[{tick:0,rate:1}],frame:{width:1920,height:1080,fps:[20,1],sensor:36},
  listener:'camera',mix:{exterior:1,crew:1,radio:1,ambience:1,structure:1}
})
export function upsert<T extends {tick:number}>(keys:T[],key:T){
  const i=keys.findIndex(k=>k.tick>=key.tick)
  if(i<0)keys.push(key)
  else keys.splice(i,+(keys[i].tick===key.tick),key)
}
export function segment<T extends {tick:number}>(keys:T[],tick:number){
  let l=0,r=keys.length
  while(l<r){
    const mid=(l+r)>>>1
    if(keys[mid].tick<=tick)l=mid+1
    else r=mid
  }
  return Math.max(0,l-1)
}
export function keyed(track:CameraTrack,tick:number):Lens{
  const {keys}=track
  if(!keys.length)return structuredClone(track.pose)
  const i=segment(keys,tick),a=keys[i],b=keys[i+1]
  const {tick:at,curve,...start}=a
  const lens=structuredClone(start)
  if(!b||tick<=at||curve==='hold'||a.mount!==b.mount||a.target!==b.target)return lens
  const u=(tick-at)/(b.tick-at),t=curve==='ease'?u*u*(3-2*u):u
  const lerp=(x:number,y:number)=>x+(y-x)*t
  const angle=(x:number,y:number)=>lerp(x,x+((y-x+540)%360)-180)
  lens.pos=a.pos.map((x,j)=>lerp(x,b.pos[j])) as V3
  for(const k of ['pan','tilt','roll'] as const)lens[k]=angle(a[k],b[k])
  if(a.target==='surface'){
    lens.latitude=lerp(a.latitude??peninsula.latitude,b.latitude??peninsula.latitude)
    const degrees=angle(a.longitude??peninsula.longitude,b.longitude??peninsula.longitude)
    lens.longitude=((degrees+180)%360+360)%360-180
  }
  lens.focal=lerp(a.focal,b.focal)
  lens.exposure=lerp(a.exposure??0,b.exposure??0)
  for(const k of ['warmth','contrast','saturation','gradeMix'] as const){
    if(a[k]===undefined&&b[k]===undefined)continue
    const standard=k==='warmth'?0:100
    lens[k]=lerp(a[k]??standard,b[k]??standard)
  }
  if(a.iris&&b.iris)lens.iris=lerp(a.iris,b.iris)
  if(a.focus&&b.focus)lens.focus=1/lerp(1/a.focus,1/b.focus)
  return lens
}
export function onAir(project:Project,tick=project.tick,camera?:number){
  const id=camera??project.cuts[segment(project.cuts,tick)].camera
  const track=project.cameras.find(c=>c.id===id)
  if(!track)throw Error('The cut references a missing camera.')
  return track
}

const prefix='sitara.film.1.'
const numeric=(n:number,min:number,max:number)=>Number.isFinite(n)&&n>=min&&n<=max
const named=(s:string)=>typeof s==='string'&&s.trim().length>0&&s.length<=64
export function validLens(l:Lens){
  return l&&Object.hasOwn(mounts,l.mount)&&Object.hasOwn(targets,l.target)&&
    (l.level===undefined||typeof l.level==='boolean')&&
    (l.latitude===undefined||numeric(l.latitude,-90,90))&&
    (l.longitude===undefined||numeric(l.longitude,-180,180))&&
    Array.isArray(l.pos)&&l.pos.length===3&&l.pos.every(x=>numeric(x,-1000000,1000000))&&
    [l.pan,l.tilt,l.roll].every(x=>numeric(x,-180,180))&&numeric(l.focal,8,5000)&&
    numeric(l.iris,0,64)&&numeric(l.focus,0,10000000)&&numeric(l.exposure??0,-4,4)&&
    numeric(l.warmth??0,-100,100)&&numeric(l.contrast??100,50,150)&&
    numeric(l.saturation??100,0,180)&&numeric(l.gradeMix??100,0,100)
}
export function decodeProject(text:string):Project{
  if(text.length>20*1024*1024)throw Error('Choose a project under 20 MiB.')
  const p:Project=JSON.parse(text)
  if(p?.schema!==1||typeof p.source?.record!=='string')throw Error('This film needs another version of Sitara.')
  const {source:s,frame:f}=p
  const meta=recordingInfo(s.record)
  if(!meta||/[^ -~]/.test(s.record)||!/#\d{1,10}$/.test(s.record)||
    meta.model!==s.model||meta.run!==s.run||meta.branch!==s.branch||+meta.tick!==s.end)
    throw Error('Recording and film do not match. Your project is unchanged.')
  const tick=(x:number)=>Number.isInteger(x)&&numeric(x,0,s.end)
  const ordered=(keys:{tick:number}[])=>Array.isArray(keys)&&keys.length<=10000&&
    keys.every((k,i)=>k&&tick(k.tick)&&(!i||k.tick>keys[i-1].tick))
  const id=(x:number)=>Number.isInteger(x)&&numeric(x,1,100000)
  if(!named(p.id)||!/^[\w-]+$/.test(p.id)||!named(p.name)||!Number.isSafeInteger(p.saved)||!tick(p.tick)||
    p.origin!==undefined&&(!p.origin||!named(p.origin.id)||!/^[\w-]+$/.test(p.origin.id)||p.origin.id===p.id||
      !tick(p.origin.tick)||!Number.isInteger(p.origin.branch)||!numeric(p.origin.branch,1,4294967295)||p.origin.branch===s.branch)||
    !Array.isArray(p.cameras)||!p.cameras.length||p.cameras.length>32||
    !p.cameras.every(c=>id(c.id)&&named(c.name)&&validLens(c.pose)&&ordered(c.keys)&&c.keys.every(k=>validLens(k)&&Object.hasOwn(curves,k.curve)))||
    p.preview!=null&&!p.cameras.some(c=>c.id===p.preview)||
    new Set(p.cameras.map(c=>c.id)).size!==p.cameras.length||
    !ordered(p.cuts)||p.cuts[0]?.tick!==0||!p.cuts.every(k=>p.cameras.some(c=>c.id===k.camera))||
    !ordered(p.speeds)||p.speeds[0]?.tick!==0||!p.speeds.every(k=>numeric(k.rate,.05,100))||
    !f||![f.width,f.height].every(x=>Number.isInteger(x)&&numeric(x,64,8192))||
    p.screenClean!==undefined&&typeof p.screenClean!=='boolean'||
    p.reel!==undefined&&(!Array.isArray(p.reel)||!p.reel.length||p.reel.length>reelLimit||
      !p.reel.every(c=>c&&named(c.name)&&tick(c.start)&&tick(c.end)&&c.start<c.end&&
        (c.camera===undefined||p.cameras.some(track=>track.id===c.camera))))||
    p.output!==undefined&&(!p.output||!tick(p.output.start)||!tick(p.output.end)||p.output.end<=p.output.start||
      p.output.reel!==undefined&&(typeof p.output.reel!=='boolean'||p.output.reel&&!p.reel))||
    !Array.isArray(f.fps)||f.fps.length!==2||!f.fps.every(x=>Number.isInteger(x)&&numeric(x,1,120000))||
    f.shutter!==undefined&&!shutterAngles.includes(f.shutter)||
    !numeric(f.fps[0]/f.fps[1],1,120)||!numeric(f.sensor,8,80)||
    !['camera','range','cabin'].includes(p.listener)||![p.mix?.exterior,p.mix?.crew,p.mix?.radio,p.mix?.ambience??1,p.mix?.structure??1].every(v=>numeric(v,0,2)))
      throw Error('Invalid film data. Your project is unchanged.')
  return p
}
export function saveProject(p:Project,storage:Storage=localStorage){
  const next=JSON.stringify({...p,saved:Date.now()})
  const checked=decodeProject(next)
  const prior=storage.getItem(prefix+p.id)
  if(prior){
    const previous=decodeProject(prior)
    if(previous.saved!==p.saved||previous.source.record!==p.source.record)
      throw Error('A different edit is stored here. Save a copy to keep both.')
  }
  storage.setItem(prefix+p.id,next)
  p.saved=checked.saved
}
export function library(storage:Storage=localStorage){
  const projects:Project[]=[]
  let unreadable=0
  for(let i=0;i<storage.length;i++){
    const k=storage.key(i)
    if(k?.startsWith(prefix)){
      try{projects.push(decodeProject(storage.getItem(k)!))}catch{unreadable++}
    }
  }
  return {projects:projects.sort((a,b)=>b.saved-a.saved),unreadable}
}

// A fork may need a baseline as well as a new film. Never overwrite an
// existing ID, including an edit saved in another tab. If the second write
// hits the quota, roll back only the exact new value written in this call.
export function saveNewFilms(films:Project[],storage:Storage=localStorage){
  const ids=new Set<string>()
  const stamp=Date.now()
  const copies=films.map(p=>{
    const key=prefix+p.id
    if(ids.has(key)||p.saved||storage.getItem(key)!==null)
      throw Error('This film already exists. Keep the original and try a new branch.')
    ids.add(key)
    const value=JSON.stringify({...p,saved:stamp})
    decodeProject(value)
    return {key,value}
  })
  const created:typeof copies=[]
  try{
    for(const item of copies){
      if(storage.getItem(item.key)!==null)throw Error('Another edit was saved here.')
      storage.setItem(item.key,item.value)
      created.push(item)
    }
  }catch(e){
    for(const {key,value} of created.reverse())
      if(storage.getItem(key)===value)storage.removeItem(key)
    throw e
  }
  for(const p of films)p.saved=stamp
}
