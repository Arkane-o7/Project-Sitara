import type {Pilot,Snapshot} from './pilot'
import {landingPoint} from './entry-estimate'
import {selector as $} from './platform'
import './touchdown.css'

// Read the first hit, never the current position of the drifting capsule.
// Keep the pilot's result out of the recovery search instruments.
export function contactReport(f:Snapshot){
  const p=f.sea.strike,w=f.home.window
  if(!p||f.home.entry==null||f.role!==1&&f.phase!=='recovered')return
  const target=w?.fired!=null&&w.radius>0&&p.miss!=null?w:undefined
  const inside=target&&p.miss!<=target.radius
  const uncertain=p.surface!=='ocean'||p.nearShore
  const zone=target?(inside?'Inside ':'Outside ')+Math.round(target.radius/1000)+' km zone':'No target set'
  const fast=p.normal>f.sea.impactLimit
  const status=p.surface==='land'?'Land contact':p.surface==='unknown'?'Surface unknown':
    fast?'High contact speed':p.nearShore?'Near the coast':zone
  const caution=uncertain||fast||f.phase==='failed'
  return {target,hit:p,status,condition:caution?'caution':target?inside?'inside':'outside':'unplanned',
    miss:target?(p.miss!/1000).toFixed(1)+' km':'',
    speed:p.normal.toFixed(2)+' m/s',load:f.entry.maxG.toFixed(2)+' g'}
}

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
