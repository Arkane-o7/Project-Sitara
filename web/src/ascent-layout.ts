import type {Snapshot} from './pilot'

// The lesson and the regular rehearsal share a camera safe area. It stays
// fixed across readout changes and an unobstructed look with the HUD hidden.
export function desktopAscent(f:Snapshot){
  return innerWidth>=1000&&innerHeight>=620&&innerWidth>=innerHeight&&
    f.role===1&&!!f.authority&&!!f.pilot&&!f.pilot.staged&&
    (f.phase==='countdown'||f.phase==='ascent')
}

export function launchArea(width:number,height:number){
  const clamp=(v:number,min:number,max:number)=>Math.min(max,Math.max(v,min))
  const gutter=clamp(width*.017,14,38)
  const panel=clamp(width*.21,272,340)
  const margin=clamp(height*.023,14,28)
  const ball=clamp(height*.162,102,218)
  return {side:gutter+panel+9,top:margin+60,bottom:margin+ball+58}
}
