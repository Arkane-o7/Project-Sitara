// The pre-orbit map must show a coast arc even at small angular distances.
import assert from 'node:assert/strict'
import {conic} from '../src/workshop/conic.ts'

const radius=6371000,mu=3.986004418e14
const orbit=(height,radial,along)=>conic({mu,radius,r:[radius+height,0,0],v:[radial,along,0]})
const near=(a,b,t=.0001)=>assert.ok(Math.abs(a-b)<t,[a,b].join(' vs '))
const range=v=>Math.hypot(...v)
const rise=orbit(5000,410,450)
assert.ok(rise.points.length>30,'a small flight must resolve a continuous coast line')
near(range(rise.points.at(-1)),radius)
assert.ok(rise.surface&&rise.highAhead)
assert.ok(range(rise.apo)>radius+13000)
assert.ok(!orbit(5000,-133,450).highAhead)
for(const [height,vertical,horizontal] of [[12,-20,540],[34,12,420],[5000,410,455],[73000,-150,1490],[72000,1400,3600],[320000,-200,7600]]){
  const result=orbit(height,vertical,horizontal)
  assert.ok(result.surface)
  near(range(result.points[0]),radius+height)
  near(range(result.points.at(-1)),radius)
  assert.ok(result.points.every(p=>range(p)>=radius-1e-5))
  // A separate time-domain two-body integration, velocity Verlet.
  const r=[radius+height,0],v=[vertical,horizontal]
  const accel=()=>r.map(q=>-mu*q/range(r)**3)
  let a=accel()
  const dt=.05
  for(let i=0;i<120000&&range(r)>radius;i++){
    const old=[...r],high=range(r)-radius
    for(let k=0;k<2;k++)r[k]+=dt*(v[k]+.5*dt*a[k])
    const b=accel()
    for(let k=0;k<2;k++)v[k]+=.5*dt*(a[k]+b[k])
    a=b
    if(range(r)<=radius){
      const f=high/(high+radius-range(r))
      const [x,y]=old.map((q,k)=>q+f*(r[k]-q))
      const err=Math.hypot(x-result.surface[0],y-result.surface[1])
      assert.ok(err<.25,'integrated miss '+err)
      console.log('height',height,'velocity',vertical,horizontal,'miss',err.toFixed(4),'m')
    }
  }
  assert.ok(range(r)<=radius)
}
const circle=orbit(350000,0,Math.sqrt(mu/(radius+350000)))
assert.equal(circle.surface,null)
assert.equal(circle.points.length,361)
near(range(circle.points[120]),radius+350000)
assert.equal(circle.peri,null)
const escape=orbit(200000,1000,12000)
assert.equal(escape.surface,null)
assert.equal(escape.apo,null)
near(range(escape.points.at(-1)),radius*300,.001)
const radial=orbit(1000,-100,0)
assert.ok(radial.points.flat().every(Number.isFinite))
near(range(radial.points.at(-1)),radius)
near(range(radial.normal),1)
near(radial.normal[0],0)
console.log('circle, escape and vertical cases passed')
