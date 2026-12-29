import {button} from './sequence'

// Keep the interactive renderer, listener and play clock intact. This is a
// view over the existing canvas and never a recording of the preview.
export function screening(root:HTMLElement,canvas:HTMLCanvasElement,hooks:{
  allowed:()=>boolean
  playing:()=>boolean
  play:()=>void
  pause:()=>void
}){
  const show=button('Clean'),exit=button('Return')
  const warm=root.querySelector<HTMLElement>('#filmWarm')!
  const bar=warm.querySelector('progress')!
  function progress(done:number,total:number){
    bar.max=total
    bar.value=done
    warm.hidden=false
  }
  const active=()=>!exit.hidden
  let focus:HTMLElement=show
  function enter(reel=false){
    if(active()||!hooks.allowed())return
    focus=reel?button('Play'):document.activeElement instanceof HTMLElement&&
      document.activeElement.closest('#filmEditor')?document.activeElement:show
    canvas.inert=true
    root.dataset.clean=reel?'cue':'on'
    exit.hidden=false
    exit.focus({preventScroll:true})
  }
  function leave(){
    if(!active())return
    delete root.dataset.clean
    canvas.inert=false
    warm.hidden=true
    exit.hidden=true
    if(focus.matches(':disabled')||!focus.getClientRects().length)focus=show
    focus.focus({preventScroll:true})
  }
  function stop(){
    if(hooks.playing())hooks.pause()
    else leave()
  }
  show.onclick=()=>enter()
  exit.onclick=stop
  function keyboard(e:KeyboardEvent){
    if(e.ctrlKey||e.altKey||e.metaKey)return false
    const key=e.key.toLowerCase()
    if(active()){
      if(key==='escape'||key==='h'){
        if(!e.repeat)stop()
      }else if(key===' '){
        if(!e.repeat)hooks.play()
      }else if(key==='enter'||key==='tab')return false
    }else{
      if(key!=='h'||(e.target as Element)?.closest('input,select,textarea,[contenteditable]'))return false
      if(!e.repeat)enter()
    }
    e.preventDefault()
    return true
  }
  function ready(){
    warm.hidden=true
    if(active())root.dataset.clean='on'
  }
  return {enter,leave,active,ready,progress,keyboard}
}
