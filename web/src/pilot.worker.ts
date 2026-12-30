// The worker owns the sole simulator instance and serializes messages.
// The HTTP adapter is opt-in for local, native comparison runs.
import type {ExpectedContact,LandingEstimate,Reply,Snapshot} from './pilot'
import { client } from './wasm-client.mjs'
type Transport=(line:string)=>Promise<unknown>

async function wasmTransport():Promise<Transport> {
  const entry=new URL('/pilot.mjs',location.origin).href
  const create=(await import(/* @vite-ignore */ entry)).default
  const core=await create()
  const mission=client(core)
  return async line=>{
    if(line==='close') {mission.close();return null}
    return JSON.parse(mission.send(line))
  }
}

function localTransport():Transport {
  if(location.origin!=='http://127.0.0.1:4174') throw Error('Native bridge needs the local development launch command')
  const client=crypto.randomUUID()
  return async line=>{
    const result=await fetch('/__pilot',{method:'POST',headers:{'X-Sitara-Tab':client},body:line,cache:'no-store'})
    if(!result.ok) throw Error('Local simulation transport unavailable ('+result.status+')')
    if(line==='close') return null
    return result.json()
  }
}

// Read at most once per two simulated seconds while the command is
// unchanged. Invalidate on mission changes, power loss and control handoff.
// A missing or incompatible estimate leaves the flight controls active.
let lastEntry:{source:Snapshot;estimate?:LandingEstimate}|undefined
function contactOK(p:ExpectedContact|null,s:Snapshot){
  if(p===null)return true
  const planned=s.home.window?.fired!=null
  return !!p&&[p.latitude,p.longitude,p.seconds,p.down].every(Number.isFinite)&&
    Math.abs(p.latitude)<=90&&Math.abs(p.longitude)<=180&&p.seconds>0&&
    (p.surface==='land'||p.surface==='ocean')&&typeof p.nearShore==='boolean'&&
    (planned?p.miss!==null&&Number.isFinite(p.miss)&&p.miss>=0:p.miss===null)
}
async function readLanding(line:string,r:Reply){
  const s=r.state
  if(!s.entry.active||s.role!==1||s.rig.fault||!s.habitat.powered||s.steering.mode!=='shield'||
     s.entry.bankDeg===null||r.replayEnd||r.preparation){
    lastEntry=undefined
    return
  }
  const source=lastEntry?.source
  const age=source?Number(s.tick)-Number(source.tick):-1
  if(!source||age<0||age>=40||source.branch!==s.branch||source.run!==s.run||source.model!==s.model||
     source.events!==s.events||source.entry.bankDemandDeg!==s.entry.bankDemandDeg||
     source.entry.canBank!==s.entry.canBank||/^(reset|restore|adopt|branch|live|seek)\b/.test(line)){
    lastEntry={source:s}
    try{
      const read=await transport('landing') as Reply
      const p=read.landing
      if(!read.result&&p&&p.tick===s.tick&&p.events===s.events&&p.model===s.model&&
         p.run===s.run&&p.branch===s.branch&&p.goalDeg===s.entry.bankDemandDeg&&
         p.bankDeg===s.entry.bankDeg&&contactOK(p.hold,s)&&contactOK(p.level,s))
        lastEntry.estimate=p
    }catch{ /* Keep the controls active and display the unavailable state. */ }
  }
  r.landing=lastEntry?.estimate
}

let transport:Transport
let queue=Promise.resolve()
self.onmessage=({data:{id,line,native,mapBody,burnPlan}})=>{
  queue=queue.then(async()=>{
    try {
      transport??=native ? localTransport() : await wasmTransport()
      const result=await transport(line) as Reply|null
      // Serialize flight and proposal reads before accepting the next clock command. Keep
      // the flight reply even if a presentation-only request fails.
      if(result && Number.isInteger(mapBody)){
        const part=result.state.parts[mapBody-1]
        const id=part && !part.attached && !part.pending && part.landed===null?mapBody:0
        try {
          const extra=await transport('forecast '+id) as Reply
          if(extra.result || !extra.forecast || extra.forecast.tick!==result.state.tick ||
             extra.forecast.events!==result.state.events || extra.forecast.model!==result.state.model)
            throw Error('Forecast is out of date')
          result.forecast=extra.forecast
          if(!id&&Number.isInteger(burnPlan?.seconds)&&result.state.steering.active&&!result.state.manoeuvre?.running){
            const {normal,seconds}=burnPlan
            const proposed=await transport((normal?'plane ':'manoeuvre ')+seconds) as Reply
            const p=proposed.preview
            if(proposed.result||!p||p.seconds!==seconds||!!p.plane!==normal||
               p.plane&&![p.plane.inclination,p.plane.coast,p.plane.tilt].every(Number.isFinite)||
               p.tick!==result.state.tick||
               p.events!==result.state.events||p.model!==result.state.model||!Array.isArray(p.path)||
               !p.path.length||p.path.length%7||!p.path.every(Number.isFinite))
              throw Error('Orbit change preview unavailable. Check the current pilot build.')
            result.preview=p
          }
        } catch(error) { result.forecastError=String(error) }
      }
      if(result)await readLanding(line,result)
      self.postMessage({id,result})
      if(line==='close') self.close()
    } catch (error) {
      self.postMessage({id,error:String(error)})
    }
  })
}
