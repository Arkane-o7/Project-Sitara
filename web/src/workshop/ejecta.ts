import * as T from 'three/webgpu'
import {sequence} from './regolith'
import type {State} from './vehicle'

// Low, radial ejecta sheet. X52 constrains the angle, not the density,
// velocity or onset height. Dropping thrust stops new emission. Animation
// follows the simulation clock, so it freezes for a still or a pause.
export function ejecta(low:boolean){
  const n=low?148:390
  const random=sequence(24838)
  const material=new T.MeshBasicMaterial({color:0xe1d6bf,transparent:true,side:T.DoubleSide,
    vertexColors:true,depthWrite:false,forceSinglePass:true})
  const geometry=new T.BufferGeometry()
  const vertices=new T.BufferAttribute(new Float32Array(n*12),3).setUsage(T.DynamicDrawUsage)
  const colors=new T.BufferAttribute(new Float32Array(n*16),4).setUsage(T.DynamicDrawUsage)
  const ids:number[]=[]
  const motes=Array.from({length:n},(_,i)=>{
    const a=i*4
    ids.push(a,a+1,a+2,a+2,a+1,a+3)
    const angle=random()*Math.PI*2
    return {dx:Math.sin(angle),dz:Math.cos(angle),width:.012+random()*.075,
      drift:.0175+random()*.0349,speed:12+random()*19,offset:random(),shade:.62+random()*.38}
  })
  geometry.setIndex(ids)
  geometry.setAttribute('position',vertices)
  geometry.setAttribute('color',colors)
  const mesh=new T.Mesh(geometry,material)
  mesh.frustumCulled=false
  mesh.renderOrder=2
  let power=0
  function move(s:State,body:T.Vector3,y:number,normal:T.Vector3){
    const d=s.landing!
    const near=1-T.MathUtils.smoothstep(d.clearance,0,24)
    const night=T.MathUtils.smoothstep(d.sunElevation,-6,6)
    power=near*night*Math.sqrt(s.throttle)*Math.max(0,Math.cos(d.tilt*Math.PI/180))
    mesh.visible=power>.005
    if(!mesh.visible)return
    const origin=.52+Math.max(0,d.clearance)*.17
    const time=(s.tick-d.release)*.05
    mesh.position.set(body.x,y+.047,body.z)
    mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),normal)
    material.opacity=power*(low?.34:.21)
    for(let i=0;i<n;i++){
      const {dx,dz,drift,speed,offset,width,shade}=motes[i]
      const flight=Math.min(25/speed,2*speed*drift/d.gravity)
      const life=(time/flight+offset)%1
      const strength=Math.min(1,life*16)*(1-life)**1.7
      for(let p=0;p<4;p++){
        const tail=p<2
        const t=Math.max(0,life*flight-(tail?.119:0))
        const r=origin+speed*t
        const height=t*(speed*drift-.5*d.gravity*t)
        const span=(p%2?1:-1)*r*width
        vertices.setXYZ(i*4+p,dx*r+dz*span,height,dz*r-dx*span)
        colors.setXYZW(i*4+p,shade,shade,shade,tail?0:strength)
      }
    }
    vertices.needsUpdate=colors.needsUpdate=true
  }
  return {mesh,move,power:()=>power}
}
