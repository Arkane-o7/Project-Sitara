import './preflight.css'
import type {Scene} from './scene'
import {symbol} from '../symbol'

// The player can assemble, save and undo while the world loads. A click on
// Launch opens this gate only if needed. No simulation command crosses it
// until the full scenery is ready. Esc cancels that click, not the download.
export function preflight(scene:Pick<Scene,'prepare'|'prepared'|'progress'>){
  const dialog=document.createElement('dialog')
  dialog.id='preflight'
  dialog.setAttribute('aria-labelledby','checkTitle')
  dialog.innerHTML=`<section><h2 id="checkTitle" tabindex="-1">Preparing for flight</h2></section>
    <div><span role="status"></span><output></output></div>
    <progress aria-label="Flight resources loaded"></progress>
    <section class="preflightActions"><button type="button">Cancel</button><button type="button" class="bright" hidden>Try again</button></section>`
  const heading=dialog.querySelector('h2')!
  heading.before(symbol('rocket'))
  const line=dialog.querySelector('span')!
  const count=dialog.querySelector('output')!
  const bar=dialog.querySelector('progress')!
  const [cancel,retry]=dialog.querySelectorAll('button')
  dialog.addEventListener('keydown',e=>e.stopPropagation())
  document.body.append(dialog)
  let waiting:((go:boolean)=>void)|undefined
  let timer:number
  function finish(ok:boolean){
    window.clearInterval(timer)
    if(dialog.open)dialog.close()
    waiting?.(ok)
    waiting=undefined
  }
  cancel.onclick=()=>finish(false)
  dialog.oncancel=e=>{e.preventDefault();finish(false)}
  function progress(){
    const {done,total,waiting}=scene.progress()
    const msg=waiting?'Loading '+waiting.toLowerCase()+'…':'Setting up cameras…'
    if(line.textContent!==msg)line.textContent=msg
    if(bar.max!==total||bar.value!==done){
      bar.max=total
      bar.value=done
      count.value=done+' / '+total
    }
  }
  function attempt(){
    const ticket=waiting
    retry.hidden=true
    dialog.classList.remove('failed')
    heading.focus()
    progress()
    timer=window.setInterval(progress,120)
    scene.prepare().then(()=>{
      if(waiting===ticket)finish(true)
    },(e:unknown)=>{
      if(waiting!==ticket)return
      window.clearInterval(timer)
      progress()
      dialog.classList.add('failed')
      line.textContent=(e instanceof Error?e.message:'Connection interrupted')+'. Your rocket is unchanged.'
      retry.hidden=false
      retry.focus()
    })
  }
  retry.onclick=attempt
  function request(){
    if(waiting)return Promise.resolve(false)
    if(scene.prepared())return Promise.resolve(true)
    return new Promise<boolean>(resolve=>{
      waiting=resolve
      dialog.showModal()
      attempt()
    })
  }
  function warm(){
    // A failed background fetch must never interrupt the editor. The launch
    // action will retry it, report the failure and allow another attempt.
    const begin=()=>void scene.prepare().catch(()=>{})
    if(document.readyState==='complete')begin()
    else window.addEventListener('load',begin,{once:true})
  }
  return {request,warm}
}
