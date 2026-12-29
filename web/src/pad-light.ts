import * as T from 'three/webgpu'
import {abs,attribute,dot,exp,length,uv} from 'three/tsl'

// Find the six banks on each lightning mast from the actual glass. Each
// row pair spans <2 m, with ~10 m pitch. No duplicate mounting coordinates.
export function towerLight(towers:T.Object3D,low:boolean) {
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
  const scatter=illuminatedAir(towers,banks,low)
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
  return (camera:T.Camera,siteCosine:number,range:number,extinction:number)=>{
    const power=(1-T.MathUtils.smoothstep(siteCosine,-.13,.02))*
      (1-T.MathUtils.smoothstep(range,2350,3900))
    scatter.visible=power>0
    haze.visible=power>0
    if(!haze.visible)return
    towers.updateWorldMatrix(true,false)
    observer.copy(camera.position).applyMatrix4(transform.copy(towers.matrixWorld).invert())
    towers.getWorldQuaternion(orientation).invert().multiply(camera.quaternion)
    scatter.update(observer,orientation,power,extinction)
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

// Sample a widening shaft in pad space. Each depth-tested slice adds a
// small path length of scattered light. Trusses, the moving stack and arm
// can hide portions of the beam independently of the lamp's surface halo.
function illuminatedAir(towers:T.Object3D,banks:T.Vector3[],low:boolean){
  const slices=low?7:13,count=banks.length*slices
  const density=new T.InstancedBufferAttribute(new Float32Array(count),1).setUsage(T.DynamicDrawUsage)
  const geom=new T.PlaneGeometry()
  geom.setAttribute('mist',density)
  const mat=new T.MeshBasicNodeMaterial({color:0xc2ddff,transparent:true,depthWrite:false,
    blending:T.AdditiveBlending,side:T.DoubleSide,forceSinglePass:true,fog:false})
  const v=uv().sub(.5).mul(2)
  const radius2=dot(v,v)
  mat.opacityNode=exp(radius2.mul(-3.6)).mul(radius2.oneMinus().max(0)).mul(attribute<'float'>('mist','float'))
  const mesh=new T.InstancedMesh(geom,mat,count)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.frustumCulled=false
  mesh.renderOrder=1
  mesh.raycast=()=>{}
  towers.add(mesh)
  const cones=banks.map(origin=>{
    // The authored lamp faces point into the yard. A modest inward aim
    // is illustrative. Terminate short of the centreline.
    const axis=new T.Vector3(-origin.x,-.14*origin.y,-origin.z).normalize()
    return Array.from({length:slices},(_,j)=>{
      const a=j/slices,b=(j+1)/slices
      const start=1+47*a*(.48+.52*a),end=1+47*b*(.48+.52*b),d=(start+end)*.5
      const radius=3.1+.32*d
      return {axis,centre:origin.clone().addScaledVector(axis,d),width:radius*2,
        weight:(end-start)*.048/(radius*radius)*(1-T.MathUtils.smoothstep(d,25,49))}
    })
  }).flat()
  const matrix=new T.Matrix4(),scale=new T.Vector3(),sight=new T.Vector3()
  return {
    set visible(v:boolean){mesh.visible=v},
    update(eye:T.Vector3,rotation:T.Quaternion,power:number,extinction:number){
      const haze=power*(1+Math.min(1.5,extinction*840))
      mesh.count=0
      for(const s of cones){
        sight.copy(eye).sub(s.centre)
        const range=sight.length(),through=T.MathUtils.smoothstep(range,s.width*.48,s.width*1.12)
        if(!through)continue
        const mu=sight.multiplyScalar(1/range).dot(s.axis)
        const intensity=haze*s.weight*through*(.38+.49/(1.19-.96*mu)**1.5)
        if(intensity<.000035)continue
        density.setX(mesh.count,intensity)
        scale.setScalar(s.width)
        mesh.setMatrixAt(mesh.count++,matrix.compose(s.centre,rotation,scale))
      }
      density.needsUpdate=true
      mesh.instanceMatrix.needsUpdate=true
    }
  }
}
