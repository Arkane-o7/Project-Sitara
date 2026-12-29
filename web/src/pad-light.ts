import * as T from 'three/webgpu'
import {abs,exp,length,uv} from 'three/tsl'

// Find the six banks on each lightning mast from the actual glass. Each
// row pair spans <2 m, with ~10 m pitch. No duplicate mounting coordinates.
export function towerLight(towers:T.Object3D) {
  const groups=new Map<string,T.Box3>()
  const point=new T.Vector3()
  towers.traverse(o=>{
    if(!(o instanceof T.Mesh)||o.material.name!=='finish.flood')return
    const pos=o.geometry.getAttribute('position')
    o.updateMatrix()
    for(let i=0;i<pos.count;i++){
      point.fromBufferAttribute(pos,i).applyMatrix4(o.matrix)
      const k=[Math.sign(point.x),Math.sign(point.z),Math.floor(point.y/10)].join('/')
      if(!groups.has(k))groups.set(k,new T.Box3())
      groups.get(k)!.expandByPoint(point)
    }
  })
  if(groups.size!==24)throw Error('Check the Second Pad lighting banks')
  const banks=[...groups.values()].map(box=>box.getCenter(new T.Vector3()))
  const material=new T.MeshBasicNodeMaterial({blending:T.AdditiveBlending,
    transparent:true,depthWrite:false,color:0xcbe9ff,side:T.DoubleSide,forceSinglePass:true})
  // Scattered light around a bank, depth-tested against the truss and
  // vehicle. The actual small emitters still supply the highlight centres.
  const p=abs(uv().sub(.5).mul(2))
  const r=length(p)
  material.opacityNode=exp(r.mul(-6)).mul(.49).add(exp(r.mul(-32)).mul(2))
    .add(exp(p.y.mul(-85).sub(p.x.mul(4))).mul(.24)).mul(r.oneMinus().max(0))
  const haze=new T.InstancedMesh(new T.PlaneGeometry(19,19),material,banks.length)
  haze.instanceMatrix.setUsage(T.DynamicDrawUsage)
  haze.frustumCulled=false
  haze.renderOrder=2
  haze.raycast=()=>{} // Scattered light cannot block a camera sightline.
  towers.add(haze)
  const transform=new T.Matrix4(),size=new T.Vector3()
  const orientation=new T.Quaternion(),observer=new T.Vector3()
  return (camera:T.Camera,siteCosine:number,range:number)=>{
    const power=(1-T.MathUtils.smoothstep(siteCosine,-.13,.02))*
      (1-T.MathUtils.smoothstep(range,2350,3900))
    haze.visible=power>0
    if(!haze.visible)return
    towers.updateWorldMatrix(true,false)
    observer.copy(camera.position).applyMatrix4(transform.copy(towers.matrixWorld).invert())
    towers.getWorldQuaternion(orientation).invert().multiply(camera.quaternion)
    haze.count=0
    for(const bank of banks){
      const distance=observer.distanceTo(bank)
      const facing=(bank.z-observer.z)*Math.sign(bank.z)/Math.max(.01,distance)
      const factor=T.MathUtils.smoothstep(facing,0,.64)*T.MathUtils.smoothstep(distance,6,35)
      if(!factor)continue
      size.setScalar(Math.sqrt(factor*power))
      haze.setMatrixAt(haze.count++,transform.compose(bank,orientation,size))
    }
    haze.instanceMatrix.needsUpdate=true
  }
}
