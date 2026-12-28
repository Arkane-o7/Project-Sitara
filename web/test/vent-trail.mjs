// Pure buffer test using the discharge windows captured by tests/yard_vent.py.
import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {listener,ventHistory,ventWords} from '../src/acoustics.ts'

const cases=JSON.parse(await readFile(process.argv[2],'utf8'))
const guard=7
const buffer=new Float64Array(guard*2+ventWords).fill(5.25)
let tested=0
assert.equal(ventWords,32)
assert.ok(cases.some(c=>c.words.some(w=>w>0x7fffffff)))
for(const {age,words,tick,intervals} of [...cases,...cases.toReversed()]){
  const current=ventHistory(buffer,guard,{ventAge:age,ventTrail:words.length?words:undefined})
  assert.equal(current,age)
  for(let i=0;i<ventWords*32;i++){
    const active=current>=(i+1)/20||!!((buffer[guard+(i>>>5)]>>>(i%32))&1)
    assert.equal(active,intervals.some(([a,b])=>a<=tick-i&&b>=tick-i))
    tested++
  }
}
assert.equal(ventHistory(buffer,guard,undefined),0)
assert.ok(buffer.slice(guard,-guard).every(w=>w===0))
assert.throws(()=>ventHistory(buffer,guard,{ventTrail:new Array(ventWords+1)}))
assert.ok(buffer.slice(0,guard).every(w=>w===5.25)&&buffer.slice(-guard).every(w=>w===5.25))
console.log(tested,'emission bits in both directions. Buffer limits and dry reset passed.')

// With a refreshed effects build, compare the actual web listener, plume
// buffer and both C++ kernels with the native responses, including rewinds.
if(process.argv.includes('--effects')){
  const {default:create}=await import('../../build/wasm/effects.mjs')
  const lib=await create()
  const plume=lib._si_plume_new()
  assert.ok(plume)
  try{
    const hear=listener(lib)
    const q=lib._si_plume_input(plume)>>3
    const buf=lib.HEAPF64
    const ageIndex=q+248+83*15
    assert.equal(lib._si_plume_input_size(),ageIndex-q+1+ventWords)
    buf[q]=buf[q+5]=1
    buf[q+11]=-1
    buf[q+7]=90
    buf[q+16]=92
    buf[q+17]=31.51
    const stations=[3,37,170,352,1800,6500,8480,8700]
    let numerics=0
    for(const {age,words,inputs,response} of [...cases,...cases.toReversed()]){
      const yard={ventAge:age,ventTrail:words.length?words:undefined}
      buf[ageIndex]=ventHistory(buf,ageIndex+1,yard)
      for(const low of [0,1]){
        const count=lib._si_plume_render(plume,inputs.world,-1,inputs.pressure,inputs.seed,0,low)
        assert.equal(count,response[low])
        assert.equal(count,lib._si_plume_count(plume,0))
        numerics++
      }
      for(const [i,distance] of stations.entries()){
        const pose=hear({...inputs,yard},[distance,0,31.51],[1,0,0],0)
        const delay=pose[10]>0?pose[12]:-1
        assert.ok(Math.abs(delay-response[i+2])<1e-8,[inputs.tick,distance,delay,response[i+2]].join(' '))
        numerics++
      }
    }
    console.log(numerics,'native vs web travel times and mist counts.')
  }finally{
    lib._si_plume_free(plume)
  }
}
