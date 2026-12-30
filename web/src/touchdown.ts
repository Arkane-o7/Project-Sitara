import type {Pilot,Snapshot} from './pilot'
import {contactReport} from './contact-result'
import {landingPoint} from './entry-estimate'
import {selector as $} from './platform'
import './touchdown.css'

export function touchdown(pilot:Pilot,rewind:(tick:number)=>void){
  const panel=$('#touchdown'),plot=$('#touchPlot'),zone=$('#touchZone'),line=$('#touchLine'),dot=$('#touchPoint')
  const retry=$<HTMLButtonElement>('#rewindEntry')
  const procedure=$('#procedure')
  const open=(f:Snapshot)=>f.role===1&&f.home.entry!=null&&
    (f.phase==='failed'||f.phase==='afloat'&&!f.recovery?.well.start)
  retry.onclick=()=>{
    const f=pilot.state
    if(!retry.hidden&&open(f))rewind(Number(f.home.entry))
  }
  let drawn=''
  return (f:Snapshot,live:boolean)=>{
    const visible=live&&open(f)
    retry.hidden=!visible
    procedure.classList.toggle('afterEntry',visible)
    const report=visible?contactReport(f):undefined
    panel.hidden=!report
    if(!report){drawn='';return}
    const {hit,target,condition,status,speed,miss,load}=report
    const key=[f.run,f.branch,f.sea.touch,hit.latitude,hit.longitude,hit.miss,
      target?.targetLat,target?.targetLon,status,speed,load,condition].join('/')
    if(key===drawn)return
    drawn=key
    panel.dataset.zone=condition
    $('#touchStatus').textContent=status
    $('#touchLoad').textContent=load
    $('#touchSpeed').textContent=speed
    $('#touchDistance').textContent=miss
    $('#touchMiss').hidden=!target
    plot.style.display=target?'':'none'
    if(target){
      const scale=41/Math.max(target.radius*1.25,hit.miss!)
      const [x,y]=landingPoint(target,hit,scale)
      zone.setAttribute('r',String(target.radius*scale))
      dot.setAttribute('cx',String(x))
      dot.setAttribute('cy',String(y))
      line.setAttribute('d','M0 0L'+x+' '+y)
    }
  }
}
