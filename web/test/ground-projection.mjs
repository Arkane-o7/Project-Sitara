// Run the player optics in memory. Build an independent stack basis from the
// recorded inertial and site quaternions and check the vehicle-local angles.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Vector3,Quaternion,PerspectiveCamera} from 'three'
import {placeWorkLens} from '../src/ground-optics.ts'

const local=([x,y,z])=>new Vector3(x,z,-y)
const quaternion=([w,x,y,z])=>new Quaternion(x,y,z,w)
const model=JSON.parse(readFileSync(process.argv[2],'utf8'))
const c=new PerspectiveCamera()
let count=0
for(const s of Object.values(model)){
  if(!s.yard?.live)continue
  const body=quaternion(s.site).invert().multiply(quaternion(s.q))
  const q=new Quaternion(body.x,body.z,-body.y,body.w)
  const axis=new Vector3(0,1,0)
  assert.ok(q.angleTo(new Quaternion().setFromAxisAngle(axis,s.yard.yaw))<1e-6)
  const frame={ship:q,shipPoint:p=>local(p).sub(local(s.com)).applyQuaternion(q)}
  for(const v of s.yard.views)for(const aspect of [21/9,16/9,4/3,390/844,320/568]){
    c.aspect=aspect
    const point=p=>new Vector3(...p).sub(new Vector3(...s.com)).applyQuaternion(body)
    placeWorkLens(c,frame,v,0,0,1)
    c.updateProjectionMatrix()
    c.updateMatrixWorld()
    assert.ok(c.position.distanceTo(local(point(v.eye).toArray()))<1e-8)
    const aim=local(point(v.aim).toArray())
    assert.ok(c.getWorldDirection(new Vector3()).angleTo(aim.clone().sub(c.position))<1e-6)
    const screen=aim.project(c)
    assert.ok(Math.abs(screen.x)<.19&&Math.abs(screen.y)<.20&&Math.abs(screen.z)<1)
    const horizontal=360/Math.PI*Math.atan(aspect*Math.tan(Math.PI*c.fov/360))
    assert.ok(c.fov>=12&&c.fov<=99&&horizontal<155)
    const eye=c.position.clone(),heading=c.quaternion.clone(),fov=c.fov
    placeWorkLens(c,frame,v,.22,-.12,.62)
    assert.ok(c.position.distanceTo(eye)<1e-9)
    assert.ok(c.quaternion.angleTo(heading)>.19)
    assert.ok(c.fov<fov)
    count++
  }
}
console.log(count,'virtual cameras across five aspect ratios, position, framing, pan, tilt and optical zoom passed.')
