import * as T from 'three/webgpu'
import type {State} from './pilot'
import type {V3} from '../pilot'

const upper=new T.Vector3(0,1,0)
const turn=2*Math.PI

// A gores-and-lines rendering for the historical envelopes. Effective area
// comes from the pilot. Each nominal diameter refers to the laid-out cloth.
function skirt(low:boolean,pad:boolean,small:boolean,id:number,returning:boolean){
  const gores=small?20:returning?(low?32:80):32,columns=low?3:6,rows=low?9:17
  const p:number[]=[],c:number[]=[],indices:number[]=[]
  const points:T.Vector3[]=[]
  for(let j=0;j<gores;j++){
    for(let i=0;i<rows;i++){
      const t=i/(rows-1)
      const a=.146+(1-t)*1.484
      const peak=1-t
      const lamp=.91+.06*Math.sin(12.71*j)
      for(let k=0;k<=columns;k++){
        const u=k/columns,theta=(j+u)*turn/gores
        const fold=(.936+.066*Math.sin(u*Math.PI))*(.993+.007*Math.cos(6*theta))
        const r=fold*Math.sin(a)*(returning?1:1-.055*Math.max(0,peak-.74)/.26)
        const y=(Math.cos(a)+.061)*(returning?.755:.82)+.017*Math.cos(2*theta)+.019*Math.sin(5*theta)*peak
        const v=new T.Vector3(Math.sin(theta)*r,y,Math.cos(theta)*r)
        const index=p.length/3
        p.push(...v.toArray())
        if(i===0&&k===0)points.push(v)
        // G103 at 61 s supports eight broad pairs with a colour reversal.
        // The historical 2018 and 2023 schemes retain their own panels.
        const stripe=returning?(Math.floor(16*j/gores)%2===0)!==(t<.52):pad?id===1&&t>.16&&t<.81:j%8<4&&t<.855||j%8>=4&&t>.855
        const color=small?(returning?(t<.49?0xe65429:0x558679):j%5<2?0x91265d:0xf4eee3):stripe?0xeb5226:0xfff7e3
        const seam=k===0||k===columns||i===0||i===rows-1
        const ink=new T.Color(color).multiplyScalar(lamp*(seam?.68:1)*(i%4===1?.89:1))
        c.push(ink.r,ink.g,ink.b)
        if(i>0&&k>0&&!(small&&i%3===1)){
          const z=index-columns-1
          indices.push(z-1,z,index,index,index-1,z-1)
        }
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('color',new T.Float32BufferAttribute(c,3))
  g.setIndex(indices)
  g.computeVertexNormals()
  const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.83,emissive:0x362219})
  const mesh=new T.Mesh(g,mat)
  mesh.receiveShadow=mesh.castShadow=!low
  return {mesh,points}
}

export function recovery(low:boolean,pad:boolean,returning=false){
  const root=new T.Group()
  const canopies=[true,false].map(drogue=>Array.from({length:!drogue&&!pad?3:2},(_,k)=>skirt(low,pad,drogue,k,returning)))
  for(const c of canopies.flat())root.add(c.mesh)
  const lines=new T.BufferGeometry()
  const positions=new T.BufferAttribute(new Float32Array(3*(returning?83:35)*2*3),3).setUsage(T.DynamicDrawUsage)
  lines.setAttribute('position',positions)
  const rig=new T.LineSegments(lines,new T.LineBasicMaterial({color:0xb5b6aa,transparent:true,opacity:.84}))
  rig.frustumCulled=false
  root.add(rig)
  const axis=new T.Vector3(),q=new T.Quaternion(),edge=new T.Vector3()
  const scale={height:0,radius:0}
  function place(s:Pick<State,'sails'|'area'|'time'|'diameter'|'rotation'|'wind'|'v'|'r'|'dragTick'|'mainTick'>&{spread?:number},
    cm:T.Object3D,vector:(v:V3)=>T.Vector3,world=s.time){
    root.visible=s.sails>0&&s.area>0&&s.time>0
    scale.height=scale.radius=0
    if(!root.visible)return
    const small=s.diameter<10
    const set=canopies[small?0:1]
    const omega=s.rotation/world
    const rel=vector([s.wind[0]-s.v[0]-s.r[1]*omega,s.wind[1]-s.v[1]+s.r[0]*omega,s.wind[2]-s.v[2]])
    if(rel.lengthSq()<.001)rel.copy(upper)
    rel.normalize()
    const age=s.time-(small?s.dragTick:s.mainTick)*.05
    const span=T.MathUtils.smoothstep(age,0,small?.95:2.4)
    const radius=s.diameter*.5*(small?.67:.69)*Math.sqrt(s.area)
    const tether=(small?10:35)*span
    const spread=s.spread??(small?.244:pad?.358:.32)*(.41+.59*Math.sqrt(s.area))
    const hang=returning&&!small?27*Math.PI/180*Math.sqrt(s.area):0
    const offset=cm.localToWorld(returning?new T.Vector3(0,1.15+1.55*Math.cos(hang),-1.55*Math.sin(hang)):
      new T.Vector3(0,2.46,0))
    scale.height=tether+radius*.83
    scale.radius=radius
    q.setFromUnitVectors(upper,rel)
    let n=0
    function cable(a:T.Vector3,b:T.Vector3){
      positions.setXYZ(n++,a.x,a.y,a.z);positions.setXYZ(n++,b.x,b.y,b.z)
    }
    for(const {mesh} of canopies[small?1:0])mesh.visible=false
    for(const [k,{mesh,points}] of set.entries()){
      mesh.visible=true
      const turnAt=k*turn/set.length+.955+.046*Math.sin(age*.44)
      const delta=spread+.018*Math.sin(1.045*age+2*k)
      axis.setFromSphericalCoords(1,delta,turnAt).applyQuaternion(q)
      const attach=offset.clone().add(new T.Vector3(.68*Math.sin(turnAt),0,.68*Math.cos(turnAt)).applyQuaternion(cm.quaternion))
      const junction=attach.clone().addScaledVector(axis,Math.min(2.5,tether*.17))
      mesh.position.copy(attach).addScaledVector(axis,tether)
      mesh.quaternion.setFromUnitVectors(upper,axis)
      mesh.scale.set(radius,radius*Math.max(.4,1+.023*Math.sin(age*1.4+k)),radius)
      mesh.updateMatrixWorld(true)
      cable(attach,junction)
      for(const pt of points)cable(junction,edge.copy(pt).applyMatrix4(mesh.matrixWorld))
    }
    positions.needsUpdate=true
    lines.setDrawRange(0,n)
  }
  return {root,place,scale}
}
