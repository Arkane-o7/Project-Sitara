import type {ExpectedContact,LandingEstimate,Snapshot} from './pilot'
import {selector as $} from './platform'

type Target=NonNullable<Snapshot['home']['window']>
const km=(n:number)=>Math.round(n/1000)+' km'
const label=(p:ExpectedContact|null|undefined)=>{
  if(!p)return '—'
  if(p.surface==='land')return 'Land'
  if(p.nearShore)return 'Coast'
  return p.miss===null?'Ocean':'≈'+km(p.miss)
}

// Azimuthal equidistant about the scheduled recovery point, north up.
// Preserve the physical distance ratio even when a large miss zooms out.
export function landingPoint(target:Target,p:Pick<ExpectedContact,'latitude'|'longitude'|'miss'>,scale:number){
  const rad=Math.PI/180
  const lat=p.latitude*rad,dl=(p.longitude-target.targetLon)*rad,phi=target.targetLat*rad
  const east=Math.sin(dl)*Math.cos(lat)
  const north=Math.cos(phi)*Math.sin(lat)-Math.sin(phi)*Math.cos(lat)*Math.cos(dl)
  const azimuth=Math.atan2(east,north)
  const distance=scale*(p.miss??0)
  return [distance*Math.sin(azimuth),-distance*Math.cos(azimuth)]
}

export function entryEstimate(){
  const compact=$('#bankCompactZone')
  const root=$('#bankForecast'),heading=$('#bankForecastTitle'),status=$('#bankZoneState')
  const hold=$('#bankMiss'),level=$('#bankLevelMiss'),other=$('#bankAlternative'),current=$('#bankCurrent')
  const plot=document.querySelector<SVGSVGElement>('#bankPlot')!
  const zone=$('#bankZone'),link=$('#bankConnector'),impact=$('#bankImpact'),alternative=$('#bankIfLevel')
  let previous:LandingEstimate|undefined
  const locate=(pin:Element,[x,y]:number[])=>{
    pin.setAttribute('cx',String(x))
    pin.setAttribute('cy',String(y))
  }
  return (f:Snapshot,estimate?:LandingEstimate)=>{
    if(previous&&previous.tick===estimate?.tick&&previous.branch===estimate.branch&&previous.run===estimate.run&&
      previous.events===estimate.events&&previous.goalDeg===estimate.goalDeg&&previous.bankDeg===estimate.bankDeg&&
      previous.hold?.latitude===estimate.hold?.latitude&&previous.hold?.longitude===estimate.hold?.longitude&&
      previous.hold?.miss===estimate.hold?.miss&&previous.level?.miss===estimate.level?.miss)return
    previous=estimate
    const w=f.home.window,a=estimate?.hold,b=estimate?.level
    const planned=!!w&&w.fired!==null&&w.radius>0
    const located=planned&&a?.miss!=null
    const comparison=!!b&&estimate?.goalDeg!==0
    const hazard=a&&(a.surface==='land'||a.nearShore)
    const state=!a?'unavailable':hazard?'caution':located?a.miss!<=w.radius?'inside':'outside':'unplanned'
    compact.textContent=!located?'':(hazard?'Check':(state==='inside'?'In ≤':'Out >')+km(w.radius))
    compact.dataset.zone=state
    root.dataset.zone=state
    root.dataset.tick=estimate?.tick??''
    heading.textContent=planned?'Estimated miss':'Est. contact'
    current.textContent=planned?'Miss':'Est.'
    hold.textContent=label(a)
    other.hidden=!comparison
    level.textContent=comparison?label(b):''
    status.textContent=!a?'No estimate':hazard?'Check terrain':located?
      (state==='inside'?'In ':'Outside ')+km(w.radius)+' zone':'No target set'
    root.setAttribute('aria-label','Estimated landing · '+status.textContent)
    root.title='Estimated landing · '+status.textContent+
      (comparison?' · Level shows where you could land if you level now.':'')
    plot.style.display=located?'':'none'
    if(!located)return
    const show=comparison&&b.miss!==null
    const scale=42/Math.max(1.25*w.radius,a.miss!,show?b.miss!:0)
    const xy=landingPoint(w,a,scale)
    zone.setAttribute('r',String(w.radius*scale))
    locate(impact,xy)
    alternative.style.display=link.style.display=show?'':'none'
    if(show){
      const uv=landingPoint(w,b,scale)
      locate(alternative,uv)
      link.setAttribute('d','M'+xy.join(' ')+' L'+uv.join(' '))
    }
  }
}
