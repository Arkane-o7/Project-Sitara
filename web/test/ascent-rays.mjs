// Independent necessary condition for a small-signal arrival. The flight
// model keeps a piecewise-linear emission history in rotating pad ENU.
// Bound propagation at 400 m/s, above its dry sound plus wind. A positive
// minimum rules out *every* point between successive knots too. Never use
// the converse to certify an arrival or claim real acoustic pressure.
import {Vector3,Quaternion} from 'three'
import assert from 'node:assert/strict'

export function rayBound(frame){
  const s=frame.state
  const [w,x,y,z]=s.site
  const [east,up,south]=frame.eye
  const receiver=new Vector3(...s.r).sub(new Vector3(...s.origin))
    .applyQuaternion(new Quaternion(x,y,z,w).invert())
    .add(new Vector3(east,-south,up))
  const p=s.soundPath
  assert.ok(p.length>=12&&p.length%6===0)
  assert.ok(s.windSetting>=0&&s.windSetting<=18)
  let minimum=Infinity,emission=null
  for(let i=0;i+6<p.length;i+=6){
    const delta=new Vector3(p[i+1],p[i+2],p[i+3]).multiplyScalar(.01).sub(receiver)
    const step=new Vector3(p[i+7]-p[i+1],p[i+8]-p[i+2],p[i+9]-p[i+3]).multiplyScalar(.01)
    const a=p[i]*.05,b=p[i+6]*.05
    assert.ok(a<=b&&b<=s.met+1e-6)
    const r=400*(s.met-a),dr=400*(b-a)
    // |delta + u step|² - (r - u dr)², u in [0,1].
    const A=step.lengthSq()-dr*dr,B=2*(delta.dot(step)+r*dr),C=delta.lengthSq()-r*r
    for(const u of [0,1,A>0?Math.min(1,Math.max(0,-.5*B/A)):0]){
      const v=(A*u+B)*u+C
      if(v<minimum){minimum=v;emission=a+(b-a)*u}
    }
  }
  const pose=frame.audio.pose
  assert.ok(Math.abs(pose[2]-s.met)<1e-5,'Listener and rendered frame must match')
  return {receiver:receiver.toArray(),knots:p.length/6,minimum,emission,primary:pose[17],secondary:pose[22],structure:pose[5],cabin:pose[4]}
}
