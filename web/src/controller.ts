import {Controller,readProfile,writeProfile,type PadAction,type Profile} from './gamepad'

export type Context='title'|'desk'|'walk'|'ground'|'study'|'replay'|'flight'|'photo'
type Port={
  context:()=>Context
  action:(key:PadAction,context:Context)=>void
  look:(dx:number,dy:number,zoom:number)=>void
  steer:(x:number,y:number)=>void
  canFly:()=>boolean
  fly:(x:number,y:number)=>void
  cancelWalk:()=>void
  notice:(message:string)=>void
}
const pages:Record<Context,string>={
  title:'home',desk:'desk',walk:'hud',ground:'hud',study:'study',replay:'hud',flight:'hud',photo:'photoMode'
}
const cancel:Record<string,string>={
  drawer:'close',phasePicker:'phaseBack',loadFlight:'startCancel',returnPanel:'returnBack',
  guide:'guideBack',radio:'radioFlight',systems:'systemsBack'
}
const pause:Record<string,string>={
  returnPanel:'returnPause',guide:'guidePause',radio:'radioPause',systems:'systemsPause'
}
const choices='summary,button:not(:disabled),select:not(:disabled),input:not(:disabled):not([type=file]),a[href]'
const usable=(e:HTMLElement)=>!e.closest('[hidden],[inert]')&&e.getClientRects().length>0&&
  getComputedStyle(e).visibility==='visible'&&
  (e.id!=='forward'&&e.id!=='back'||e.hasAttribute('aria-pressed'))
const focus=(control:HTMLElement)=>{
  document.documentElement.dataset.padFocus=''
  control.focus({preventScroll:true})
  control.scrollIntoView({block:'nearest',inline:'nearest'})
}
const press=(id:string)=>document.getElementById(id)?.click()
const focusIn=(root:HTMLElement)=>{
  const active=document.activeElement
  return active instanceof HTMLElement&&active.matches(choices)&&root.contains(active)&&usable(active)
    ?active:undefined
}

function adjust(control:HTMLElement,delta:number) {
  if(control instanceof HTMLSelectElement){
    const options=Array.from(control.options).filter(o=>!o.disabled&&!o.hidden)
    const index=options.findIndex(o=>o.selected)
    if(options.length){
      control.selectedIndex=options[(index+delta+options.length)%options.length].index
      control.dispatchEvent(new Event('change',{bubbles:true}))
      if(control.isConnected&&usable(control))focus(control)
    }
    return true
  }
  if(control instanceof HTMLInputElement&&control.type==='range'){
    const before=control.value
    control.stepUp(delta)
    if(before!==control.value){
      control.dispatchEvent(new Event('input',{bubbles:true}))
      control.dispatchEvent(new Event('change',{bubbles:true}))
    }
    return true
  }
  if(control.closest('#returnChoices')){
    const pair=document.querySelectorAll<HTMLButtonElement>('#returnAdjust button')
    const button=pair[delta===1?1:0]
    if(button&&usable(button)){button.click();return true}
  }
  return false
}

// Keep navigation on the visible surface. Do not send artificial key events
// to the page, the OS, or a second pilot when a modal owns input.
function navigate(root:HTMLElement,key:PadAction){
  const direction=key==='left'||key==='up'?-1:1
  const current=focusIn(root)
  if((key==='left'||key==='right')&&current&&adjust(current,direction))return
  const items=Array.from(root.querySelectorAll<HTMLElement>(choices)).filter(usable)
  if(!items.length)return
  const index=current?items.indexOf(current):direction>0?-1:0
  const target=items[(index+direction+items.length)%items.length]
  // Phase tiles only preview a start. The separate Start button handles it.
  if(target.closest('#phaseList'))target.click()
  focus(target)
}

export function controller(port:Port){
  const reader=new Controller()
  let profile=readProfile()
  let available=typeof navigator.getGamepads==='function'
  let last='',usingStick=false,focused=false,connecting=false
  let activeRoot:HTMLElement|undefined
  const unfocus=()=>{
    delete document.documentElement.dataset.padFocus
    focused=false
  }
  let flying=false
  const stop=()=>{
    if(flying)port.fly(0,0)
    flying=false
    if(usingStick)port.steer(0,0)
    usingStick=false
  }
  function suspend(){
    reader.suspend()
    stop()
    unfocus()
  }
  const disconnect=()=>{
    reader.disconnect()
    connecting=false
    // A directional pad can also activate a latched walk button. An
    // unplugged player must not keep moving with both sticks at rest.
    usingStick=flying=false
    port.cancelWalk()
    unfocus()
    if(!document.hidden)port.notice('Controller disconnected. Keyboard and touch are still available.')
  }
  addEventListener('gamepaddisconnected',event=>{
    if(event.gamepad.index===reader.selected)disconnect()
  })
  addEventListener('blur',suspend)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend()})
  addEventListener('pointerdown',unfocus,true)
  addEventListener('keydown',unfocus,true)
  function button(root:HTMLElement,context:Context,key:PadAction){
    const modal=root instanceof HTMLDialogElement
    // Dialog entry or focus restored by a keyboard or touch event may
    // have suppressed the browser's automatic focus-visible indicator.
    document.documentElement.dataset.padFocus=''
    if(['up','down','left','right'].includes(key)){
      navigate(root,key)
      focused=!!focusIn(root)
      return
    }
    if(key==='primary'&&(modal||focused||context==='title')){
      const current=focusIn(root)
      if(current){
        if(current.closest('#phaseList'))press('phaseFly')
        else if(!(current instanceof HTMLSelectElement)&&
                !(current instanceof HTMLInputElement&&current.type==='range'))current.click()
        return
      }
      if(modal||focused){
        navigate(root,'down')
        focused=true
        return
      }
    }
    if(modal){
      if(key==='back'&&cancel[root.id])press(cancel[root.id])
      if(key==='pause'&&pause[root.id])press(pause[root.id])
      return
    }
    if(key==='back'&&focused){
      unfocus()
      if(context==='desk')root.focus()
      else if(context==='title')focus(document.getElementById('begin')!)
      else if(context!=='study')document.querySelector('canvas')?.focus()
      return
    }
    port.action(key,context)
  }
  function tick(seconds:number,now:number){
    if(!profile.enabled||!available)return
    if(document.hidden||!document.hasFocus()){if(reader.owned)suspend();return}
    let pads:(Gamepad|null)[]
    try{pads=navigator.getGamepads()}
    catch{available=false;suspend();return}
    if(!reader.owned&&!pads.some(p=>p?.connected))return
    const context=port.context()
    const modal=document.querySelector<HTMLDialogElement>('#loadFlight[open]')??
      document.activeElement?.closest<HTMLDialogElement>('dialog[open]')??
      document.querySelector<HTMLDialogElement>('dialog[open]')
    const root=modal??document.getElementById(pages[context])!
    if(root!==activeRoot){activeRoot=root;focused=false}
    const owned=reader.owned
    const fly=!modal&&context==='flight'&&port.canFly()
    const sample=reader.read(pads,modal?.id??(fly?'piloting':context),now,profile)
    if(!owned&&reader.owned)connecting=true
    if(sample.state==='lost'){disconnect();last='lost';return}
    if(last!==sample.state){
      if(sample.state==='release'&&connecting)port.notice('Release the buttons and both sticks to use this controller.')
      if(sample.state==='unsupported')port.notice('Controller layout unknown. Use a standard gamepad, keyboard or touch.')
      if(sample.state==='ready'&&connecting){
        connecting=false
        port.notice('Controller ready. Use the directional pad to move focus.')
        if(context==='title'&&!modal)focus(document.getElementById('begin')!)
      }
      last=sample.state
    }
    if(sample.state!=='ready'){stop();return}
    if(focused&&!focusIn(root)&&document.activeElement===document.querySelector('canvas'))unfocus()
    const [x,y]=sample.walk,[u,v]=sample.look
    if(!modal&&context==='walk'&&(x||y)){
      usingStick=true
      port.steer(x,y)
    }else if(fly&&!focused&&(x||y)){
      flying=true
      port.fly(x,y)
    }else stop()
    if(!modal&&context!=='desk'&&(u||v||sample.zoom)){
      const dt=Math.max(0,Math.min(seconds,.05))
      port.look(-u*dt*220,-v*dt*178,Math.exp(sample.zoom*dt*1.4))
    }
    if(sample.action)button(root,context,sample.action)
  }
  return {
    tick,suspend,profile:()=>profile,
    set:(next:Profile)=>{
      // Keep the visible focus ring after editing. Only a change in
      // button meaning needs a fresh release before the next action.
      if(next.bindings!==profile.bindings)reader.suspend()
      profile=next
      if(!next.enabled){suspend();reader.disconnect();connecting=false}
      return writeProfile(next)
    },
    status:()=>!profile.enabled?'Controller off':!available?'Gamepad access unavailable in this browser.':
      reader.owned?'Standard controller connected.':'Waiting for a controller.'
  }
}
