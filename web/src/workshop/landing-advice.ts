import type {Landing} from './vehicle'

export function location(d:Landing){
  const lat=Math.abs(d.latitude).toFixed(3)+'°'+(d.latitude<0?'S':'N')
  const lon=Math.abs(d.longitude).toFixed(3)+'°'+(d.longitude<0?'W':'E')
  return lat+' · '+lon
}
export function hazard(d:Landing){
  if(d.vertical< -2||d.vertical>.01)return 'Hard contact. Slow to 2 m/s or less before landing.'
  if(d.speed>.5)return 'Drifting too fast. Use Hover to slow below 0.5 m/s.'
  if(d.tilt>7)return 'Tilt exceeded 7°. Level the lander before contact.'
  if(d.slope>12)return 'Too steep. Shift the low point or steer to a slope below 12°.'
  return 'Check fuel and approach speed.'
}
export function landingAdvice(d:Landing){
  if(d.mode==='landed')return 'Soft touchdown · '+location(d)
  if(d.mode==='crashed')return hazard(d)
  if(!d.fuel)return 'Propellant empty. The lander is falling freely.'
  if(d.control==='direct')return 'WASD tilts · [ ] thrust · G resumes guidance.'
  if(d.control==='velocity')return 'Tap to move. Hover stops drift. G resumes descent.'
  if(d.mode==='lowering')return 'Space to fly or N to skip to engine cutoff.'
  if(d.mode==='coasting')return 'Coasting down. N stops at braking ignition.'
  if(d.mode==='braking')return 'Shedding speed. N advances to approach.'
  if(d.mode==='approach')return 'Slowing to survey the ground. N stops at 150 m.'
  if(d.slope>12)return 'Steep ground. Try Steer and move to a gentler slope.'
  return d.clearance>25?'Space to descend or Steer to find another site.':'Check drift below 0.5 m/s and slope under 12°.'
}
