import type {Catalogue,Draft} from './airframe'
import {type Fit,type Pickup,type MountPoint,looseDraft,plan,removeIssue,slot} from './placement'
import type {Scene} from './scene'
import type {State} from './vehicle'
import {tag,tell,$,panel} from './elements'

type Port=ReturnType<Scene['partZone']>[number]
type Point={x:number,y:number}
type Site=MountPoint&Point
type Options={
  active:()=>boolean,view:Scene,c:Catalogue,draft:()=>Draft,current:()=>State,
  pick:(key:string)=>void,from:(key:string)=>Pickup|undefined,
  discard:(source:string,stage?:number)=>void,apply:(fit:Fit)=>void,redraw:()=>void
}

function projected(pick:Pickup,ports:Port[],rect:DOMRect){
  const nodes:Site[]=[]
  const side=['fin','booster'].includes(pick.item.type)&&pick.stage===undefined
  for(const p of ports){
    if(p.id==='booster'||p.id.startsWith('fin-'))continue
    const key=p.id
    if(side){
      nodes.push({...p.edge,key,above:false},{x:p.mid.x*2-p.edge.x,y:p.edge.y,key,above:false})
    }else if(pick.item.type==='payload'&&pick.stage===undefined){
      if(!nodes[0]||nodes[0].y>p.top.y)nodes[0]={...p.top,key,above:true}
    }else if(pick.item.type==='engine'&&pick.stage===undefined){
      if(key==='payload'&&ports.length!==1||key.startsWith('joint-'))continue
      if(key.startsWith('tank-')&&slot(key).cell)continue
      nodes.push({...p.base,key,above:false})
    }else{
      nodes.push({...p.base,key,above:false})
      if(key.startsWith('tank-'))nodes.push({...p.top,key,above:true})
    }
  }
  if(!nodes.length)nodes.push({x:rect.x+rect.width/2,y:rect.y+rect.height/2,key:'mount-0',above:false})
  return nodes
}

function hit(ports:Port[],nodes:Site[],rect:DOMRect,p:Point,pick:Pickup):MountPoint|undefined{
  if(p.x<rect.left||p.x>rect.right||p.y<rect.top||p.y>rect.bottom)return
  if(!ports.length)return nodes[0]
  const radial=['fin','booster'].includes(pick.item.type)&&pick.stage===undefined
  const dist=(q:Point)=>Math.hypot(p.x-q.x,p.y-q.y)
  const node=nodes.reduce((a,b)=>dist(a)<dist(b)?a:b)
  if(dist(node)<Math.min(30,Math.max(14,rect.height*.048)))return node
  // A pointer anywhere on a part can select its nearer end, including
  // the centre of a long stage at a close zoom. Empty space stays empty.
  const surface=ports.filter(v=>{
    if(!radial&&(v.id==='booster'||v.id.startsWith('fin-')))return false
    const radius=Math.abs(v.edge.x-v.mid.x)
    return Math.abs(p.x-v.mid.x)<Math.max(21,radius+13)&&
      p.y>=v.top.y-8&&p.y<=v.base.y+8
  }).sort((a,b)=>Math.abs(a.mid.y-p.y)-Math.abs(b.mid.y-p.y))[0]
  if(surface)return {key:surface.id,above:p.y<surface.mid.y}
}

export function grab(options:Options){
  const {view,c,current}=options
  const root=$('#bay'),canvas=$('#view'),viewport=$('#bayViewport'),tray=$('#tray')
  const marks=$('#mountMarks')
  const tip=tag('div')
  tip.id='heldPart'
  tip.hidden=true
  tip.setAttribute('role','status')
  root.append(tip)
  const bin=tag('div','Return to parts')
  bin.id='partReturn'
  bin.hidden=true
  tray.append(bin)
  type Grip={
    id:number,start:Point,pick:Pickup,element:HTMLElement,ports:Port[],rect:DOMRect,
    moved:boolean,loose?:Draft,sites:Site[],fit?:Fit,aim?:string,trash?:boolean,over?:HTMLElement,error?:string
  }
  let grip:Grip|undefined,ignoreClick=false,queued=0
  function show(g:Grip){
    root.classList.add('dragging')
    g.element.classList.add('holding')
    marks.replaceChildren()
    marks.hidden=false
    tip.hidden=false
    bin.hidden=!g.pick.source||!!g.pick.copy
    const used:Point[]=[]
    for(const p of g.sites){
      if(used.some(q=>Math.hypot(p.x-q.x,p.y-q.y)<12))continue
      used.push(p)
      const i=tag('i','+')
      i.style.left=(p.x-g.rect.left)+'px'
      i.style.top=(p.y-g.rect.top)+'px'
      marks.append(i)
    }
    g.loose=looseDraft(options.draft(),g.pick,c)
  }
  function aim(g:Grip,p:Point){
    const {pick}=g
    const over=document.elementFromPoint(p.x,p.y)
    const button=over?.closest<HTMLElement>('[data-slot]')??undefined
    g.over?.classList.remove('socket')
    g.over=button
    button?.classList.add('socket')
    g.trash=!bin.hidden&&!!over&&tray.contains(over)
    bin.classList.toggle('hot',g.trash)
    const box=button?.getBoundingClientRect()
    const where=button&&box?{key:button.dataset.slot!,above:p.y<box.top+box.height/2}:
      hit(g.ports,g.sites,g.rect,p,pick)
    const token=where?where.key+Number(where.above):g.trash?'bin':''
    if(g.aim!==token){
      g.aim=token
      const fit=where?plan(options.draft(),pick,where,c):undefined
      g.fit=fit&&'next' in fit?fit:undefined
      g.error=fit&&'error' in fit?fit.error:undefined
    }
    const dest=g.fit
    if(g.trash&&pick.source){
      g.error=pick.stage===undefined?removeIssue(options.draft(),pick.source):
        options.draft().stages.length<2?'Keep one stage. Remove its parts individually.':''
    }
    const caption=g.error||(g.trash?'Release to remove':dest?.caption||
      (pick.stage!==undefined?'Stage '+(pick.stage+1):pick.item.name)+' · Aim at a socket')
    tip.textContent=caption
    tip.dataset.state=g.error?'error':g.trash?'return':dest?'fit':'free'
    marks.classList.toggle('seated',!!dest)
    const w=tip.offsetWidth,h=tip.offsetHeight
    // Put confirmation outside the new part silhouette. On narrow
    // screens the strip replaces the name while the finger is down.
    const narrow=g.rect.width<510
    const xx=dest?(narrow?g.rect.left+(g.rect.width-w)/2:g.rect.left+10):p.x-w/2
    const yy=dest?(narrow?Math.max(2,g.rect.top-h-3):g.rect.top+10):(p.y>h+67?p.y-h-34:p.y+30)
    tip.style.left=Math.max(6,Math.min(window.innerWidth-w-6,xx))+'px'
    tip.style.top=yy+'px'
    view.place({
      layout:dest?.next??g.loose!,key:dest?.key,stage:dest?.stage,x:p.x,y:p.y,
      source:pick.copy?undefined:pick.source,sourceStage:pick.copy?undefined:pick.stage
    },current())
    if(!queued)queued=requestAnimationFrame(()=>{queued=0;if(grip?.moved)options.redraw()})
  }
  function finish(){
    const last=grip
    grip=undefined
    if(!last)return
    if(last.element.hasPointerCapture(last.id))last.element.releasePointerCapture(last.id)
    if(!last.moved)return
    cancelAnimationFrame(queued)
    queued=0
    tip.hidden=bin.hidden=marks.hidden=true
    last.over?.classList.remove('socket')
    last.element.classList.remove('holding')
    root.classList.remove('dragging')
    view.place(undefined,current())
    options.redraw()
    ignoreClick=true
    setTimeout(()=>{ignoreClick=false},0)
  }
  function down(e:PointerEvent,pick:Pickup,element:HTMLElement){
    if(!e.isPrimary||grip||e.button!==0||!options.active()||panel.open)return
    const rect=viewport.getBoundingClientRect(),ports=view.partZone()
    if(pick.source){
      pick.copy=e.altKey
      if(e.shiftKey&&!['booster','payload'].includes(pick.source))pick.stage=slot(pick.source).index
    }
    grip={pick,ports,id:e.pointerId,start:{x:e.clientX,y:e.clientY},rect,
      element,moved:false,sites:projected(pick,ports,rect)}
    element.setPointerCapture(e.pointerId)
    // Keep background dragging and the secondary button available for orbit.
    if(element===canvas)e.stopImmediatePropagation()
  }
  canvas.addEventListener('pointerdown',e=>{
    if(!options.active()||e.button!==0)return
    const key=view.pickSlot(e.clientX,e.clientY)
    const pick=key&&options.from(key)
    if(pick)down(e,pick,canvas)
  },true)
  canvas.addEventListener('contextmenu',e=>{if(options.active())e.preventDefault()})
  window.addEventListener('pointermove',e=>{
    const g=grip
    if(!g||g.id!==e.pointerId)return
    const p={x:e.clientX,y:e.clientY}
    if(!g.moved){
      if(Math.hypot(p.x-g.start.x,p.y-g.start.y)<(e.pointerType==='touch'?8:5))return
      g.moved=true
      show(g)
    }
    e.preventDefault()
    aim(g,p)
  },{capture:true,passive:false})
  window.addEventListener('pointerup',e=>{
    const g=grip
    if(!g||e.pointerId!==g.id)return
    if(!g.moved){
      finish()
      if(g.element===canvas&&g.pick.source)options.pick(g.pick.source)
      return
    }
    e.preventDefault()
    aim(g,{x:e.clientX,y:e.clientY})
    finish()
    if(g.error){tell(g.error);return}
    if(g.trash&&g.pick.source)options.discard(g.pick.source,g.pick.stage)
    else if(g.fit)options.apply(g.fit)
    else tell('No attachment here. Move closer to a socket.')
  },true)
  for(const event of ['pointercancel','lostpointercapture'] as const){
    window.addEventListener(event,e=>{if(grip?.id===e.pointerId)finish()},true)
  }
  window.addEventListener('click',e=>{
    if(ignoreClick&&e.detail){e.preventDefault();e.stopImmediatePropagation()}
  },true)
  window.addEventListener('keydown',e=>{
    if(!grip||['Alt','Shift'].includes(e.key))return
    if(e.key==='Escape'){
      e.preventDefault()
      e.stopImmediatePropagation()
    }
    finish()
  },true)
  window.addEventListener('blur',finish)
  window.addEventListener('resize',finish)
  const attach=(b:HTMLElement,what:()=>Pickup|undefined)=>{
    b.draggable=false
    b.onpointerdown=e=>{
      const pick=what()
      if(pick)down(e,pick,b)
    }
  }
  return {attach,finish,ports:()=>grip?.moved?grip.ports:view.partZone(),
    inspect:()=>grip?.moved?{source:grip.pick.source,copy:grip.pick.copy,stage:grip.pick.stage,
      snap:grip.fit?.key,trash:grip.trash,targets:grip.sites}:undefined}
}
