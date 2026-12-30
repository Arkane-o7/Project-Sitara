import * as T from 'three/webgpu'
import type {BodyPose,Snapshot} from './pilot'

// A fitted animation on the original suit. Joint centres come from
// transfer_crew.arm and the physical rail from cabin.py. Coordinates use
// the garment frame (metres, Z forward) until we write the glTF buffers.
type V=T.Vector3
type Q=T.Quaternion
type Tube={material:string;points:V[];radii:number[]}
type Section={centre:V;axis:V;radius:number;material:string}
type Binding={mesh:T.Mesh;rest:T.BufferGeometry;skin:T.BufferGeometry;indices:number[][]}
type Station={offset:V;rotation:Q}
type Motion=NonNullable<Snapshot['mobility']>
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const ease=T.MathUtils.smoothstep
const along=(points:V[],j:number)=>points[Math.min(points.length-1,j+1)].clone()
  .sub(points[Math.max(0,j-1)]).normalize()

// Preserve the rings and gussets of each individual finger. Identify
// sections by their plane and radius, independent of the vertex order or
// triangulation of a particular LOD. The two palm lofts rotate as a unit.
function pattern(i:number,s:number){
  const high=s===[-1,1,1][i]
  const wrist=v(s*([.082,.094,.081][i]-.221),[.196,.208,.201][i]+(high?.043:-.041)-.15,
    (high?.184:.179)-.051)
  const tubes:Tube[]=[]
  const lengths:number[][]=[]
  const p=(x:number,y:number,z:number)=>v(s*(x-.221),wrist.y+y,wrist.z+z)
  for(let j=0;j<4;j++){
    const y=-.031+.019*j,z=.023-.002*Math.abs(j-1)
    const end=[-.017,-.035,-.043,-.032][j]+(i===1?.01:0)
    const points=[p(.056,y,z),p(.024,y-.005,z+.003),
      p(end+.012,y-.009,z-.004),p(end,y-.011,z-(high?.015:.008))]
    lengths.push(points.slice(1).map((x,k)=>x.distanceTo(points[k])))
    tubes.push({material:'pressure',points,radii:[.011,.0108,.0101,.0083]},
      {material:'gusset',points:points.slice(1,3),radii:[.0104,.0104]},
      {material:'wrist',points:[points[3],points[3].clone().add(v(-.004*s,0,-.005))],radii:[.008,.008]})
  }
  tubes.push({material:'pressure',points:[p(.085,.018,.017),p(.057,.033,.022),p(.024,.026,.027)],
    radii:[.012,.012,.012]})
  const sections=tubes.flatMap(({material,radii,points})=>points.map((centre,j)=>({
    centre,axis:along(points,j),radius:radii[j],material
  })))
  return {wrist,sections,lengths}
}

function bind(mesh:T.Mesh,sections:Section[]):Binding{
  const rest=mesh.geometry as T.BufferGeometry
  const skin=rest.clone()
  if(Array.isArray(mesh.material))throw Error('Expected one fabric per glove primitive')
  const material=mesh.material.name.replace(/^finish\./,'')
  const pos=rest.getAttribute('position')
  const indices:number[][]=Array.from({length:sections.length+1},()=>[])
  const d=v(),point=v()
  for(let j=0;j<pos.count;j++){
    point.set(pos.getX(j),-pos.getZ(j),pos.getY(j))
    const index=sections.findIndex(k=>{
      if(k.material!==material)return false
      d.subVectors(point,k.centre)
      return Math.abs(d.dot(k.axis))<1e-6&&Math.abs(d.length()-k.radius)<1e-6
    })
    indices[index+1].push(j)
  }
  for(const name of ['position','normal'])(skin.getAttribute(name) as T.BufferAttribute).setUsage(T.DynamicDrawUsage)
  skin.computeBoundingSphere()
  skin.boundingSphere!.radius+=.17
  return {mesh,rest,skin,indices}
}

function draw({mesh,rest,skin,indices}:Binding,stations:Station[]){
  mesh.geometry=skin
  const point=v()
  for(const key of ['position','normal']){
    const src=rest.getAttribute(key),dst=skin.getAttribute(key)
    for(let k=0;k<indices.length;k++){
      const {offset,rotation}=stations[k]
      for(const j of indices[k]){
        point.set(src.getX(j),-src.getZ(j),src.getY(j)).applyQuaternion(rotation)
        if(key==='position')point.add(offset)
        dst.setXYZ(j,point.x,point.z,-point.y)
      }
    }
    dst.needsUpdate=true
  }
}

// Roll about the wrist, then flex the knuckles. U follows the palm, N
// points out of its back. The opposite thumb stays below the finger pads.
// Geometry is estimated for these six suits, not pressure-glove force data.
function solve(actor:BodyPose,s:number,pose:ReturnType<typeof pattern>,motion:Motion,turn:number){
  const {wrist,sections,lengths}=pose
  const [w,x,y,z]=actor.q
  const fore=new T.Quaternion(x,y,z,w)
  const centre=wrist.clone().applyQuaternion(fore).add(v(...actor.r))
  const dy=centre.y-.301,dz=centre.z-38.687
  const r=Math.hypot(dy,dz)
  const dx=centre.x-.68*T.MathUtils.clamp(Math.round(centre.x/.68),-1,1)
  // Leave the other hand outstretched when it spans the gap between rails.
  const available=1-ease(Math.abs(dx),.219,.241)
  const slow=1-ease(motion.speed,.006,.097)
  const close=slow*available*ease(motion.lift,.491,.515)
  const shift=close*(T.MathUtils.clamp(dx,-.196,.196)-dx)
  const e=Math.min(r*.91,.062-.020*close)
  const d=Math.sqrt(Math.max(0,r*r-e*e))
  const angle=Math.atan2(-dz,-dy)-Math.atan2(e,d)
  const u=v(0,Math.cos(angle),Math.sin(angle)),normal=v(0,u.z,-u.y)
  const basis=new T.Matrix4().makeBasis(u.multiplyScalar(-s),v(-s,0,0),normal)
  const rotation=new T.Quaternion().slerp(fore.invert().multiply(new T.Quaternion().setFromRotationMatrix(basis)),turn)
  const stations:Station[]=[{rotation,offset:wrist.clone().sub(wrist.clone().applyQuaternion(rotation))}]
  const mix=(a:number,b:number)=>T.MathUtils.lerp(a,b,close)
  const at=(axial:number,along:number,out:number)=>v(-s*along,-s*axial,out)
  const extend=(a:V,len:number,tilt:number)=>a.clone().add(at(0,len*Math.cos(tilt),len*Math.sin(tilt)))
  function tube(points:V[]){
    for(let j=0;j<points.length;j++){
      const k=sections[stations.length-1]
      const bend=new T.Quaternion().setFromUnitVectors(k.axis,along(points,j))
      const q=new T.Quaternion().slerp(bend,turn).premultiply(rotation)
      const offset=k.centre.clone().sub(wrist).lerp(points[j],turn).applyQuaternion(rotation)
        .add(wrist).sub(k.centre.clone().applyQuaternion(q))
      stations.push({offset,rotation:q})
    }
  }
  for(let j=0;j<4;j++){
    const [base,middle,tip]=lengths[j]
    const across=shift-s*(j-1.5)*.020
    const joint=at(across,mix(.059,d+.018),mix(.021,.0315-e))
    const root=extend(joint,-base,mix(.04,-.19))
    const last=extend(joint,middle,mix(-.2,-1.16))
    const curl=mix(-.47,-1.31-.72*ease(middle,.020,.040))
    const end=extend(last,tip,curl)
    tube([root,joint,last,end])
    tube([joint,last])
    tube([end,extend(end,.0064,curl-.17)])
  }
  // Oppose the shaft around its near edge. A linear sweep from the
  // extended thumb to the pad would pass through the middle of the rail.
  const arc=Math.sin(Math.PI*close)
  tube([at(-s*.021,.002,.006),at(shift*.5-s*.043,mix(.024,.010)-.009*arc,mix(.005,.012-e)),
    at(shift-s*.042,mix(.054,d-.0285)-.023*arc,mix(-.006,-.012-e))])
  return stations
}

type Rig={pose:ReturnType<typeof pattern>;bindings:Binding[];last?:BodyPose;speed?:number;lift?:number}
const rigs=new WeakMap<T.Object3D,Rig>()

export function railHand(id:string,part:T.Object3D,links:readonly {mesh:T.Mesh}[],motion?:Motion){
  let rig=rigs.get(part)
  const turn=motion?ease(motion.lift,.276,.464):0
  const actor=turn>0?motion?.poses.find(p=>p.id===id):undefined
  if(!motion||!actor){
    if(rig?.last){
      for(const b of rig.bindings)b.mesh.geometry=b.rest
      rig.last=undefined
    }
    return 0
  }
  const s=id.startsWith('REC.ForeL')?1:-1
  if(!rig){
    const pose=pattern(motion.seat-1,s)
    rig={pose,bindings:links.map(({mesh})=>bind(mesh,pose.sections))}
    rigs.set(part,rig)
  }
  const prev=rig.last
  if(!prev||motion.speed!==rig.speed||motion.lift!==rig.lift||
    actor.r.some((x,j)=>x!==prev.r[j])||actor.q.some((x,j)=>x!==prev.q[j])){
    const stations=solve(actor,s,rig.pose,motion,turn)
    for(const b of rig.bindings)draw(b,stations)
    rig.speed=motion.speed
    rig.lift=motion.lift
    rig.last=actor
  }
  return turn
}
