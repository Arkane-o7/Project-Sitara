import {hint,shortcutList} from './keyboard'
import {selector as $} from './platform'
import type {Pilot,Command,Snapshot} from './pilot'
import type {CameraName} from './cameras'
import './mobility.css'

type Action=(command:Command,value?:number)=>Promise<void>
type Transfer=NonNullable<Snapshot['mobility']>
const activity={grip:'Holding',drift:'Drifting',push:'Pushing',catch:'Braking'}
const label=(node:HTMLElement,value:string)=>{if(node.textContent!==value)node.textContent=value}

function instruction(m:Transfer){
  if(m.nextCrew)return 'Securing seat 0'+m.seat+' before handover to 0'+m.nextCrew+'.'
  if(m.goal==='seat')return 'Returning to seat 0'+m.seat+' to fasten the restraint.'
  if(m.goal!=='manual')return 'Assisted crossing to rail 0'+(m.goal==='right'?3:1)+'.'
  if(m.activity==='catch')return 'Slowing at the grip.'
  if(m.activity!=='grip')return 'Catch a grip to stop early or coast to the end.'
  if(!m.overhead)return m.lift?'Push off again or return to the seat.':'Push away from your seat to reach the rails.'
  if(m.aligned)return 'Cross above the seats or push back down.'
  return 'Use the rail to line up with seat 0'+m.seat+'.'
}

// Action availability and motion are both supplied by the mission. The
// camera and its reduced-motion alternative can be changed independently.
export function mobility(pilot:Pilot,act:Action,canvas:HTMLCanvasElement,
  camera:{mode:CameraName;cabinPeek:boolean},view:(mode:'seat'|'cabin')=>void,
  reduced:()=>boolean,tell:(s:string)=>void){
  const panel=$('#floatCard')
  const entry=$<HTMLButtonElement>('#unbuckle')
  const button=(id:string)=>$<HTMLButtonElement>('#float'+id,panel)
  const buttons={
    w:button('Push'),s:button('Down'),a:button('Left'),d:button('Right'),
    f:button('Catch'),h:button('Assist'),z:button('Look'),x:button('View'),
    q:button('Next'),b:button('Home')
  }
  type Key=keyof typeof buttons
  const title=$('#floatStatus'),speed=$('#floatSpeed'),help=$('#floatHint')
  const shortcuts=new Map<string,HTMLButtonElement>()
  const describe=(button:HTMLButtonElement,text:string,key:string,available:boolean)=>{
    if(button.hidden===available)button.hidden=!available
    if(!available)return
    label(button,hint(text+' · '+key.toUpperCase()))
    const letter=shortcutList(key.toUpperCase())
    const assigned=button.getAttribute('aria-keyshortcuts')
    if(letter&&assigned!==letter)button.setAttribute('aria-keyshortcuts',letter)
    else if(!letter&&assigned)button.removeAttribute('aria-keyshortcuts')
    shortcuts.set(key,button)
  }
  let priorView:'seat'|'cabin'='seat'
  let feedback='',expires=0
  const prompt=(text:string)=>{
    feedback=text
    expires=performance.now()+3400
    label(help,text)
  }
  async function release(){
    if(!pilot.state.canUnbuckle){
      tell(pilot.state.steering.mode!=='drift'?'Select Drift and let the module settle before unbuckling.':
        'Unbuckling needs a quiet orbit. Check power, rotation, warnings and the return plan.')
      return
    }
    await act('mobility',0)
    if(pilot.state.mobility)view(reduced()?'cabin':'seat')
    canvas.focus()
  }
  entry.onclick=()=>void release()
  function choose(key:string){
    const f=pilot.state,m=f.mobility
    if(!m)return
    feedback=''
    if(key==='x')view(camera.mode==='seat'?'cabin':'seat')
    else if(key==='z'){
      const peek=camera.mode==='seat'&&camera.cabinPeek
      if(!peek)priorView=camera.mode==='cabin'?'cabin':'seat'
      view(peek?priorView:'seat')
      camera.cabinPeek=!peek
    }else if(key==='q')void act('crew',f.crew%3+1)
    else {
      // Looking from the reclining seat toward the panel, +X lies
      // to the left. Station numbers remain fixed from every angle.
      const orders:Record<string,number>={w:1,s:2,a:4,d:3,f:5,b:m.available.includes(7)?7:6,h:m.hip[0]<=0?9:8}
      const k=orders[key]
      if(!m.available.includes(k))return
      if(key!=='f')camera.cabinPeek=false
      void act('mobility',k)
    }
    canvas.focus()
  }
  for(const [key,node] of Object.entries(buttons))node.onclick=()=>choose(key)
  const show=(key:Key,text:string,available=true)=>describe(buttons[key],text,key,available)
  function sync(f:Snapshot,live:boolean){
    const m=f.mobility
    if(!m&&!f.canUnbuckle&&panel.hidden&&entry.hidden){
      camera.cabinPeek=false
      return
    }
    shortcuts.clear()
    if(!m?.overhead)camera.cabinPeek=false
    const eligible=live&&f.role===1
    describe(entry,'Unbuckle','b',eligible&&!!f.canUnbuckle)
    const shown=eligible&&!!m
    if(panel.hidden===shown)panel.hidden=!shown
    if(!shown||!m){feedback='';return}
    label(title,'0'+m.seat+' · '+(f.paused?'Paused':activity[m.activity]))
    label(speed,(100*m.speed).toFixed(1)+' cm/s')
    label(help,feedback&&performance.now()<expires?feedback:f.paused?'Resume to move through the cabin.':instruction(m))
    const has=(n:number)=>m.available.includes(n)
    show('w',m.overhead?'Line up':'Push off',has(1))
    show('s','Down',has(2))
    show('a','To 03',has(4))
    show('d','To 01',has(3))
    show('f','Catch',has(5))
    show('h','Assist',has(8)||has(9))
    show('z',camera.cabinPeek?'Panel':'Window',m.overhead)
    show('x',camera.mode==='seat'?'Wide':'Eyes')
    show('q','Next',!m.nextCrew&&!f.paused)
    show('b',has(7)?'Fasten':'Return',has(7)||has(6))
  }
  function key(k:string){
    const f=pilot.state
    if(f.phase!=='orbit'||f.role!==1||camera.mode==='map')return false
    if(!f.mobility){
      if(k!=='b')return false
      void release()
      return true
    }
    if(panel.hidden)return false
    const control=shortcuts.get(k)
    if(control){control.click();return true}
    if(Object.hasOwn(buttons,k)){
      prompt(f.paused?'Resume before moving.':instruction(f.mobility))
      return true
    }
    if(['r','v','g','n','o','2','3'].includes(k)){
      prompt('Return to your seat to use flight controls.')
      return true
    }
    return false
  }
  return {sync,key}
}
