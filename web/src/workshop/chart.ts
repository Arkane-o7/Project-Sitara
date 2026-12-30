import * as T from 'three/webgpu'
import type {State} from './vehicle'
import type {V3} from '../pilot'
import {conic} from './conic'

export function flightChart(){
  const group=new T.Scene()
  const curve=new T.BufferGeometry()
  const buf=new T.BufferAttribute(new Float32Array(3*361),3)
  curve.setAttribute('position',buf)
  const arc=new T.Line(curve,new T.LineBasicMaterial({color:0xffc382,transparent:true,opacity:.92}))
  arc.frustumCulled=false
  const mask=new T.Mesh(new T.SphereGeometry(.9996,144,90),new T.MeshBasicMaterial({colorWrite:false}))
  mask.renderOrder=-2
  group.add(arc,mask)
  const marker=(color:number)=>{
    const m=new T.Mesh(new T.SphereGeometry(1,16,10),new T.MeshBasicMaterial({color}))
    group.add(m)
    return m
  }
  const current=marker(0xffffff),apo=marker(0x95dfff),peri=marker(0x91ebc0)
  function position(s:State,local:T.Quaternion,camera:T.PerspectiveCamera,azimuth:number,elevation:number,dolly:number){
    const orbit=conic(s)
    const project=(v:V3)=>new T.Vector3(...v).multiplyScalar(1/s.radius).applyQuaternion(local)
    const radial=project(s.r).normalize(),normal=project(orbit.normal).normalize()
    const along=new T.Vector3().crossVectors(normal,radial).normalize()
    const eye=normal.clone().multiplyScalar(Math.cos(elevation)).addScaledVector(radial,Math.sin(elevation))
    eye.applyAxisAngle(along,azimuth)
    camera.up.copy(along)
    camera.position.copy(eye).multiplyScalar(dolly)
    camera.lookAt(0,0,0)
    current.position.copy(project(s.r))
    current.scale.setScalar(.018*dolly/4)
    function set(m:T.Mesh,p:V3|null){
      m.visible=p!==null&&Math.hypot(...p)>s.radius
      if(p)m.position.copy(project(p))
      m.scale.setScalar(.011*dolly/4)
    }
    set(apo,orbit.apo)
    set(peri,orbit.peri)
    let k=0
    for(const point of orbit.points){
      const p=project(point)
      buf.setXYZ(k++,p.x,p.y,p.z)
    }
    curve.setDrawRange(0,k)
    buf.needsUpdate=true
  }
  return {group,position}
}
