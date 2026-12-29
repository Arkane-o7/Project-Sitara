import {options,selector as $} from '../platform'
import {sound,caption} from '../sound'
import type {Snapshot} from '../pilot'
import type {World} from '../world'
import type {Edit} from './edit'
import type {Project} from './project'
import {button,select} from './sequence'

export const levels=({mix}:Project)=>[1,mix.exterior,mix.structure??1,mix.crew,mix.radio,1,mix.ambience??1,1]
const bands={exterior:'Airborne',structure:'Structure',crew:'Breathing',radio:'Radio',ambience:'Ambience'}
type Name=keyof typeof bands

type Options={
  world:World; edit:()=>Edit; pause:()=>void
  change:(action:(e:Edit)=>void)=>void
  notice:(s:string,error?:boolean)=>void
}
export function listen({world,edit,pause,change,notice}:Options){
  const player=sound(options,s=>notice(s,true))
  const panel=$<HTMLDialogElement>('#filmSoundPanel'),source=select('Listener')
  const rows=new Map<Name,[HTMLInputElement,HTMLOutputElement]>()
  let lastSource='',lastCamera=0,lastCut=-1,lastMount=''
  const audio=$('#filmAcoustic'),delay=$('#filmDelay')
  for(const name of Object.keys(bands) as Name[]){
    const label=document.createElement('label')
    const slider=document.createElement('input'),value=document.createElement('output')
    slider.type='range';slider.min='0';slider.max='100'
    slider.setAttribute('aria-label',bands[name])
    slider.oninput=()=>change(e=>{
      e.remember('mix-'+name)
      e.project.mix[name]=slider.valueAsNumber/100
    })
    label.append(bands[name],slider,value)
    $('#filmLevels').append(label)
    rows.set(name,[slider,value])
  }
  function refresh(){
    const {project}=edit()
    source.value=project.listener
    for(const [name,[slider,value]] of rows){
      const level=Math.round((project.mix[name]??1)*100)
      slider.value=String(level)
      value.textContent=level+'%'
    }
    const m=player.report().muted
    button('Mute').textContent=m?'Unmute preview':'Mute preview'
    button('Sound').title=m?'Sound settings · Muted':'Sound settings'
  }
  button('Sound').onclick=()=>{pause();refresh();panel.showModal()}
  button('SoundClose').onclick=()=>panel.close()
  button('Mute').onclick=()=>{player.toggle();refresh()}
  source.onchange=()=>change(e=>{
    e.remember()
    e.project.listener=source.value as Project['listener']
  })
  function send(f:Snapshot,rate:number){
    const e=edit(),p=e.project
    const out=world.microphone(f,rate,p.listener)
    if(!out){
      player.reset()
      player.send()
      audio.textContent=''
      delay.textContent='No microphone at this position.'
      return
    }
    const activeCut=e.preview===null?e.cut.tick:-1
    const moved=lastCamera!==e.track.id||lastCut!==activeCut||lastMount!==e.lens.mount
    if(!rate||lastSource!==p.listener||p.listener==='camera'&&moved)player.reset()
    lastCut=activeCut
    lastMount=e.lens.mount
    lastSource=p.listener
    lastCamera=e.track.id
    player.send(out,levels(p))
    audio.textContent=player.report().captions?caption(out):''
    delay.textContent=out[28]?'Suit-room camera · Airflow, fans and breathing are reconstructed.':out[14]>=0?'Ignition reaches this microphone at T+'+out[14].toFixed(3)+' s.':
      out[4]?'Structure and cabin air at the crew position.':'Live propagation follows the source and the wind.'
    if(panel.open)refresh()
  }
  const enable=()=>{
    if(!player.report().muted)void player.enable()
    player.reset()
  }
  return {send,enable,report:player.report,seconds:player.seconds,close:player.close}
}
