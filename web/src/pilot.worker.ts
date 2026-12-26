// The worker owns the sole simulator instance and serializes messages.
// The HTTP adapter is opt-in for local development while building the SDK.
export {}
type Transport=(line:string)=>Promise<unknown>

async function wasmTransport():Promise<Transport> {
  const entry=new URL('/pilot.mjs',location.origin).href
  const create=(await import(/* @vite-ignore */ entry)).default
  const core=await create()
  const open=core.cwrap('pilot_new','number',[])
  const request=core.cwrap('pilot_request','string',['number','string'])
  const handle=open()
  if(!handle) throw Error('Unable to create a mission')
  return async line=>{
    const json=request(handle,line)
    if(!json) throw Error('No simulation response')
    return JSON.parse(json)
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
self.onmessage=({data:{id,line,native}})=>{
  queue=queue.then(async()=>{
    try {
      transport??=native ? localTransport() : await wasmTransport()
      if(line==='close'&&!native) { self.close(); return }
      const result=await transport(line)
      self.postMessage({id,result})
      if(line==='close') self.close()
    } catch (error) {
      self.postMessage({id,error:String(error)})
    }
  })
}
