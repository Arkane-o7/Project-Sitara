import {client} from '../wasm-client.mjs'

async function open(){
  const url = new URL('/pilot.mjs', location.origin).href
  const create = (await import(/* @vite-ignore */ url)).default
  return client(await create())
}

const core = open()
self.onmessage = async ({data}:{data:{id:number,line:string,history?:string[]}})=>{
  const {id,line}=data
  try{
    const rocket=await core
    if(data.history){
      let completed=0,nextUpdate=0
      for(const item of data.history){
        const event=JSON.parse(rocket.send('shop '+item))
        if(event.result)throw Error('Programme replay stopped. '+event.message)
        ++completed
        const now=performance.now()
        if(now>=nextUpdate||completed===data.history.length){
          self.postMessage({id,completed})
          nextUpdate=now+300
        }
      }
    }
    const response=JSON.parse(rocket.send('shop '+line))
    if(response.type!=='workshop')throw Error('Rebuild the flight core to enable the hangar.')
    if(response.state&&!response.state.burn)throw Error('Update pilot.mjs and pilot.wasm in build/web-data for orbital controls.')
    if(response.state&&response.state.twins===undefined)throw Error('Update the prepared flight core to enable docking.')
    if(response.state&&response.state.journey===undefined)throw Error('Update the prepared flight core to enable lunar flight.')
    if(response.state&&response.state.lab===undefined)throw Error('Update the prepared flight core to enable spacewalks.')
    if(response.state&&(!Number.isFinite(response.state.cue)||!Array.isArray(response.state.surface)))
      throw Error('Update the prepared flight core for the manual ascent instruments.')
    self.postMessage({id,response})
  }catch(e){self.postMessage({id,error:String(e)})}
}
