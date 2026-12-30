import type {Snapshot} from './pilot'
import {fixedPoint} from './return-geometry.ts'

// Read the first hit, never the current position of the drifting capsule.
// Keep the pilot's result out of the recovery search instruments.
export function contactReport(f:Snapshot){
  const p=f.sea.strike,w=f.home.window
  if(!p||f.home.entry==null||f.role!==1&&f.phase!=='recovered')return
  const target=w?.fired!=null&&w.fired===f.home.start&&w.radius>0&&p.miss!=null?w:undefined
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

// The nominal prediction was frozen at ignition. A later bank command
// changes the flown entry, never the baseline for the pilot's comparison.
export function landingResult(f:Snapshot){
  const contact=contactReport(f)
  if(!contact)return
  const {start,plan}=f.home
  const aim=start!==null&&plan?.at===start?plan.nominalLanding:null
  const {hit,target}=contact
  const km=(m:number)=>(m/1000).toFixed(3)+' km'
  const centre=target?km(hit.miss!):null
  if(!aim||!start)return {...contact,centre,forecast:null}
  const actual=fixedPoint(hit.latitude,hit.longitude,f.radius)
  const expected=fixedPoint(aim.latitude,aim.longitude,f.radius)
  const chord=Math.hypot(...actual.map((n,i)=>n-expected[i]))
  const distance=2*f.radius*Math.asin(Math.min(1,chord/(2*f.radius)))
  const offset=hit.world-Number(start)/20-aim.afterBurn
  const seconds=Math.abs(offset).toFixed(2)
  const arrival=seconds==='0.00'?'On time':seconds+' s '+(offset<0?'early':'late')
  return {...contact,centre,forecast:{distance:km(distance),arrival}}
}
