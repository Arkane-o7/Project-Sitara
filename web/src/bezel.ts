import {Vector3,type Camera,type Object3D} from 'three/webgpu'
import type {Command,Snapshot} from './pilot'
import {selector as $} from './platform'
import {ingressTicks,type Cameras} from './cameras'
import './bezel.css'

type Key={order:string;label:string;title:string;control:string;identity:string}
type State={f:Snapshot;command?:Command;enabled:boolean}

// A second way to operate existing controls. Keep clearance, role, polling,
// staging and veto decisions in the flight controllers and the core.
function choices({f,command}:State){
  const row:(Key|undefined)[]=[]
  const key=(i:number,order:string,label:string,title:string,control='primary',action=order)=>{
    row[i]={order,label,title,control,identity:[f.crew,order,action].join('/')}
  }
  if(f.phase==='pad'&&!f.checked){
    if(f.access.restraints&(1<<(f.crew-1)))key(0,'unfasten','UNBELT','Release restraint','restraint')
    else key(0,'fasten','BELT','Secure restraint','restraint')
    if(!f.access.door){
      if(f.access.sealed)key(1,'reopen','OPEN','Open both covers','toggleHatch')
      else key(1,'seal','SEAL','Close both covers','toggleHatch')
    }
    if(command==='ready')key(2,'ready','READY','Confirm cabin ready')
  }else if(command==='count')key(0,'count','COUNT','Start countdown')
  else if(command==='release')key(0,'release','RESUME','Release countdown hold')
  else if(command==='hold')key(3,'hold','HOLD','Hold countdown')
  else if(command==='checkCabin')key(2,'checkCabin','CHECK','Send cabin check to crew systems')

  const p=f.pilot
  const canSteer=!f.hold&&!$('#piloting').hidden&&!$('#authority').hasAttribute('disabled')
  if(canSteer){
    if(p){
      const mode=['ASSIST','DIRECT','AUTO'][f.authority]
      key(0,'authority',mode,'Switch flight control to '+['assisted','direct','automatic'][f.authority],'authority',mode)
      if(!$('#stageMode').hidden)
        key(1,'stageMode',p.manualStages?'AUTO SEP':'MAN SEP','Switch to '+(p.manualStages?'automatic':'manual')+' staging','stageMode',String(p.manualStages))
      if(!$('#stageNow').hidden)
        key(3,'stageNow',p.ready==='upper'?'IGNITE':'STAGE',$('#stageNow').textContent!,'stageNow',p.ready)
    }else if(f.steering.active){
      const hand=f.steering.mode==='hold'
      key(0,'authority',hand?'FREE':'STEER',hand?'Release attitude hold':'Take orbital control','authority',String(hand))
    }
  }
  const page=$('#flightPage')
  if(f.entry.active&&f.entry.canBank&&!$('#entryBank').hidden&&!page.hidden){
    const goal=String(f.entry.bankDemandDeg)
    key(0,'bankLeft','LEFT','Bank 15° left','bankLeft',goal)
    key(1,'bankLevel','LEVEL','Request level bank','bankLevel',goal)
    key(3,'bankRight','RIGHT','Bank 15° right','bankRight',goal)
  }
  if((p&&canSteer||f.insertion||f.entry.active)&&!page.hidden&&!row[2]){
    if(page.dataset.order==='data')key(2,'data','DATA','Show seat readings','flightPage')
    else if(page.dataset.order==='entry')key(2,'entry','ENTRY','Show entry bank and landing estimate','flightPage')
    else if(page.dataset.order==='burn')key(2,'burn','BURN','Show engine timing','flightPage')
    else key(2,'guide','GUIDE','Show steering guidance','flightPage')
  }
  const burn=f.upper??f.insertion
  if(burn&&!$('#serviceBurn').hidden&&!$('#burnMode').hasAttribute('disabled')){
    const start=f.phase==='transfer'
    const order=f.upper?'upperCut':start?'serviceStart':'serviceCut'
    const label=f.upper?'upper cutoff':'service burn'
    const mode=burn.manual?'AUTO':'MAN'
    key(1,'burnMode',mode+(f.upper?' CUT':' BURN'),
      (burn.manual?'Delegate ':'Take control of ')+label,'burnMode',order+mode)
    const fire=$<HTMLButtonElement>('#burnFire')
    if(burn.manual&&!fire.hidden&&!fire.disabled)
      key(3,order,start?'IGNITE':'CUT',fire.textContent!,'burnFire')
  }
  return row
}

export function cockpitKeys(cameras:Cameras,screen:(seat:number)=>Object3D|undefined,
                            state:()=>State,canvas:HTMLCanvasElement){
  const root=$('#bezel')
  const point=new Vector3()
  // Local coordinates on the display plane. The authored caps in
  // blender/cabin.py are 56 mm apart. Select alternate caps, starting
  // at the amber end. Use the front face, 12.7 mm above the display.
  function project(plane:Object3D,camera:Camera,i:number){
    point.set((i-1.5)*.112,-.164-.014,.0385-.0258)
      .applyMatrix4(plane.matrixWorld).project(camera)
    const x=Math.round((point.x+1)*innerWidth/2),y=Math.round((1-point.y)*innerHeight/2)
    return {x,y,visible:Math.abs(point.z)<1&&x>=34&&x<=innerWidth-34&&y>=26&&y<=innerHeight-40}
  }
  function ready(s:State){
    const f=s.f
    return s.enabled&&f.boarded&&f.role===1&&!f.paused&&!f.mobility&&f.habitat.powered&&
      cameras.mode==='seat'&&!cameras.lookBack&&
      (cameras.ingress===undefined||Number(f.tick)-cameras.ingress>=ingressTicks)
  }
  let down:{id:number;code:string;x:number;y:number}|undefined
  function cancel(){down=undefined}
  window.addEventListener('blur',cancel)
  window.addEventListener('pointerdown',cancel,true)
  const buttons=Array.from({length:4},(_,i)=>{
    const b=document.createElement('button')
    b.hidden=true
    root.append(b)
    b.onpointerdown=e=>{
      if(e.button!==0||!e.isPrimary)return
      b.setPointerCapture(e.pointerId)
      down={id:e.pointerId,code:b.dataset.code!,x:e.clientX,y:e.clientY}
    }
    b.onpointermove=e=>{
      if(down&&e.pointerId===down.id&&Math.hypot(e.clientX-down.x,e.clientY-down.y)>9)cancel()
    }
    b.onpointercancel=cancel
    b.onclick=e=>{
      const start=down
      cancel()
      const s=state()
      if(!ready(s)||root.hidden||b.hidden||document.querySelector('dialog[open]'))return
      const k=choices(s)[i]
      if(!k||k.identity!==b.dataset.code)return
      // Native Enter, Space and assistive activation do not need a pointer.
      if(e.detail&&(!start||start.code!==k.identity||Math.hypot(e.clientX-start.x,e.clientY-start.y)>9))return
      const target=$<HTMLButtonElement>('#'+k.control)
      if(target.disabled||k.control==='primary'&&s.command!==k.order)return
      target.click()
      canvas.focus({preventScroll:true})
    }
    return b
  })
  function hide(){
    if(!root.hidden){root.hidden=true;cancel()}
  }
  return function sync(){
    if(cameras.mode!=='seat')return hide()
    const s=state()
    if(!ready(s))return hide()
    const plane=screen(s.f.crew)
    if(!plane)return hide()
    const keys=choices(s)
    if(!keys.length)return hide()
    const marks=buttons.map((_,i)=>project(plane,cameras.camera,i))
    const space=Math.min(...marks.slice(1).map((p,i)=>p.x-marks[i].x))
    if(space<52)return hide()
    root.classList.toggle('tight',space<67)
    root.classList.toggle('bankKeys',keys[0]?.order==='bankLeft'&&marks.every(p=>p.visible))
    let live=false
    buttons.forEach((b,i)=>{
      const k=keys[i],p=marks[i]
      if(!k||!p.visible){
        if(!b.hidden){b.hidden=true;cancel()}
        return
      }
      live=true
      if(b.dataset.code!==k.identity){
        cancel()
        b.dataset.code=k.identity
        b.dataset.order=k.order
        b.textContent=k.label
        b.title=k.title
        b.setAttribute('aria-label','Seat 0'+s.f.crew+' · '+k.title)
      }
      const bank=k.order.startsWith('bank')
      const target=bank||k.control==='flightPage'?$<HTMLButtonElement>('#'+k.control):undefined
      const disabled=!!target?.disabled
      if(b.disabled!==disabled)b.disabled=disabled
      const shortcuts=target?.getAttribute('aria-keyshortcuts')??''
      if((b.getAttribute('aria-keyshortcuts')??'')!==shortcuts){
        if(shortcuts)b.setAttribute('aria-keyshortcuts',shortcuts)
        else b.removeAttribute('aria-keyshortcuts')
      }
      const legend=bank&&shortcuts&&space>=84?k.label+' · '+shortcuts.split(' ')[0]:k.label
      if(b.textContent!==legend)b.textContent=legend
      const offset='translate('+p.x+'px, '+p.y+'px)'
      if(b.style.transform!==offset)b.style.transform=offset
      const width=Math.min(74,Math.round(space*.314))
      if(b.style.getPropertyValue('--cap')!==width+'px')b.style.setProperty('--cap',width+'px')
      if(b.hidden)b.hidden=false
    })
    if(!live)return hide()
    if(root.hidden)root.hidden=false
  }
}
