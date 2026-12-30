import './flight-desktop.css'
import {$,action,button,input,tag,text} from './elements'
import {symbol} from '../symbol'

export function flightDesktop(){
  const flight=$('#flight'),root=$('#deckReadouts')
  const desk=matchMedia('(min-width:1000px) and (min-height:600px)')
  const lever=tag('div'),switches=tag('div'),amount=tag('output')
  lever.id='leverDock'
  switches.id='stabilityDock'
  const scale=tag('span','Throttle')
  amount.id='leverValue'
  amount.htmlFor.add('throttle')
  lever.append(scale,amount)
  const menu=action('',()=>{
    const expanded=flight.classList.toggle('reading')
    menu.setAttribute('aria-expanded',String(expanded))
  })
  menu.id='moreData'
  menu.setAttribute('aria-controls','orbitData energyLine')
  menu.setAttribute('aria-expanded','false')
  menu.append(symbol('orbit'),'Flight data',symbol('down'))
  const readings=tag('div')
  readings.id='readings'
  const saved=['throttle','lockPose','jets','progressBox','orbitData','energyLine'].map(id=>{
    const control=$('#'+id)
    const anchor=document.createComment(id)
    control.before(anchor)
    return {id,control,anchor}
  })
  readings.append(menu)
  root.append(readings,lever,switches)
  const throttle=input('throttle')
  const defs=[
    ['Steer','steering','Steer','Steer'],
    ['Power','power','Power','Engine'],
    ['Attitude','stability','Attitude','Hold'],
    ['Stages','stageRack','Stages','Stages']
  ]
  let live=false
  function layout(){
    const large=desk.matches&&live
    flight.classList.toggle('deskFlight',large)
    flight.classList.remove('reading')
    menu.setAttribute('aria-expanded','false')
    for(const {id,control,anchor} of saved){
      if(!large)anchor.after(control)
      else if(id==='progressBox')readings.prepend(control)
      else if(id==='orbitData'||id==='energyLine')readings.append(control)
      else (id==='throttle'?lever:switches).append(control)
    }
    if(large){
      if(flight.dataset.sheet==='Stages')button('compactSteer').click()
      throttle.title='Liquid throttle · Shift to increase, Ctrl to decrease'
      throttle.setAttribute('aria-orientation','vertical')
    }else{
      throttle.removeAttribute('aria-orientation')
      throttle.removeAttribute('title')
    }
    for(const [key,id,small,label] of defs){
      const toggle=button('compact'+key)
      toggle.setAttribute('aria-controls',id)
      toggle.textContent=large?label:small
    }
  }
  desk.addEventListener('change',layout)
  return {
    active(value:boolean){live=value;layout()},
    sync(){
      if(!desk.matches)return
      text('leverValue',throttle.value+'%')
      amount.title=throttle.getAttribute('aria-valuetext')??''
      lever.style.setProperty('--value',throttle.value+'%')
    }
  }
}
