import {client} from '../wasm-client.mjs'

async function open(){
  const url = new URL('/pilot.mjs', location.origin).href
  const create = (await import(/* @vite-ignore */ url)).default
  return client(await create())
}

const core = open()
self.onmessage = async ({data}:{data:{id:number,line:string}})=>{
  const {id,line}=data
  try{
    const rocket=await core
    const response=JSON.parse(rocket.send('shop '+line))
    if(response.type!=='workshop')throw Error('Rebuild the flight core to enable the hangar.')
    if(response.state&&!response.state.burn)throw Error('Update pilot.mjs and pilot.wasm in build/web-data for orbital controls.')
    self.postMessage({id,response})
  }catch(e){self.postMessage({id,error:String(e)})}
}
