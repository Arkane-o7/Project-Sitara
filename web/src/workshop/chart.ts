import * as T from 'three/webgpu'
import type {Fleet} from './fleet'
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
  const path=new T.BufferGeometry()
  const next=new T.BufferAttribute(new Float32Array(3*361),3)
  path.setAttribute('position',next)
  const forecast=new T.LineSegments(path,new T.LineBasicMaterial({color:0x79f9db}))
  forecast.frustumCulled=false
  group.add(forecast)
  const mask=new T.Mesh(new T.SphereGeometry(.9996,144,90),new T.MeshBasicMaterial({colorWrite:false}))
  mask.renderOrder=-2
  group.add(arc,mask)
  const marker=(color:number)=>{
    const m=new T.Mesh(new T.SphereGeometry(1,16,10),new T.MeshBasicMaterial({color}))
    group.add(m)
    return m
  }
  const current=marker(0xffffff),apo=marker(0x95dfff),peri=marker(0x91ebc0)
  const cutoff=marker(0x79f9db)
  const contacts:T.Mesh[]=[]
  let fleet:Fleet|undefined
  const display=(value?:Fleet)=>{fleet=value}
  const traffic=()=>contacts.filter(m=>m.visible).length
  function position(s:State,local:T.Quaternion,camera:T.PerspectiveCamera,azimuth:number,elevation:number,dolly:number,future?:State){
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
    let visible=0
    if(fleet)for(const track of fleet.ships){
      if(track.phase!=='flying'||track.id===fleet.active)continue
      const point=contacts[visible]??(contacts[visible]=marker(0xd8a5ff))
      set(point,track.r)
      point.scale.setScalar(.015*dolly/4)
      visible++
    }
    for(const point of contacts.slice(visible))point.visible=false
    let k=0
    for(const point of orbit.points){
      const p=project(point)
      buf.setXYZ(k++,p.x,p.y,p.z)
    }
    curve.setDrawRange(0,k)
    buf.needsUpdate=true
    forecast.visible=cutoff.visible=!!future
    if(future){
      let count=0
      for(const point of conic(future).points){
        const p=project(point)
        next.setXYZ(count++,p.x,p.y,p.z)
      }
      path.setDrawRange(0,count-count%2)
      next.needsUpdate=true
      cutoff.position.copy(project(future.r))
      cutoff.scale.setScalar(.015*dolly/4)
    }
  }
  return {group,position,display,traffic}
}
