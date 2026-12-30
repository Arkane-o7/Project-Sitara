// Each letter belongs to one binding. The active context chooses its
// operation. Flight messages and tapes never contain keyboard positions.
const definitions={
  forward:['w','Forward · pitch down · preview · raise cut · weather'],
  left:['a','Step left · yaw left · prepare or suit up · previous part · primary track · search plot'],
  back:['s','Backward · pitch up · preview back · scrub request'],
  right:['d','Step right · yaw right · delegate · next part'],
  reverse:['t','Turn around · orbital radio'],
  use:['f','Fly · First Pad · lift or board · freeze graph · flip cut'],
  walk:['v','Walk · staging or burn mode · exterior view · orbit data'],
  cover:['o','Access covers · practise a loose ring'],
  belt:['b','Restraint · control room'],
  seat:['q','Seat · roll left · tilt orbit · bank left · trim down · layer · track, uplink or recovery order'],
  cabin:['x','Cockpit or exterior · section axis'],
  window:['z','Window · channel · acknowledge'],
  hold:['h','Hold or release'],
  control:['k','Mission control or crew'],
  vehicle:['e','Vehicle desk · roll right · bank right · experiment'],
  review:['r','Steering mode · level bank · review · read back report · trim axis'],
  return:['n','Return · escape · no go · flag path'],
  guide:['g','Bridge · attitude · map · filter · dynamics'],
  camera:['c','Career · cycle cameras · crew systems desk'],
  director:['p','Choose phase · cinematic · poll'],
  mount:['y','Next mount · confirm scrub · recovery'],
  table:['j','Recordings · launch table · orbit coast'],
  display:['u','Hide or show display'],
  inspect:['i','Inspect assembly · storm · pitch exercise'],
  log:['l','Flight log · isolate component'],
  mute:['m','Mute']
} as const
export type KeyAction=keyof typeof definitions
export type KeyProfile={letters:boolean,tap:boolean,keys:Record<KeyAction,string>}
export const groups:{title:string,actions:KeyAction[]}[]=[
  {title:'Steering',actions:['forward','back','left','right','seat','vehicle','review','walk']},
  {title:'Views',actions:['cabin','window','camera','director','mount','table','display','inspect']},
  {title:'Crew and ground',actions:['use','reverse','cover','belt','hold']},
  {title:'Mission',actions:['control','guide','return','log','mute']}
]
// These are display names only. A swap still moves every use together.
export const keyName:Record<KeyAction,string>={
  forward:'Pitch down',back:'Pitch up',left:'Turn left',right:'Turn right',
  seat:'Roll left',vehicle:'Roll right',review:'Change steering mode',walk:'Staging or burn control',
  cabin:'Cockpit or exterior',window:'Look out a window',camera:'Cycle cameras',
  director:'Cinematic camera',mount:'Next mount',table:'Launch table',display:'Show or hide display',
  inspect:'Inspect vehicle',use:'Use or board',reverse:'Turn around',cover:'Access covers',
  belt:'Seat belt',hold:'Hold or release',control:'Mission control',guide:'Attitude display',
  return:'Return or escape',log:'Flight log',mute:'Mute sound'
}
export const actions=Object.keys(definitions) as KeyAction[]
export const describeKey=(action:KeyAction)=>definitions[action][1]
export const keyboardDefaults=():KeyProfile=>({
  letters:true,tap:false,
  keys:Object.fromEntries(actions.map(a=>[a,definitions[a][0]])) as KeyProfile['keys']
})
const letters=new Map<string,KeyAction>(actions.map(a=>[definitions[a][0],a]))
const valid=(v:unknown):v is KeyProfile=>{
  const p=v as KeyProfile
  if(!p||typeof p.letters!=='boolean'||typeof p.tap!=='boolean'||!p.keys)return false
  const keys=actions.map(a=>p.keys[a])
  return keys.every(k=>letters.has(k))&&new Set(keys).size===actions.length
}
const slot='sitara.keyboard.1'
export function readKeys(store?:Pick<Storage,'getItem'>):KeyProfile{
  try{
    const data:unknown=JSON.parse((store??localStorage).getItem(slot)??'null')
    if(valid(data))return data
  }catch{/* Storage may be unavailable. */}
  return keyboardDefaults()
}
export function writeKeys(p:KeyProfile,store?:Pick<Storage,'setItem'>){
  if(!valid(p))return false
  try{
    const destination=store??localStorage
    destination.setItem(slot,JSON.stringify(p))
    return true
  }catch{return false}
}
export function assign(p:KeyProfile,action:KeyAction,key:string):KeyProfile{
  const was=actions.find(a=>p.keys[a]===key)
  if(!was||was===action)return p
  return {...p,keys:{...p.keys,[action]:key,[was]:p.keys[action]}}
}
let profile=readKeys()
export const keyProfile=()=>profile
export function setKeys(next:KeyProfile){
  if(!valid(next))return false
  profile=next
  return writeKeys(next)
}

const external=(e:KeyboardEvent)=>e.defaultPrevented||e.ctrlKey||e.altKey||e.metaKey||e.isComposing
function editing(e:KeyboardEvent){
  const target=e.target as HTMLElement|null
  return target?.isContentEditable||target&&['SELECT','INPUT','TEXTAREA'].includes(target.tagName)
}
export function guardHold(e:KeyboardEvent){
  if(external(e))return
  if(e.key==='F5'&&editing(e)){e.preventDefault();return}
  if(!e.repeat)return
  // A native button can receive a second Enter when a dialog replaces
  // its contents. A second F5 would also invoke the browser reload.
  if(['Escape','F4','F5','F6','F7','F8'].includes(e.key)||
     (e.key==='Enter'||e.key===' ')&&['BUTTON','SUMMARY','A'].includes((e.target as Element)?.tagName))
    e.preventDefault()
}
// A slider keeps native arrow, Page, Home and End behaviour. After a
// pointer drag, the player can still use the advertised way out of Inspect.
export function studyRangeExit(e:KeyboardEvent,p=profile){
  const target=e.target as HTMLInputElement|null
  if(external(e)||target?.tagName!=='INPUT'||target.type!=='range')return null
  if(e.key==='Escape')return 'escape'
  return p.letters&&e.key.toLowerCase()===p.keys.inspect?'i':null
}
export function decodeKey(e:KeyboardEvent,p=profile):string|null{
  if(external(e))return null
  if(editing(e))return null
  const key=e.key.toLowerCase()
  if(!letters.has(key))return key
  if(!p.letters)return null
  const action=actions.find(a=>p.keys[a]===key)
  return action?definitions[action][0]:null
}
function assigned(letter:string,p:KeyProfile){
  const a=letters.get(letter.toLowerCase())
  return a?p.keys[a].toUpperCase():letter
}
// Apply only to curated interface instructions, never flight data or
// reference content. T+60, two-letter terms and function keys stay intact.
export function hint(text:string,p=profile){
  if(!p.letters)return text.replace(/ · [A-Z]$/,'')
  return text.replace(/\b[A-Z]\b(?![+−])/g,key=>assigned(key,p))
}
export function shortcutList(list:string,p=profile){
  return list.split(/\s+/).map(key=>key.length!==1||!letters.has(key.toLowerCase())
    ?key:p.letters?assigned(key,p):'').filter(Boolean).join(' ')
}

// Keep a disabled duty out of the announced shortcuts. Use the original
// letter order so a rebind of one station cannot cascade into another.
export function stationShortcuts(job:HTMLSelectElement){
  const list=(job.dataset.keys??'').split(' ').filter((_,i)=>!job.options[i]?.disabled)
  const next=shortcutList(list.join(' '))
  if(next&&(job.getAttribute('aria-keyshortcuts')!==next))job.setAttribute('aria-keyshortcuts',next)
  if(!next)job.removeAttribute('aria-keyshortcuts')
}

export function instruction(phase:string,source:string,p=profile){
  if(!['pad','countdown','escape'].includes(phase))return source
  if(p.tap&&source.includes('Hold W or the ↑ button')){
    const start=p.letters?hint('Tap W or ↑',p):'Tap ↑'
    const where=source.startsWith('Face')?'Face the capsule. ':''
    return where+start+' to walk. Tap again to stop.'
  }
  if(p.letters)return hint(source,p)
  return source.replace('Hold W or the ↑ button','Hold the ↑ button')
    .replace('T turns you around.','Select Turn to face the capsule.')
    .replace('Return to the arm with V','Choose Walk the pad')
    .replace('Select the unrestrained seat with Q.','Use Next seat to find the unrestrained crew member.')
    .replace('Open Pad escape with N and confirm the command. H resumes the launch instead.',
      'Open Pad escape and confirm the command. Release hold to resume launch.')
    .replace('Open N for thrust','Open Escape instruments for thrust')
}
