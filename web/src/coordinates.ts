import * as T from 'three/webgpu'
import type { Quat,V3,Snapshot } from './pilot'
import { local } from './assembly'
const xAxis=new T.Vector3(1,0,0), zAxis=new T.Vector3(0,0,1)
const basis=new T.Quaternion().setFromAxisAngle(xAxis,-Math.PI/2)
const inverse=basis.clone().invert()
const q=([w,x,y,z]:Quat)=>new T.Quaternion(x,y,z,w)
export const inertial=(v:V3)=>new T.Vector3(...v)
export const toThree=(v:V3)=>local(v)
export const rotation=(v:Quat)=>basis.clone().multiply(q(v)).multiply(inverse)
export const planetSpin=(s:Snapshot)=>new T.Quaternion().setFromAxisAngle(zAxis,s.rotation)

export class Frame {
  // Translate in JS binary64 space before converting meshes to GPU matrices.
  // The primary centre of mass is at the origin even after the tower recedes.
  readonly toLocal:T.Quaternion
  readonly centre:T.Vector3
  readonly ground:T.Vector3
  readonly rail:T.Quaternion
  readonly planet:T.Quaternion
  readonly ship:T.Quaternion
  readonly light:T.Vector3
  readonly up:T.Vector3
  constructor(public s:Snapshot) {
    this.toLocal=basis.clone().multiply(q(s.site).invert())
    this.centre=inertial(s.r)
    this.ground=this.point(s.origin)
    this.rail=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),s.railYaw)
    this.planet=this.toLocal.clone().multiply(planetSpin(s)).multiply(inverse)
    this.ship=this.orientation(s.q)
    this.light=this.vector(s.sun)
    this.up=this.vector(s.r).normalize()
  }
  // The access route, pedestal and fixed lenses share the rotated rail
  // datum. Geography, sky, wind and inertial body transforms stay in ENU.
  padPoint(p:T.Vector3){ return p.clone().applyQuaternion(this.rail).add(this.ground) }
  point(p:V3) { return inertial(p).sub(this.centre).applyQuaternion(this.toLocal) }
  vector(p:V3) { return inertial(p).applyQuaternion(this.toLocal) }
  orientation(quat:Quat){return this.toLocal.clone().multiply(q(quat)).multiply(inverse)}
  shipPoint(p:V3){ return local(p).sub(local(this.s.com)).applyQuaternion(this.ship) }
  projectCamera(position:T.Vector3) {
    return this.vector(this.s.r).add(position).divideScalar(this.s.radius)
  }
}
