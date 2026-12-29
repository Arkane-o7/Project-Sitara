import type {Pilot,Reply} from './pilot'

export type Preparation=NonNullable<Reply['preparation']>
export type Progress=(step:Preparation)=>boolean

// Keep a replay or a prepared phase separate from the live session until the
// core has validated every command, the model and the final stop condition.
export async function loadFlight(pilot:Pilot,source:number|string,update:Progress){
  const line=typeof source==='number'?'prepare '+source:'rebuild '+source
  let status=(await pilot.run(line)).preparation
  let pending=true
  try{
    for(;;){
      if(!status)throw Error('No flight preparation in progress.')
      if(!update(status))return false
      if(status.ready)break
      // Use shorter slices during the dense entry and recovery sequence.
      const portion=status.target-status.tick<70000?4096:49152
      status=(await pilot.run('work '+portion)).preparation
    }
    await pilot.run('adopt')
    pending=false
    return true
  }finally{if(pending)await pilot.run('discard')}
}
