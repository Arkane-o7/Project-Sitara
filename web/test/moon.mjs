// Synthetic lighting geometry only. Browser captures exercise the real flight.
import {moonLight,moonRadius} from '../src/moon.ts'
import {Vector3} from 'three/webgpu'
import assert from 'node:assert/strict'

const radius=6378136.6, range=384400000
const source=moonLight()
const frame={s:{radius},vector:xyz=>new Vector3(...xyz)}
const lift=400000
function at({height=0,angle=90,phase=1,solar=-1,cloud=0}={}){
  const observer=new Vector3(0,1+height/radius,0)
  const a=angle*Math.PI/180
  frame.s.moon=[range*Math.cos(a),range*Math.sin(a)+radius+height,0]
  frame.s.moonLit=phase
  source.update(frame,observer,solar,height,cloud)
  const result=source.report()
  assert.ok(result.key>=0&&Number.isFinite(result.key))
  assert.ok(Math.abs(result.apparent-moonRadius/range)<1e-12)
  assert.ok(Math.abs(result.direction[1]-Math.sin(a))<1e-12)
  return result
}
const full=at(), half=at({phase:.5})
assert.equal(full.relative,1)
assert.ok(half.relative>.085&&half.relative<.10)
assert.ok(full.key>half.key&&half.key>at({cloud:1}).key)
assert.equal(at({solar:1}).key,0)
assert.equal(at({solar:Math.sin(-8.73*Math.PI/180)}).key,0)
assert.equal(at({angle:-1}).key,0)
assert.equal(at({angle:-21,height:lift}).key,0)
assert.ok(at({angle:-15,height:lift}).key>0)
assert.ok(at({angle:.13}).key>at({angle:0}).key&&at({angle:0}).key>at({angle:-.13}).key)
assert.ok(at({phase:.005}).key<at({phase:.02}).key)
assert.equal(at({phase:0}).key,0,'no direct light from the unilluminated face')
assert.deepEqual(at(),full)
console.log('Phase, day, launch dawn, cloud, limb, altitude and repeated reads passed.')
