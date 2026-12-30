import {client} from '../wasm-client.mjs'

const open=async()=>{
  const path=new URL('/pilot.mjs',location.origin).href
  const create=(await import(/* @vite-ignore */path)).default
  return client(await create())
}
const pilot=open()
self.onmessage=async({data}:{data:{id:number,lines:string[]}})=>{
  try{
    const sim=await pilot
    let r
    for(const line of data.lines){
      r=JSON.parse(sim.send('trial '+line))
      if(r.type!=='history')throw Error('Update the prepared pilot to fly the historical tests.')
      if(r.result)throw Error(r.message)
    }
    self.postMessage({id:data.id,state:r.state})
  }catch(e){self.postMessage({id:data.id,error:String(e)})}
}
