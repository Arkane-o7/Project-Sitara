// Equal-area projected disc quadrature can be checked against a uniformly
// reflecting sphere. No client or Three renderer is needed for this test.
import assert from 'node:assert/strict'
import {discLight,readCoverage} from '../src/earthshine.ts'
const coverage=readCoverage(4,2,Uint8Array.from([0,50,150,200,10,60,160,210]))
assert.equal(coverage(.125,.75),0)
assert.equal(coverage(.875,.25),210/255)
assert.equal(coverage(0,.5),coverage(1,.5))
assert.ok(Math.abs(coverage(-.125,.25)-210/255)<1e-9)
const R=6378136.6
const source=(h,angle=0)=>({radius:R,r:[R+h,0,0],sun:[Math.cos(angle),Math.sin(angle),0],rotation:0})
const full=()=>1,clear=()=>0
for(const h of [1000,400000,800000]){
  const s=source(h),dark=discLight(source(h,Math.PI),full),bright=discLight(s,full)
  assert.equal(dark.flux,0)
  // High precision independent integral in polar angle from the sub-satellite point.
  const alpha=Math.acos(R/(R+h)),delta=alpha/50000
  let integral=0
  for(let i=0;i<50000;i++){
    const t=(i+.5)*delta,n=Math.cos(t),d=h*h+2*R*(R+h)*(1-n)
    integral+=2*n*R*R*Math.sin(t)*((R+h)*n-R)*(h+R*(1-n))/(d*d)*delta
  }
  assert.ok(Math.abs(bright.flux/integral-1)<.007,JSON.stringify({bright,integral}))
  assert.ok(discLight(s,clear).power<bright.power)
  assert.ok(discLight(source(h,Math.PI/2),full).power>0)
  console.log(h,bright.flux,integral,bright.power)
}
const p=source(405000,1.57),sample=discLight(p,coverage)
assert.deepEqual(discLight(p,coverage),sample)
p.rotation+=Math.PI*2
assert.ok(Math.abs(discLight(p,coverage).power-sample.power)<1e-8)
console.log('Orbit day, grazing, eclipse, wrap, altitude and cloud response passed.')
