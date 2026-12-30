import * as T from 'three/webgpu'
import {ejecta} from './ejecta'
import {regolith,sequence} from './regolith'
import {loadHeights} from './landing-heights'
import type {State} from './vehicle'

const rad=Math.PI/180,moon=1737400,scale=moon*rad
const localUp=new T.Vector3(0,1,0)

// A moving tangent frame. All long subtractions stay in doubles. Heights
// and the moving lunar pole follow the worker, even during time warp.
export async function landingGround(low:boolean){
  const elevation=await loadHeights()
  const root=new T.Group()
  const dust=ejecta(low)
  root.add(dust.mesh)
  const fixedSlope=new T.Vector3()
  const n=low?112:202
  const mesh=new T.PlaneGeometry(1,1,n,n)
  const pos=mesh.getAttribute('position') as T.BufferAttribute,uv=mesh.getAttribute('uv') as T.BufferAttribute
  pos.setUsage(T.DynamicDrawUsage)
  uv.setUsage(T.DynamicDrawUsage)
  const ground=new T.Mesh(mesh,regolith(low))
  ground.receiveShadow=!low
  ground.frustumCulled=false
  root.add(ground)
  const origin=new T.Vector3(),east=new T.Vector3(),south=new T.Vector3()
  const anchor=new T.Vector3(),up=new T.Vector3(),point=new T.Vector3()
  const fixed=new T.Quaternion(),world=new T.Quaternion()
  const basis=new T.Matrix4()
  const count=low?380:1420
  const chips=new T.IcosahedronGeometry(1,0)
  const vertex=chips.getAttribute('position')
  for(let k=0;k<vertex.count;k++){
    const x=vertex.getX(k),y=vertex.getY(k),z=vertex.getZ(k)
    const m=1+.22*Math.sin(7*x+12*y+9*z)
    vertex.setXYZ(k,x*m,y*m,z*m)
  }
  chips.computeVertexNormals()
  const stones=new T.InstancedMesh(chips,new T.MeshStandardMaterial({roughness:.96,flatShading:true}),count)
  stones.castShadow=stones.receiveShadow=!low
  stones.frustumCulled=false
  root.add(stones)
  const stamp=document.createElement('canvas')
  stamp.width=stamp.height=128
  const g=stamp.getContext('2d')!
  const falloff=g.createRadialGradient(64,64,0,64,64,64)
  falloff.addColorStop(0,'#000000ff')
  falloff.addColorStop(.51,'#000000bc')
  falloff.addColorStop(.76,'#0000005e')
  falloff.addColorStop(1,'#00000000')
  g.fillStyle=falloff
  g.fillRect(0,0,128,128)
  const dim=new T.MeshBasicMaterial({map:new T.CanvasTexture(stamp),transparent:true,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-4})
  const shade=new T.Mesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),dim)
  shade.renderOrder=1
  root.add(shade)
  let lon=0,lat=0,reference=0,extent=0,height=0,shift=0
  let px=0,pz=0
  const coords=new Float64Array(n+1)
  const project=(x:number,z:number)=>{
    point.copy(origin).multiplyScalar(moon).addScaledVector(east,x).addScaledVector(south,z)
    const r=point.length()
    const a=Math.atan2(-point.z,point.x)/rad,b=Math.asin(point.y/r)/rad
    const h=elevation(a,b)
    return (moon+h)*moon/r-moon-reference
  }
  function scatter(){
    const obj=new T.Object3D(),color=new T.Color()
    const size=21
    const tileX=Math.floor(px/size),tileZ=Math.floor(pz/size)
    let k=0
    for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){
      const a=tileX+dx,b=tileZ+dz
      const rand=sequence(Math.imul(a,42589)^Math.imul(b,35759))
      for(let i=0;i<Math.floor(count/9);i++){
        const x=(a+rand())*size-px,z=(b+rand())*size-pz
        const r=.016+rand()**6*.17
        obj.position.set(x,project(x,z)-r*.12,z)
        obj.scale.set(r*(.6+rand()*.8),r*(.27+rand()*.51),r)
        obj.rotation.set(rand()*.43,rand()*6.28,rand()*.36)
        obj.updateMatrix()
        stones.setMatrixAt(k,obj.matrix)
        stones.setColorAt(k++,color.set(0x98938c).multiplyScalar(.16+rand()*.57))
      }
    }
    stones.count=k
    stones.instanceMatrix.needsUpdate=true
    if(stones.instanceColor)stones.instanceColor.needsUpdate=true
  }
  // Increasing sample spacing toward the horizon prevents a near/far
  // seam. Work stays bounded regardless of the distance to the limb.
  function refresh(depth:number){
    lon=Math.atan2(-up.z,up.x)/rad
    lat=Math.asin(up.y)/rad
    reference=elevation(lon,lat)
    origin.copy(up)
    east.set(-Math.sin(lon*rad),0,-Math.cos(lon*rad))
    south.crossVectors(east,origin)
    fixed.setFromRotationMatrix(basis.makeBasis(east,origin,south))
    anchor.copy(origin).multiplyScalar(moon+reference)
    extent=Math.max(24,depth*.68)
    const reach=Math.max(90000,Math.sqrt(2*moon*Math.max(1,depth))*1.6)
    const grow=Math.asinh(reach/extent)
    for(let k=0;k<=n;k++)coords[k]=extent*Math.sinh((k*2/n-1)*grow)
    // Local metre UVs keep the fine layer below a centimetre of roundoff.
    // Keep the origin and east scale fixed across the detailed site.
    const west=Math.abs(lon+58)<5&&Math.abs(lat+6.5)<2
    const pole=west?-6.625:Math.round(lat)
    px=scale*(lon-(west?-57.5:Math.round(lon)))*Math.cos(pole*rad)
    pz=scale*(pole-lat)
    for(let j=0,k=0;j<=n;j++)for(let i=0;i<=n;i++,k++){
      const x=coords[i],z=coords[j],y=project(x,z)
      pos.setXYZ(k,x,y,z)
      uv.setXY(k,x+px,-pz-z)
    }
    pos.needsUpdate=uv.needsUpdate=true
    mesh.computeVertexNormals()
    if(depth<900)scatter()
  }
  const relative=new T.Vector3(),body=new T.Vector3(),sun=new T.Vector3()
  const adjust=(v:T.Vector3)=>{
    relative.copy(v).sub(root.position).applyQuaternion(world)
    return project(relative.x,relative.z)-relative.y
  }
  function update(s:State,basis:T.Quaternion){
    const d=s.landing,j=s.journey
    root.visible=!!d&&!!j&&d.clearance<16500
    if(!root.visible||!d||!j)return
    const [w,x,y,z]=j.attitude
    const inertial=new T.Quaternion(x,y,z,w)
    up.set(...d.up).applyQuaternion(inertial.clone().invert()).normalize()
    const depth=d.clearance+d.foot
    height=elevation(d.longitude,d.latitude)
    if(!extent||origin.distanceTo(up)*moon>extent*.49||depth>extent*2.6||depth<extent*.77&&extent>24)
      refresh(depth)
    root.quaternion.copy(basis).multiply(inertial)
    root.position.copy(anchor).addScaledVector(up,-(moon+height+depth)).applyQuaternion(root.quaternion)
    root.quaternion.multiply(fixed)
    world.copy(root.quaternion).invert()
    stones.visible=depth<400
    body.copy(root.position).negate().applyQuaternion(world)
    shift=project(body.x,body.z)-body.y
    if(depth<28){
      const {x,z}=body
      fixedSlope.set(project(x-.5,z)-project(x+.5,z),1,project(x,z-.5)-project(x,z+.5)).normalize()
      dust.move(s,body,body.y+shift,fixedSlope)
    }else dust.mesh.visible=false
    shade.visible=depth<14
    if(shade.visible){
      sun.set(...s.sun).applyQuaternion(basis).applyQuaternion(world)
      const h=Math.max(0,depth-.9)
      const move=low?Math.min(24,h/Math.max(.14,sun.y)):0
      const x=body.x-sun.x*move,z=body.z-sun.z*move
      shade.position.set(x,project(x,z)+.014,z)
      const normal=new T.Vector3(project(x-.5,z)-project(x+.5,z),1,project(x,z-.5)-project(x,z+.5)).normalize()
      shade.quaternion.setFromUnitVectors(localUp,normal)
      shade.scale.setScalar(low?3.8+h*.06:3.4)
      dim.opacity=(low?.82:.45)*(1-T.MathUtils.smoothstep(h,0,low?13:3))
    }
  }
  return {root,update,adjust,stats:()=>root.visible?{height,clearance:-shift,triangles:n*n*2,
    rocks:stones.visible?stones.count:0,ejecta:dust.mesh.visible?dust.power():0}:undefined}
}
