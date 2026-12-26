import * as T from 'three/webgpu'
import { local, type Assembly } from './assembly'
import type {Snapshot} from './pilot'
import {float, sin, vec3, uv, mix, uniform} from 'three/tsl'

// Reproducible illustrative volumes. Only active engine outlets emit light.
export function exhaust(model:Assembly,low:boolean) {
  const time=uniform(0)
  const ray=uv().y
  const shock=sin(ray.mul(55).add(time.mul(12))).mul(.06).add(.94)
  const beams:{jet:T.Mesh;index:number;radius:number;length:number}[]=[]
  for(const [index,id] of ['HS.1','HS.2','LC','CY','SM'].entries()) {
    const p=model.parts.get(id)!
    const solid=index<2
    const mat=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,
      blending:T.AdditiveBlending,forceSinglePass:true})
    const colour=solid?vec3(1,.21,.03):index===2?vec3(.86,.35,.08):vec3(.17,.33,.95)
    mat.colorNode=mix(colour,vec3(1,.86,.58),ray.pow(2)).mul(shock).mul(solid?2.6:1.4)
    mat.opacityNode=ray.pow(solid?1.9:2.4).mul(.96)
    const radius=[1.16,1.16,.65,1,.2][index],length=[28,28,15,17,1.6][index]
    for (const [name,socket] of Object.entries(p.sockets)) {
      if(!name.startsWith('nozzle'))continue
      const shape=new T.CylinderGeometry(1,solid?2.1:3.3,1,24,1,true)
      shape.translate(0,-.5,0)
      const jet=new T.Mesh(shape,mat)
      jet.position.copy(local(socket)).sub(local(p.pivot_enu))
      model.objects.get(id)!.add(jet)
      beams.push({jet,index,radius,length})
    }
  }

  const light=new T.PointLight(0xff7429,0,130,1.85)
  const generation=low?90:200
  let seed=181269
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const cloud=new T.PlaneGeometry(2,2)
  const material=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false})
  const centre=uv().mul(2).sub(1)
  const rad=centre.length()
  const warp=sin(centre.x.mul(13).add(centre.y.mul(9))).mul(sin(centre.y.mul(17))).mul(.06)
  material.opacityNode=float(1).sub(rad.add(warp)).clamp(0,1).pow(1.3).mul(.54)
  material.colorNode=mix(vec3(.107,.125,.144),vec3(.41,.45,.51),uv().y)
  const plume=new T.InstancedMesh(cloud,material,generation)
  plume.frustumCulled=false
  plume.renderOrder=4
  plume.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const seeds=Array.from({length:generation},()=>[random(),random(),random(),random(),random()])
  const tmp=new T.Object3D()
  function update(f:Snapshot,camera:T.Camera,pad:T.Vector3,wind:T.Vector3) {
    time.value=f.world%100
    const near=f.met>=0 && f.met<32 && !!(f.firing&3)
    plume.visible=near
    light.position.copy(pad).y+=Math.max(-2,f.altitude-30)
    light.intensity=near && f.met<10 ? 4300*Math.max(0,1-f.met/10):0
    for(const b of beams) {
      b.jet.visible=!!(f.firing & 1<<b.index)
      const width=b.radius*(1+.26*(1-Math.min(1,f.pressure/101325)))
      b.jet.scale.set(width,b.length*(.96+.04*Math.sin(24*f.world+b.index)),width)
    }
    if(!near)return
    let count=0
    for(const [start,volume,drift,lift,angle] of seeds) {
      const age=f.met-start*8
      if(age<0 || age>23)continue
      const spread=1+.86*Math.sqrt(age)
      const distance=(1-Math.exp(-age/2.7))*(20+38*volume)
      const offsetX=(angle>.5?1:-1)*distance
      tmp.position.copy(pad)
      tmp.position.x+=offsetX
      tmp.position.z+=(drift-.5)*spread*7
      tmp.position.y+=-2+age*(.88+1.2*lift)
      tmp.position.addScaledVector(wind,age*.66)
      tmp.quaternion.copy(camera.quaternion)
      tmp.rotateZ(angle*5+age*.084)
      tmp.scale.setScalar((2+5.4*spread*(volume+.35))*Math.min(1,(23-age)/6))
      tmp.updateMatrix()
      plume.setMatrixAt(count++,tmp.matrix)
    }
    plume.count=count
    plume.instanceMatrix.needsUpdate=true
  }
  return {plume,light,update}
}
