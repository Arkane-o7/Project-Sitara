import {symbol} from './symbol'
import './steering-pad.css'

// This preference is presentation only. Keep the existing press, release and
// pointer-capture handlers on the actual controls in both flight modes.
export function steeringPad(container:HTMLElement, pad:HTMLElement){
  const toggle=document.createElement('button')
  toggle.type='button'
  toggle.className='padToggle'
  toggle.title='On-screen steering controls'
  toggle.setAttribute('aria-label',toggle.title)
  toggle.setAttribute('aria-controls',pad.id)
  toggle.append(symbol('keys'))
  container.append(toggle)
  const mouse=matchMedia('(pointer:fine) and (hover:hover)')
  let expanded=false,letters=true
  function update(){
    const optional=mouse.matches&&letters
    toggle.hidden=!optional
    toggle.setAttribute('aria-expanded',String(expanded||!optional))
    pad.classList.toggle('padClosed',optional&&!expanded)
  }
  toggle.onclick=()=>{expanded=!expanded;update()}
  mouse.addEventListener('change',update)
  update()
  return (enabled:boolean)=>{
    if(enabled!==letters){letters=enabled;update()}
  }
}
