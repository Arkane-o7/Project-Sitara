import * as T from 'three/webgpu'
import {abs,atan,float,materialColor,materialRoughness,mix,positionLocal,renderGroup,
  smoothstep,texture,uniform,vec2,vec3} from 'three/tsl'
import type {Assembly} from './assembly'
import type {Snapshot} from './pilot'

// Fixings are indexed to the original engineering model (vehicle.py).
// The recess and washer profile are illustrative. The imported bolt
// head, retention band and interface datum stay in place.
const bands={
  'HS.1':[[.68,1.996,60],[20.976,1.61,60]],
  'HS.2':[[.68,1.996,60],[20.976,1.61,60]],
  LC:[6.67,7.31,9.93,12.53,15.3,17.7,18.69,22.31,23.32].map(z=>[z+.053,2.018,48]),
  CY:[23.52,24.19,25.97,27.19,31.58,33.02,33.83].map(z=>[z+.023,2.032,36])
}
export function motorFinish(model:Assembly,grain:T.Texture,low:boolean){
  const frost=uniform(0).setGroup(renderGroup)
  const ring=new T.RingGeometry(.019,.034,10)
  const oxide=new T.MeshStandardMaterial({color:0x595448,metalness:.67,roughness:.52})
  oxide.name='Recess · illustrative'
  const items:{obj:T.InstancedMesh;centre:T.Vector3}[]=[]
  const radial=new T.Vector3(),zAxis=new T.Vector3(0,0,1)
  const dummy=new T.Object3D()
  const polar=atan(positionLocal.x,positionLocal.z).mul(.5/Math.PI)
  for(const [id,rows] of Object.entries(bands)){
    const part=model.objects.get(id)!
    const base=model.parts.get(id)!.pivot_enu[2]
    const height=positionLocal.y.add(base)
    const cold=id==='CY'
    const joints=id.startsWith('HS')?[2.53,6.64,10.18,18.69,20.97,22.51]:rows.map(r=>r[0])
    let distance:T.Node<'float'>=float(99)
    for(const y of joints)distance=distance.min(abs(height.sub(y)))
    const stain=texture(grain,vec2(polar.mul(7),height.mul(.127)))
    const enamel=texture(grain,vec2(polar.mul(3),height.mul(.27)))
    const seam=smoothstep(.025,.123,distance).oneMinus()
    const run=smoothstep(.13,.82,distance).oneMinus().mul(stain.r.add(stain.b.mul(.46)))
    const wear=seam.mul(.23).add(run.mul(.153)).add(enamel.g.sub(.5).mul(.104))
    const rime=stain.r.mul(.49).add(enamel.r.mul(.54)).add(stain.b.mul(.15))
    const ice=smoothstep(.36,.74,rime).mul(frost)
    part.traverse(o=>{
      if(!(o instanceof T.Mesh)||!(o.material instanceof T.MeshStandardMaterial))return
      if(!['shell','crown','skirt','housing'].includes(o.userData.surface))return
      const src=o.material
      if(!['finish.ceramic','finish.frost','finish.chalk'].includes(src.name))return
      const paint=new T.MeshStandardNodeMaterial()
      T.MeshStandardMaterial.prototype.copy.call(paint,src)
      paint.name=src.name
      const coat=materialColor.rgb.mul(vec3(.995,.985,.969).sub(vec3(.63,.76,.87).mul(wear)))
      const rough=materialRoughness.add(enamel.r.sub(.46).mul(.24)).add(wear.mul(.25)).clamp(.22,.9)
      paint.colorNode=cold?mix(coat,vec3(.85,.911,.966),ice):coat
      paint.roughnessNode=cold?mix(rough,float(.84),ice):rough
      o.material=paint
    })
    if(low)continue
    const obj=new T.InstancedMesh(ring,oxide,rows.reduce((n,r)=>n+r[2],0))
    obj.name=id+' · band seats'
    obj.userData={part:id,surface:'fixings'}
    obj.receiveShadow=true
    let n=0
    for(const [z,r,count] of rows)for(let j=0;j<count;j++){
      const a=j*2*Math.PI/count
      radial.set(Math.cos(a),0,-Math.sin(a))
      dummy.position.copy(radial).multiplyScalar(r+.002)
      dummy.position.y=z-base
      dummy.quaternion.setFromUnitVectors(zAxis,radial)
      dummy.updateMatrix()
      obj.setMatrixAt(n++,dummy.matrix)
    }
    obj.computeBoundingSphere()
    part.add(obj)
    items.push({obj,centre:obj.boundingSphere!.center.clone()})
  }
  const point=new T.Vector3()
  return (s:Snapshot,camera:T.PerspectiveCamera)=>{
    const fill=s.yard?T.MathUtils.smoothstep(s.yard.delivered,0,6000):1
    frost.value=fill*(1-T.MathUtils.smoothstep(s.met,5,102))
    for(const {obj,centre} of items){
      const body=obj.parent!
      point.copy(centre).applyQuaternion(body.quaternion).add(body.position)
      obj.visible=body.visible&&camera.position.distanceTo(point)*Math.tan(camera.fov*Math.PI/360)<42
    }
  }
}
