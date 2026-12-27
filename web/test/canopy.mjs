// Survey the flight article, isolating each live main without moving it.
import check from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import create from '../../build/wasm/effects.mjs'
const root=new URL('../../artifacts/descent/',import.meta.url)
const survey=new URL('survey/',root)
await mkdir(survey,{recursive:true})
const lib=await create()
const read=async name=>JSON.parse(await readFile(new URL(name,root),'utf8'))
const handle=lib._si_fabric_new()
try{
  for(const [tag,low] of [['gpu',0],['gl',1]]){
    const {state:s}= (await read('web/'+tag+'.json')).find(x=>x.target===242000)
    for(const n of s.rig.canopies.slice(7)){
      check.equal(n.fill,1)
      check.ok(n.anchor)
      const start=lib._si_fabric_input(handle)>>3
      const data=lib.HEAPF64.subarray(start,start+197)
      data.fill(0);data.set(s.r);data.set(s.site,3);data[9]=110;data[10]=.0008
      data.set([1,1,n.fill,...n.r,...n.anchor],11+10*n.index)
      check.equal(lib._si_fabric_render(handle,low),1)
      const out=new URL(tag+'-'+n.index,survey)
      const v=lib._si_fabric_vertices(handle,0)>>2,t=lib._si_fabric_triangles(handle,0)>>2
      const count=lib._si_fabric_size(handle,0),index=lib._si_fabric_indices(handle,0)
      await writeFile(new URL(out+'.f32'),lib.HEAPF32.slice(v,v+10*count))
      await writeFile(new URL(out+'.u32'),lib.HEAPU32.slice(t,t+index))
      console.log(tag,n.index,count,'vertices',index/3,'triangles')
    }
  }
}finally{lib._si_fabric_free(handle)}
