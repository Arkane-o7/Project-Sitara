// The worker owns the sole simulator instance and serializes messages.
// The HTTP adapter is opt-in for local, native comparison runs.
import type {Reply} from './pilot'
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

let transport:Transport
let queue=Promise.resolve()
self.onmessage=({data:{id,line,native,mapBody}})=>{
  queue=queue.then(async()=>{
    try {
      transport??=native ? localTransport() : await wasmTransport()
      const result=await transport(line) as Reply|null
      // Serialize both reads before accepting the next clock command. Keep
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
        } catch(error) { result.forecastError=String(error) }
      }
      self.postMessage({id,result})
      if(line==='close') self.close()
    } catch (error) {
      self.postMessage({id,error:String(error)})
    }
  })
}
