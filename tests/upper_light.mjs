// Check what the browser actually receives from the effects Wasm.
// Integrate projected quad area times opacity. This is a relative
// consistency check before depth testing, bloom and optical exposure.
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const path=pathToFileURL(resolve(process.argv[2]??'build/wasm/effects.mjs'))
const api=await (await import(path)).default()
const handle=api._si_plume_new()
assert.ok(handle)
const p=api._si_plume_input(handle)/8
const base=api._si_plume_vertices(handle)/4
const s=api.HEAPF64.subarray(p,p+api._si_plume_input_size())
s.set([1,0,0,0,0,1,0,0,-400000,0,0,-1])
s.set([0,0,0],48)
s[69]=49.107

function sample(angle,low,pressure=0,mask=8){
  const a=angle*Math.PI/180
  s.set([0,Math.sin(a),Math.cos(a)],3)
  const n=api._si_plume_render(handle,935.45,875.45,pressure,271226,mask,low)
  assert.ok(n>=0&&n<=(low?22:36))
  assert.equal(api._si_plume_count(handle,4),n)
  assert.equal(api._si_plume_lamp(handle),0)
  const b=api.HEAPF32.subarray(base,base+n*36)
  let power=0,nearest=1e6,widest=0
  for(let j=0;j<n;j++){
    const v=b.subarray(j*36,j*36+36)
    assert.ok(v.every(Number.isFinite))
    const d=-(v[2]+v[20])/2
    assert.ok(d>0&&d<14)
    const diameter=(i)=>Math.hypot(v[i]-v[0],v[i+1]-v[1],v[i+2]-v[2])
    const width=diameter(9),height=diameter(27)
    assert.ok(height>0&&v[8]>0&&v[8]<1)
    if(d<nearest){
      nearest=d
      assert.ok(Math.abs(width/2-.690-d*(.19+.29*(1-Math.sqrt(Math.min(pressure/5000,1)))))<1e-5)
    }
    widest=Math.max(widest,width)
    power+=width*height*v[8]
  }
  return {n,power,widest}
}
try{
  const side=sample(0,0)
  assert.ok(side.power>0)
  let drift=0
  for(const low of [0,1]){
    const origin=sample(0,low)
    for(const sign of [-1,1])for(const degrees of [0,15,30,45,60,75,85,89,89.99999,90]){
      const m=sample(degrees*sign,low)
      assert.ok(m.n>0)
      drift=Math.max(drift,Math.abs(m.power/side.power-1))
    }
    assert.deepEqual(sample(0,low),origin)
    assert.equal(api._si_plume_changed(handle),1)
    assert.deepEqual(sample(0,low),origin)
    assert.equal(api._si_plume_changed(handle),0)
    assert.ok(sample(0,low,5000).widest<origin.widest)
    assert.equal(sample(0,low,0,0).n,0)
    s[69]/=4
    const reduced=sample(0,low)
    assert.ok(reduced.power<origin.power*.51&&reduced.power>origin.power*.46)
    s[69]=0
    assert.equal(sample(0,low).n,0)
    s[69]=49.107
    console.log(low?'Low':'High',origin.n,'broadside quads',origin.power,'weighted area')
  }
  console.log('Largest projected area difference',drift)
  assert.ok(drift<.005,'Integrated light varies with camera angle or detail level')
}finally{api._si_plume_free(handle)}
