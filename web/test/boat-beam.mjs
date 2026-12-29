// G155 and G156 contain different photometric checks. Integrate the beam
// independently in solid angle to compare it to the output in G157.
import assert from 'node:assert/strict'
import {candela,aperture,rim,field,output} from '../src/boat-beam.ts'
const rad=Math.PI/180
function measured(x,y){
  const cosine=1/Math.sqrt(1+x*x+y*y)
  const w=Math.min(1,Math.max(0,(cosine-Math.cos(aperture))/(Math.cos(rim)-Math.cos(aperture))))
  return candela*field(x,y)*w*w*(3-2*w)
}
let flux=0
const n=384
for(let j=0;j<n;j++){
  const a=(j+.5)*(.5*Math.PI/n)
  for(let i=0;i<n;i++){
    const b=(i+.5)*(2*Math.PI/n)
    flux+=measured(Math.tan(a)*Math.cos(b),Math.tan(a)*Math.sin(b))*Math.sin(a)
  }
}
flux*=Math.PI**2/(n*n)
console.log('Integrated luminous flux',flux,'lm')
assert.ok(Math.abs(flux-1500)<20)
for(const [distance,width,centre,edge] of [[3,5.03,190,95],[6,10.1,47,24]]){
  const lux=measured(0,0)/distance**2
  const half=measured(width/(2*distance),0)/distance**2
  console.log(distance,'m',lux,half)
  assert.ok(Math.abs(lux-centre)<1.2&&Math.abs(edge-half)<1)
}
// Ten degrees down over a flat reference plane, read normal to the ray.
const sample=measured(0,Math.tan(10*rad-Math.atan2(2.5,40)))/(40**2+2.5**2)
assert.ok(Math.abs(sample-1)<.05)
console.log('Reference reach at 40 m',sample,'lx')
for(const [visible,seen,range,sine] of [[false,null,12,-.55],[false,40,12,-.55],[true,40,150,-.5],[true,40,12,.1]])
  assert.equal(output(visible,seen,100,range,sine),0)
assert.equal(output(true,40,40,25,-.4),0)
assert.ok(output(true,40,46,25,-.4)>0&&output(true,40,46,25,-.4)<1)
assert.equal(output(true,40,52,25,-.4),1)
