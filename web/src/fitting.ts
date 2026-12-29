import * as T from 'three/webgpu'
import {animateSuit,motionSample} from './crew-life'
import {cameraPosition,dot,float,max,normalWorld,normalize,positionWorld,pow,reflect,smoothstep,vec3} from 'three/tsl'
import {local} from './assembly'
import {rotation} from './coordinates'
import type {Snapshot} from './pilot'
import type {Frame} from './coordinates'
import type {Cameras} from './cameras'

// Reflect the actual three rows of overhead panels in this local room.
// A closed visor is clear at normal incidence, glints at the perimeter.
function faceplate(){
  const eye=normalize(cameraPosition.sub(positionWorld)),n=normalize(normalWorld)
  const ray=reflect(eye.negate(),n)
  const rim=pow(dot(n,eye).clamp(0,1).oneMinus(),4.5)
  const hit=positionWorld.add(ray.mul(float(3.039).sub(positionWorld.y).div(max(.04,ray.y))))
  const dx=hit.x.div(2.4).add(.5).fract().sub(.5).abs().mul(2.4)
  const dz=hit.z.sub(2.25).abs().min(hit.z.sub(.38).abs()).min(hit.z.add(1.34).abs()).min(hit.z.add(3.27).abs())
  const strip=smoothstep(.1,.24,dz).oneMinus().mul(smoothstep(.81,.98,dx).oneMinus())
    .mul(smoothstep(.1,.21,ray.y)).mul(smoothstep(3.16,3.35,hit.x.abs()).oneMinus())
  const light=vec3(.033,.11,.17).add(vec3(.15,.23,.32).mul(rim)).add(vec3(.96,1,1).mul(strip).mul(5.4))
  const glass=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false})
  glass.colorNode=light
  glass.opacityNode=rim.mul(.46).add(strip.mul(.28)).add(.112)
  return glass
}

// Soft receiver under the stationary stand and cart. Shared for Low and
// High so the fixed frame does not float when dynamic shadows are off.
function grounding(){
  const c=document.createElement('canvas')
  c.width=128;c.height=128
  const ctx=c.getContext('2d')!
  const g=ctx.createRadialGradient(64,64,1,64,64,64)
  g.addColorStop(0,'#151623ce')
  g.addColorStop(.5,'#141b2ba2')
  g.addColorStop(1,'#151c2800')
  ctx.fillStyle=g;ctx.fillRect(0,0,128,128)
  const texture=new T.CanvasTexture(c)
  texture.colorSpace=T.SRGBColorSpace
  const surface=new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false})
  const ground=new T.PlaneGeometry(1,1)
  const group=new T.Group()
  const at=(x:number,y:number,w:number,h:number)=>{
    const o=new T.Mesh(ground,surface)
    o.position.set(x,.0058,-y)
    o.rotation.x=-Math.PI/2
    o.scale.set(w,h,1)
    group.add(o)
  }
  for(const x of [-2.4,0,2.4]){
    at(x,.06,1.5,2.2)
    at(x-.565,.789,.695,.654)
    at(x+.616,.443,.45,.5)
    for(const d of [-.362,.362])for(const v of [-.623,.731])at(x+d,v,.119,.116)
  }
  return group
}

export function fittingRoom(objects:Map<string,T.Object3D>,low:boolean){
  const scene=new T.Scene(),parts=new Map<string,T.Object3D>()
  const visors=new Map<string,T.Object3D>()
  const clear=faceplate()
  const ambient=new T.HemisphereLight(0xe5ecff,0xc5ac94,1.27)
  const key=new T.SpotLight(0xfff4e1,16.8,6,1.00,.73,2)
  key.castShadow=!low
  key.shadow.mapSize.set(1024,1024)
  key.shadow.camera.near=.12
  key.shadow.bias=-.00018
  key.shadow.normalBias=.0017
  const edge=new T.PointLight(0xbce6ff,7.1,4.3)
  const fill=new T.PointLight(0xffedda,4.2,4.9)
  scene.add(key,key.target,ambient,edge,fill,grounding())
  const hinge=local([0,.615,.025])
  function acquire(id:string){
    let part=parts.get(id)
    if(part)return part
    // Clone transforms, share the exported geometry and materials.
    const source=objects.get(id)
    if(!source)throw Error('Fitting asset missing. Rebuild the recovery pack. '+id)
    part=source.clone(true)
    part.traverse(o=>{
      if(o.userData.surface==='optics'&&o instanceof T.Mesh){
        o.material=clear
        visors.set(id,o)
      }else if(o instanceof T.Mesh){
        o.castShadow=!low&&id!=='REC.Fitting'
        o.receiveShadow=!low
      }
    })
    scene.add(part)
    parts.set(id,part)
    return part
  }
  function draw(f:Snapshot,cameras:Cameras,frame:Frame){
    const prep=f.prep!
    for(const part of parts.values())part.visible=false
    for(const {id,r,q} of prep.rig){
      const part=acquire(id)
      animateSuit(id,part,f)
      part.visible=true
      part.position.copy(local(r))
      part.quaternion.copy(rotation(q))
      const lens=visors.get(id)
      if(lens){
        const angle=prep.crew[Number(id.slice(-1))-1].visor
        lens.rotation.set(angle,0,0)
        lens.position.copy(hinge).sub(hinge.clone().applyQuaternion(lens.quaternion))
      }
    }
    place(f,cameras,frame)
    return scene
  }
  function place(f:Snapshot,cameras:Cameras,frame:Frame){
    const c=cameras.camera,view=cameras.crewView
    const w=innerWidth,h=innerHeight,aspect=w/h
    const x=(f.crew-2)*2.4
    const centre=view===3?0:x
    key.position.set(centre-.73,2.87,.64)
    key.target.position.set(centre,.56,0)
    edge.position.set(centre+.48,2.,-1.56)
    fill.position.set(centre+1.72,1.38,.775)
    const side=view===2,wide=view===3,dial=view===1
    const gap=cameras.crewWindow
    const reference=side&&f.crew===1&&!gap
    const target=reference?local([x,.054,.46]):wide?local([0,0,.82]):dial?local([x-.565,.655,.979]):
      local([x,side?.07:0,side?.546:.637])
    const point=reference?target.clone().add(local([-2.40302,.16849,.07229])):wide?local([-.42,-3.96,1.93]):dial?local([x-.76,-.149,1.143]):
      side?local([x-1.694,-.079,.89]):local([x-1.42,-1.476,1.46])
    // Fit the unoccluded rectangle between the live roster and actions.
    const windowH=gap?Math.max(.12,gap.bottom-gap.top):1
    const windowW=aspect*(gap?Math.max(.17,gap.right-gap.left):1)
    const middle=gap?(gap.top+gap.bottom)/2:.5
    const span=reference?2.41*418/751.7:wide?Math.max(3.97/windowH,7.14/windowW):
      dial?Math.max(.52/windowH,.548/windowW):Math.max(1.38/windowH,1.69/windowW)
    const offset=point.sub(target)
    const yaw=cameras.yaw,tilt=cameras.tilt
    const polar=new T.Spherical().setFromVector3(offset)
    polar.theta-=Math.max(-.94,Math.min(.94,yaw))
    polar.phi=Math.max(.25,Math.min(1.61,polar.phi+tilt))
    if(wide||dial)polar.theta=Math.max(-.45,Math.min(.45,polar.theta))
    c.position.setFromSpherical(polar).add(target)
    c.fov=T.MathUtils.clamp(T.MathUtils.radToDeg(2*Math.atan(span*.5/offset.length()*cameras.zoom)),10,162)
    c.near=.016;c.far=19
    c.aspect=aspect
    c.up.set(0,1,0)
    c.lookAt(target)
    if(reference)c.rotateZ(.04032)
    const horizontal=gap?(.5-(gap.left+gap.right)/2)*w:0
    c.setViewOffset(w,h,reference?.0341*h:horizontal,(.5-middle-(reference?.0551:0))*h,w,h)
    if(cameras.receiverAspect)c.aspect=cameras.receiverAspect
    cameras.composition?.frame(frame,c,c.position.distanceTo(target))
    c.updateProjectionMatrix()
  }
  function report(camera:T.PerspectiveCamera){
    // The probe uses the actual view and projection matrices after drawing.
    const screen=(p:T.Object3D,x:number,y:number,z:number)=>{
      const v=p.localToWorld(local([x,y,z])).project(camera)
      return [(v.x+1)*innerWidth/2,(1-v.y)*innerHeight/2]
    }
    return [...parts].filter(([,p])=>p.visible).map(([id,p])=>({
      id,motion:motionSample(p),pixel:id.startsWith('REC.Boot')?screen(p,0,-.40,.085):screen(p,0,0,0),position:p.position.toArray(),rotation:p.quaternion.toArray(),visor:visors.get(id)?.rotation.x
    }))
  }
  return {draw,place,report}
}
