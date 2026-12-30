// Isolate one member at a time at its actual body-relative position.
import check from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {resolve,sep} from 'node:path'
import {pathToFileURL} from 'node:url'
import create from '../../build/wasm/effects.mjs'
const dir=process.argv[2]?pathToFileURL(resolve(process.argv[2])+sep):new URL('../../artifacts/water/',import.meta.url)
const out=new URL('survey/',dir)
await mkdir(out,{recursive:true})
const lib=await create()
const handle=lib._si_fabric_new()
try{
  for(const [tag,low] of [['gpu',0],['gl',1]]){
    const rows=JSON.parse(await readFile(new URL('web/'+tag+'.json',dir),'utf8'))
    const {state:s}=rows.find(x=>x.t===620)
    for(const n of s.sea.water.floats){
      check.equal(n.fill,1)
      const start=lib._si_fabric_input(handle)>>3
      const data=lib.HEAPF64.subarray(start,start+197)
      data.fill(0);data.set(s.r);data.set(s.site,3);data[9]=10;data[10]=.0008
      data.set(s.q,121)
      data.set([...n.centre,n.radius],125+4*n.index)
      check.equal(lib._si_fabric_render(handle,low),1)
      check.equal(lib._si_fabric_floats(handle),1)
      const first=lib._si_fabric_vertices(handle,0)>>2
      const size=lib._si_fabric_size(handle,0)
      await writeFile(new URL(tag+'-'+n.index+'.f32',out),lib.HEAPF32.slice(first,first+10*size))
    }
    console.log(tag,'exported six live envelopes')
  }
}finally{lib._si_fabric_free(handle)}
