import type {Snapshot,SurfaceFix} from './pilot'

export const targets=[
  ['drift','Drift','Coast with the jets off. Rotation continues.'],
  ['hold','Hold','Hold this direction against the stars.'],
  ['track','Prograde','Face forward along the horizon.'],
  ['sun','Sun','Turn the solar panels toward the Sun.'],
  ['window','Window','Point the right window straight down.'],
  ['retro','Retrograde','Face aft along the horizon. No burn.'],
  ['normal','Normal','Point along the orbit pole, perpendicular to the flight path.'],
  ['antinormal','Anti-normal','Point away from the orbit pole, perpendicular to the flight path.']
] as const

// Pointing 6 belongs to automatic heat shield alignment during entry.
export const modeFor=(row:number)=>row<6?row:row+1
export const move=(i:number,key:string)=>key==='arrowup'?(i+targets.length-2)%targets.length:key==='arrowdown'?(i+2)%targets.length:
  key==='arrowleft'||key==='arrowright'?i^1:i
const position=(p:SurfaceFix)=>Math.abs(p.latitude).toFixed(2)+'° '+(p.latitude<0?'S':'N')+'   '+
  Math.abs(p.longitude).toFixed(2)+'° '+(p.longitude<0?'W':'E')

export function sight(f:Snapshot){
  if(f.role!==1||!f.steering.active||!f.steering.sight)return null
  const a=f.steering,h=f.habitat,v=f.steering.sight
  const power=h.powered, armed=!!(h.switches&32)
  const fuel=f.parts.find(p=>p.id==='SM'&&p.attached)?.propellant??0
  const current=targets.findIndex(t=>t[0]===a.mode)
  const held=a.exposure,whole=a.observationHold
  const fed=h.drawnW+1e-6>=h.demandW
  const step=!power?'Sight unavailable':a.fix?'Recorded':!armed?'Power needed':!fed?'Load shortfall':
    !v.steady?'Aim with Window':!v.daylight?'Awaiting daylight':'Observing'
  const active=current!==0
  const tracking=!power?'Main bus offline':(active?(a.locked?'Tracking':'Turning'):'Jets idle')+' · '+targets[current][1]
  const error=!power?'':a.errorDeg===null||a.errorRate===null?'No reference selected':
    'Error '+a.errorDeg.toFixed(2)+'°   '+a.errorRate.toFixed(3)+'°/s'
  const tank=power?fuel.toFixed(2)+' kg  ·  '+a.spentKg.toFixed(3)+' kg used by jets':''
  const pulses=power?a.jets+' jets firing  ·  Solar input '+h.supplyW.toFixed(0)+' W':''
  const sun=power&&v.hit?'Sun '+v.sunDeg.toFixed(2)+'°   Range '+(v.distance/1000).toFixed(1)+' km':''
  const deviation=power?v.angleDeg.toFixed(2)+'° off nadir   '+v.rate.toFixed(3)+'°/s':''
  const fix=power&&a.fix?'T+'+((Number(a.observed)-Number(f.releaseTick))/20).toFixed(2)+' s · '+position(a.fix)+
    ' · Sun '+a.fix.sunDeg.toFixed(2)+'°':''
  const allowed=targets.map((_,i)=>i!==current&&!f.paused&&!f.home.armed&&!f.manoeuvre?.running&&(i===0||(power&&fuel>0)))
  return {current,allowed,power,tracking,error,tank,pulses,step,armed,science:f.paused?0:armed?-32:32,
    trim:!f.paused&&power&&fuel>0&&current===1,
    position:!power?'':v.hit?position(v):'No Earth intercept',deviation,sun,fix,
    progress:power?held.toFixed(2)+' / '+whole+' s':'',fraction:power?held/whole:0,
    onTarget:power&&v.steady&&v.daylight,
    hint:!power?'Restore main power in F4 Systems.':a.fix?'Geometric position only. Clouds possible.':
      'Stay within '+a.angleLimit+'° of nadir at or below '+a.rateLimit.toFixed(2)+'°/s. Keep power on with the Sun at least '+
        a.sunLimit+'° above the local horizon for '+whole+' continuous seconds.'}
}
