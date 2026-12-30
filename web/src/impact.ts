import * as T from 'three/webgpu'
import {dot,smoothstep,uv} from 'three/tsl'
import type {Frame} from './coordinates'

type Flight=Frame['s']
export type ImpactView=Pick<Frame,'vector'|'point'|'light'>&{
  s:Pick<Flight,'wind'|'rotation'|'radius'>&{
    sea:Pick<Flight['sea'],'touch'|'solved'|'strike'>&{water:{elapsed:number}|null}
    terrain:Pick<NonNullable<Flight['terrain']>,'surface'>|null
  }
}

// Time-parametric spray from the actual first contact. Generate fixed
// packets once so pausing, skipping frames or rewinding take the same path.
export function impactFan(low:boolean){
  let seed=7033
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
  const packets=Array.from({length:low?420:1260},(_,i)=>{
    const a=2*Math.PI*(i%79+random()*.76)/79
    const sheet=i%3!==0
    return {x:Math.cos(a),y:Math.sin(a),start:random()*.28,
      radius:1.32+random()*.36,speed:.21+random()*.33,
      rise:(sheet ? .23 : .46)+random()*.36+.068*Math.sin(a*7),
      scale:(sheet ? .21 : .042)*(1+random())*(low?1.3:1)}
  })
  const material=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false,fog:false})
  const disk=uv().sub(.5)
  material.opacityNode=smoothstep(.001,.24,dot(disk,disk)).oneMinus().mul(low ? .74 : .53)
  const mesh=new T.InstancedMesh(new T.PlaneGeometry(),material,packets.length)
  mesh.count=0
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.visible=false
  mesh.frustumCulled=false
  mesh.renderOrder=1
  const direction=new T.Vector3(),size=new T.Vector3(),matrix=new T.Matrix4(),tint=new T.Color()
  let located=false
  function update(frame:ImpactView,c:T.Camera){
    mesh.visible=false
    mesh.count=0
    located=false
    const {s}=frame,{strike,water,solved,touch}=s.sea
    if(!strike||!water||touch===null||!solved||s.terrain?.surface!=='ocean')return
    const age=water.elapsed
    if(age<0||age>15)return
    const lat=strike.latitude*Math.PI/180,lon=strike.longitude*Math.PI/180+s.rotation
    const x=Math.cos(lat)*Math.cos(lon),y=Math.cos(lat)*Math.sin(lon),z=Math.sin(lat)
    const r=s.radius+strike.level
    mesh.position.copy(frame.point([x*r,y*r,z*r]))
    located=true
    if(age>2.85)return
    const up=frame.vector([x,y,z]),east=frame.vector([-Math.sin(lon),Math.cos(lon),0])
    const north=new T.Vector3().crossVectors(up,east)
    const wind=frame.vector(s.wind).projectOnPlane(up)
    const impulse=Math.min(12,Math.max(0,strike.normal))
    const light=T.MathUtils.smoothstep(up.dot(frame.light),-.14,.23)
    const sx=frame.light.dot(east),sy=frame.light.dot(north)
    for(const p of packets){
      const t=age-p.start
      if(t<0)continue
      const h=p.rise*impulse*t-4.903325*t*t
      if(h<-.10)continue
      const run=p.radius+p.speed*impulse*t
      direction.copy(up).multiplyScalar(h).addScaledVector(east,p.x*run)
        .addScaledVector(north,p.y*run).addScaledVector(wind,t*t*.14)
      const w=p.scale*(1+t*.32)*T.MathUtils.smoothstep(h,-.1,.13)
      size.set(w,w*(1+.18*Math.abs(p.rise*impulse-9.80665*t)),1)
      const sun=Math.max(0,p.x*sx+p.y*sy+.28)
      const scatter=light*(.27+.44*sun+.21*T.MathUtils.smoothstep(h,0,1))
      tint.setRGB(.018+scatter,.029+scatter*1.08,.05+scatter*1.16)
      mesh.setColorAt(mesh.count,tint)
      mesh.setMatrixAt(mesh.count++,matrix.compose(direction,c.quaternion,size))
    }
    mesh.visible=mesh.count>0
    mesh.instanceMatrix.needsUpdate=true
    if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
  }
  return {mesh,update,get located(){return located}}
}
