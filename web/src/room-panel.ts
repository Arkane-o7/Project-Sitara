import './room.css'
import {selector as $,options} from './platform'
import type {World} from './world'
import type {Snapshot} from './pilot'
import type {Room} from './room'

export function roomPanel(world:World,change:(who:number)=>void,focus:()=>void,
    resize:()=>void,notice:(s:string)=>void,back:()=>void){
  const desk=$('#desk'),room=$('#controlHall'),feed=$('#feed')
  const canvas=$<HTMLCanvasElement>('canvas'),caption=$('#caption'),announce=$('#announce')
  const toggle=$<HTMLButtonElement>('#openRoom'),places=$<HTMLSelectElement>('#roomPlace')
  const reset=$('#roomReset'),zone=$('#roomLook')
  if(options.has('probe'))places.add(new Option('Reference','reference'))
  let model:Room|undefined,loading=false,role=1,paused=false
  let wanted=false
  const visible=()=>!room.hidden
  const recenter=()=>{model?.set(places.value);focus()}
  new ResizeObserver(()=>{if(visible())resize()}).observe(room)
  function place(view:string){
    places.value=view;recenter()
  }
  // Keep the same keycap node so accessibility updates survive entering and
  // leaving the room, including a keyboard change while the gallery is open.
  const chart=$<HTMLOptionElement>('option[value="search"]',places)
  const keycap=$('#openRoom kbd')
  const toggleLabel=(text:string)=>toggle.replaceChildren(text+' ',keycap)
  function leave(){
    wanted=false
    if(!visible())return
    feed.prepend(canvas)
    feed.append(caption,announce)
    room.hidden=true
    desk.removeAttribute('data-room')
    desk.removeAttribute('data-clear')
    toggle.setAttribute('aria-expanded','false')
    toggleLabel('Room')
    resize();focus()
  }
  const close=()=>{leave();back()}
  async function prepare(){
    if(!model){
      if(loading)return false
      loading=true
      toggle.textContent='Loading…'
      try{
        const {loadRoom}=await import('./room')
        model=await loadRoom(world.renderer)
      }catch(e){
        wanted=false
        notice('Room unavailable. Live desk controls remain available. '+String(e))
      }finally{
        loading=false
        toggleLabel('Room')
      }
    }
    return !!model
  }
  async function open(view='gallery'){
    if(wanted){close();return}
    wanted=true
    if(!model&&!await prepare())return
    if(!wanted||desk.hidden||!model)return
    room.hidden=false
    desk.setAttribute('data-room','')
    room.prepend(canvas)
    room.append(caption,announce)
    toggle.setAttribute('aria-expanded','true')
    toggleLabel('Desk')
    place(view)
    resize()
  }
  function select(name:string){
    const who=name==='director'?2:name==='vehicle'?3:name==='cabin'?8:name==='weather'?9:name==='dynamics'?10:name==='comms'?6:name==='recovery'?7:role
    if(who!==role){
      if(paused){places.value=model?.report().view??'gallery';notice('Resume to change station.');return}
      change(who)
      return
    }
    place(name)
  }
  places.onchange=()=>select(places.value)
  toggle.onclick=()=>void open()
  reset.onclick=recenter
  let pressed=-1,x=0,y=0
  zone.onpointerdown=e=>{
    if(pressed>=0)return
    pressed=e.pointerId;x=e.clientX;y=e.clientY
    zone.setPointerCapture(pressed)
    focus()
  }
  zone.onpointermove=e=>{
    if(e.pointerId!==pressed)return
    const scale=65/Math.max(170,zone.clientHeight)
    model?.adjust((x-e.clientX)*scale,(e.clientY-y)*scale)
    x=e.clientX;y=e.clientY
  }
  zone.onlostpointercapture=e=>{if(e.pointerId===pressed)pressed=-1}
  zone.addEventListener('wheel',e=>{
    e.preventDefault()
    model?.adjust(0,0,Math.exp(-e.deltaY*.001))
  },{passive:false})
  function seat(id:number){
    if(visible())place(id===2?'director':id===8?'cabin':id===9?'weather':id===10?'dynamics':id===6?'comms':id===7?'recovery':'vehicle')
  }
  function sync(f:Snapshot,confirm:boolean){
    paused=f.paused
    const complete=f.phase==='recovered'
    if(complete!==desk.hasAttribute('data-recovered')){
      desk.toggleAttribute('data-recovered',complete)
      for(const name of ['director','vehicle','cabin','weather','dynamics'])
        $<HTMLOptionElement>('option[value="'+name+'"]',places).disabled=complete
    }
    $<HTMLOptionElement>('option[value="comms"]',places).disabled=complete||!f.network.active
    $<HTMLOptionElement>('option[value="recovery"]',places).disabled=!f.recovery?.available&&f.role!==7
    chart.disabled=f.role!==7||!f.recovery?.plot||f.range.optical.visible
    $('#roomPan').hidden=!chart.disabled
    $('#roomSearch').hidden=chart.disabled||complete
    $('#roomReview').hidden=chart.disabled||!complete
    if(f.role!==role)seat(f.role)
    else if(chart.disabled&&places.value==='search')seat(f.role)
    role=f.role
    toggle.disabled=confirm
    if(confirm)desk.removeAttribute('data-clear')
  }
  function key(k:string){
    if(k==='b'){void open();return true}
    if(!visible())return false
    if(k==='u'){desk.toggleAttribute('data-clear');resize();focus();return true}
    if(k==='escape'){
      if(desk.hasAttribute('data-clear')){desk.removeAttribute('data-clear');resize()}
      else close()
      return true
    }
    if(k==='home'){recenter();return true}
    if(k==='a'&&!chart.disabled){place(places.value==='search'?'recovery':'search');return true}
    if(['arrowleft','arrowright','arrowup','arrowdown','+','=','-'].includes(k)){
      model?.adjust(k==='arrowleft'?-6:k==='arrowright'?6:0,k==='arrowup'?5:k==='arrowdown'?-5:0,
                    k==='+'||k==='='?1.1:k==='-'?1/1.1:1)
      return true
    }
    if(k==='z'||k==='f')close()
    return false
  }
  function draw(f:Snapshot,tracker:()=>void){
    if(visible()&&model){
      // A two-line instruction can change the canvas between ticks. Commit
      // its new size before drawing, ahead of the resize observer.
      resize()
      model.render(f,tracker)
    }
    else tracker()
  }
  return {prepare,open,leave,draw,visible,sync,key,seat,report:()=>visible()?model?.report():null}
}
