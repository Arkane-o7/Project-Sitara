// Numerical transformations of the native table and the real web lights.
import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {Vector3,HemisphereLight} from 'three/webgpu'
import {buildBay,makeBanks} from '../src/hall.ts'

const data=JSON.parse(await readFile(process.argv[2],'utf8'))
const lib=process.argv.includes('--effects')?await (await import('../../build/wasm/effects.mjs')).default():null
let verified=0
function near(a,b){
  assert.ok(Number.isFinite(a)&&Math.abs(a-b)<1e-8,[a,b].join(' '))
}
const enu=([e,n,u])=>new Vector3(e,u,-n)
const black=new HemisphereLight()
const pad=new Vector3()
for(const low of [0,1]){
  const rows=data.tables[low]
  const {group,banks,apply}=makeBanks(Float64Array.from(rows.flat()),!!low)
  assert.equal(banks.filter(b=>b.lamp.castShadow).length,low?0:1)
  if(lib){
    const start=lib._si_hall_lights(low)>>3
    assert.equal(lib._si_hall_count(low),rows.length)
    for(const [i,v] of rows.flat().entries())near(lib.HEAPF64[start+i],v)
  }
  const actual=lib?buildBay(lib,!!low):null
  for(const s of [...data.frames,...data.frames.toReversed()]){
    const {eye,range,fade,gate,cover,origin,fill}=s
    pad.copy(enu(origin))
    if(actual){
      black.intensity=1
      actual.cover(pad,enu(eye).add(pad),gate,black)
      near(black.intensity,1+(110/125-1)*cover)
      near(actual.padFill(range),fill)
      assert.equal(actual.group.visible,fade>0)
    }
    group.position.copy(pad)
    apply(fade)
    group.updateMatrixWorld(true)
    assert.equal(group.visible,fade>0)
    for(const [i,{lamp}] of banks.entries()){
      const row=rows[i]
      near(lamp.getWorldPosition(new Vector3()).distanceTo(enu(row).add(pad)),0)
      near(lamp.target.getWorldPosition(new Vector3()).distanceTo(enu(row.slice(3)).add(pad)),0)
      near(lamp.intensity,row[6]*fade/125)
      near(lamp.angle*180/Math.PI,row[9])
      near(lamp.angle*(1-lamp.penumbra)*180/Math.PI,row[8])
      near(lamp.distance,row[7])
      assert.equal(lamp.decay,2)
      verified++
    }
  }
}
console.log(verified,'bank transforms, cones and fade levels including reverse order.',lib?'Wasm and native agree.':'Native table, web lamps.')
