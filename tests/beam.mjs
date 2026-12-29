// Independent reference. Trace strips of the solar image using actual
// line-of-sight radii and midpoints. No production column approximation.
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const module=await import(pathToFileURL(resolve(process.argv[2]??'build/wasm/effects.mjs')))
const api=await module.default()
assert.equal(typeof api._si_plume_sun,'function','Wasm must expose direct solar transmission')
const handle=api._si_plume_new()
assert.ok(handle)
const beam=(r,h,elevation,distance)=>{
  const address=api._si_plume_sun(handle,r,h,Math.sin(elevation),distance)
  assert.ok(address)
  return [...api.HEAPF64.subarray(address/8,address/8+3)]
}
function reference(radius,h,el,distance){
  const d=radius+h,result=[0,0,0]
  let weight=0
  // Independent apparent solar semidiameter from USNO P05.
  for(let i=0;i<128;i++){
    const y=(i+.5)/64-1,w=Math.sqrt(1-y*y),angle=el+y*.2666*Math.PI/(180*distance)
    weight+=w
    const b=d*Math.cos(angle),start=d*Math.sin(angle)
    if(start<0&&b<=radius)continue
    const end=Math.sqrt((radius+180000)**2-b*b)
    let ray=0,aerosol=0
    for(let s=Math.max(start,-end)+500;s<end;s+=1000){
      const z=Math.sqrt(b*b+s*s)-radius
      ray+=Math.exp(-z/8000)
      aerosol+=Math.exp(-z/1200)
    }
    for(const [j,beta] of [.005802,.013558,.033100].entries())
      result[j]+=w*Math.exp(-beta*ray-.00444*aerosol)
  }
  return result.map(c=>c/weight)
}
let worst=0,checked=0
try{
  const r=6378136.6
  assert.equal(api._si_plume_sun(0,r,44000,-.145,1),0)
  for(const distance of [.983,1,1.017])for(const h of [25000,43500,57000,70000,100000,405000]){
    const dip=Math.acos(r/(r+h))
    let prior=[0,0,0]
    for(const deg of [-3,-.26,-.21,-.14,-.08,0,.08,.12,.16,.2,.29,.42,.5,.65,.8,.95,1.2,1.6,2.5,3.5,5]){
      const el=-dip+deg*Math.PI/180
      const got=beam(r,h,el,distance),expected=reference(r,h,el,distance)
      assert.ok(got.every((v,i)=>v>=prior[i]-1e-10&&v<=1.0000001))
      assert.ok(got[0]>=got[1]&&got[1]>=got[2])
      const error=Math.max(...got.map((v,i)=>Math.abs(v-expected[i])))
      worst=Math.max(error,worst)
      assert.ok(error<.002,[h,deg,error,got,expected].join(' '))
      prior=got
      checked++
    }
  }
  console.log('Checked',checked,'solar elevations against numerical slant columns. Max abs RGB error',worst)
}finally{api._si_plume_free(handle)}
