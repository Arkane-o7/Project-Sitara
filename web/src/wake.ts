import * as T from 'three/webgpu'
import {attribute,mix,smoothstep,texture,uv,vec3} from 'three/tsl'
import type {Frame} from './coordinates'

// Reconstruct the cooling wake from the pilot's emitted nozzle positions.
// No camera history, wall clock or second trajectory integration. Source
// times are ticks from release, ENU positions cm and total flow g/s.
export function boosterWake(atlas:T.Texture,low:boolean){
  const stride=low?2:1
  const capacity=Math.ceil(420/stride)
  const geometry=new T.BufferGeometry()
  const stream=(n:number)=>new T.BufferAttribute(new Float32Array(capacity*4*n),n)
    .setUsage(T.DynamicDrawUsage)
  const position=stream(3),map=stream(2),ink=stream(4)
  geometry.setAttribute('position',position)
  geometry.setAttribute('uv',map)
  geometry.setAttribute('vapour',ink)
  const index=[]
  for(let k=0;k<capacity*4;k+=4)index.push(k,k+1,k+2,k,k+2,k+3)
  geometry.setIndex(index)
  const material=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,
    forceSinglePass:true,fog:true})
  const mask=texture(atlas,uv()),vapour=attribute<'vec4'>('vapour','vec4')
  const detail=smoothstep(.23,.91,mask.g)
  const density=mask.r.mul(mask.r.mul(.62).add(.38))
  const shading=mix(vec3(.24,.285,.36),vec3(1,.98,.93),detail)
  material.colorNode=vapour.rgb.mul(shading)
  material.opacityNode=vapour.a.mul(density)
  const mesh=new T.Mesh(geometry,material)
  mesh.name='Entrained booster wake'
  mesh.frustumCulled=false
  mesh.visible=false
  mesh.renderOrder=3

  const pool=Array.from({length:capacity},()=>({
    point:new T.Vector3(),depth:0,radius:0,alpha:0,angle:0,tile:0,warm:0,light:0,dx:0,dy:0,stretch:0
  }))
  const order:typeof pool=[]
  const axis=new T.Vector3(),east=new T.Vector3(),up=new T.Vector3(),forward=new T.Vector3()
  const u=new T.Vector3(),v=new T.Vector3(),wind=new T.Vector3(),origin=new T.Vector3()
  const smooth=T.MathUtils.smoothstep
  let length=0
  type Source=Pick<Frame,'ground'|'vector'|'shipPoint'>&{
    s:Pick<Frame['s'],'soundPath'|'releaseTick'|'escape'|'met'|'tick'|'wind'|'padWind'|'seed'>
  }
  const update=(frame:Source,camera:T.PerspectiveCamera)=>{
    const f=frame.s,path=f.soundPath
    order.length=0
    length=0
    mesh.visible=false
    if(f.releaseTick===null||f.escape?.fired||path.length<12||f.met<1)return
    const tick=Number(f.tick)-Number(f.releaseTick)
    const ground=frame.ground
    origin.copy(frame.shipPoint([0,0,0]))
    east.set(1,0,0).applyQuaternion(camera.quaternion)
    up.set(0,1,0).applyQuaternion(camera.quaternion)
    forward.set(0,0,-1).applyQuaternion(camera.quaternion)
    wind.copy(frame.vector(f.wind))
    // Bind each puff to a release tick. Interpolate between the pilot's
    // quarter-second knots, including the short interval to the current tip.
    for(let a=0;a+11<path.length;a+=6){
      const interval=path[a+6]-path[a]
      if(interval<=0||path[a+4]<=0||path[a+5]<=0)continue
      const start=Math.ceil(path[a]/stride)*stride
      axis.set(path[a+7]-path[a+1],path[a+9]-path[a+3],path[a+2]-path[a+8])
      const speed=axis.length()*.2/interval
      axis.normalize()
      for(let time=start;time<path[a+6];time+=stride){
        const age=(tick-time)*.05
        if(age<=0||age>=20)continue
        const t=(time-path[a])/interval
        const source=(i:number)=>(path[a+i]*(1-t)+path[a+i+6]*t)*.01
        const h=source(3)
        // No stack smoke in vacuum or from the later liquid engines.
        // The height envelope is illustrative, not an atmospheric cutoff.
        if(h<40||h>32000||path[a+5]<800000)continue
        const packet=pool[order.length]
        if(!packet)throw Error('Wake outside the pilot history window')
        const p=packet.point.set(source(1),h,-source(2))
        const slip=116*(1-Math.exp(-age/.54))
        p.addScaledVector(axis,-slip)
        if(p.y<14)continue
        const spacing=(speed+215*Math.exp(-age/.54))*.05*stride
        const span=10+7*Math.sqrt(age)+age*2.9+Math.min(h*.001,12)
        const radius=span*(.88+.14*Math.sin(time*1.03)+.17*Math.cos(time*.78))
        const height=smooth(h,36,110)*(1-smooth(h,13500,32000))
        const elapsed=age-.9*(1-Math.exp(-age/.9))
        // Wind is supplied in inertial coordinates. Interpolate toward
        // pad wind near the ground. This is an advection approximation.
        const upper=smooth(h,0,3200)
        p.x+=elapsed*(upper*wind.x+(1-upper)*f.padWind[0])
        p.z+=elapsed*(upper*wind.z-(1-upper)*f.padWind[1])
        const phase=time*.05
        let seed=(Math.imul(time,747796405)+f.seed)>>>0
        const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
        const swirl=span*.21
        p.x+=swirl*(Math.sin(phase*3.1+age*.25)+random()-.5)
        p.z+=swirl*(Math.cos(phase*2.4-age*.18)+random()-.5)
        p.add(ground)
        const behind=p.distanceTo(origin)
        const opacity=smooth(behind,49,122)*(1-smooth(age,13,20))*height
        if(opacity<.002)continue
        length=Math.max(length,behind)
        p.sub(camera.position)
        const depth=p.dot(forward)
        if(depth<camera.near||depth>camera.far)continue
        // A sparse sample at speed needs more coverage along the path,
        // never across it. Differentiate the perspective projection at
        // this puff to account for the view down the length of the wake.
        packet.radius=radius*(1.02+random()*.22)
        const rate=axis.dot(forward)/depth
        const dx=axis.dot(east)-p.dot(east)*rate,dy=axis.dot(up)-p.dot(up)*rate
        const projected=Math.max(.001,Math.hypot(dx,dy))
        packet.dx=dx/projected
        packet.dy=dy/projected
        packet.stretch=Math.max(0,spacing*1.46*Math.min(projected,1.5)-packet.radius)
        packet.depth=depth
        packet.angle=6.28*random()+age*(random()-.5)*.42
        packet.tile=Math.floor(random()*12)
        packet.alpha=opacity*Math.min(.92,spacing/span*1.24)*(.89+random()*.11)
        packet.warm=Math.exp(-behind/83)*1.72
        packet.light=(.18+.16*random()+.22*packet.warm)*(1-.66*smooth(age,1,15))
        order.push(packet)
      }
    }
    if(!order.length)return
    order.sort((a,b)=>b.depth-a.depth)
    let k=0
    for(const {point:p,radius:r,angle,tile,alpha,light,warm,dx,dy,stretch} of order){
      const c=r*Math.cos(angle),s=r*Math.sin(angle)
      const alongU=(dx*c+dy*s)*stretch/r,alongV=(dy*c-dx*s)*stretch/r
      u.copy(east).multiplyScalar(c+dx*alongU).addScaledVector(up,s+dy*alongU)
      v.copy(up).multiplyScalar(c+dy*alongV).addScaledVector(east,-s+dx*alongV)
      for(let j=0;j<4;j++,k++){
        const x=j===1||j===2?1:-1,y=j>=2?1:-1
        position.setXYZ(k,p.x+u.x*x+v.x*y,p.y+u.y*x+v.y*y,p.z+u.z*x+v.z*y)
        map.setXY(k,(tile%4+.5+.483*x)*.25,((tile>>2)+.5+.483*y)*.25)
        ink.setXYZW(k,light+.63*warm,light+.25*warm,light+.09*warm,alpha)
      }
    }
    mesh.visible=true
    mesh.position.copy(camera.position)
    geometry.setDrawRange(0,k*1.5)
    for(const a of [position,map,ink]){
      a.clearUpdateRanges()
      a.addUpdateRange(0,k*a.itemSize)
      a.needsUpdate=true
    }
  }
  return {mesh,update,report:()=>({cards:order.length,extent:Math.round(length)})}
}
