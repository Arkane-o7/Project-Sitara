import * as T from 'three/webgpu'
import {buildEarth} from './earth'
import {loadAssembly,local} from './assembly'
import {createRenderer,low} from './platform'
import {Frame} from './coordinates'
import {Cameras,type CameraName} from './cameras'
import {buildSite} from './site'
import {createSky} from './sky'
import {installCabin} from './cabin'
import {exhaust} from './exhaust'
import type {Snapshot} from './pilot'

export async function openWorld(canvas:HTMLCanvasElement) {
  const [{renderer,backend,resize},earth]=await Promise.all([createRenderer(canvas),buildEarth(low)])
  renderer.autoClear=false
  renderer.toneMapping=T.NeutralToneMapping
  renderer.setClearColor(0x000103,1)
  const near=new T.Scene(),far=new T.Scene()
  const sky=createSky()
  const cameras=new Cameras(canvas)
  const {map,camera}=cameras
  const marker=new T.Mesh(new T.SphereGeometry(.012,16,10),new T.MeshBasicMaterial({color:0xffbe69}))
  far.add(earth.root,sky.dome,marker)
  const ambient=new T.HemisphereLight(0xbcd9ff,0x7a675c,1.5)
  const sun=new T.DirectionalLight(0xffebd8,2)
  const flood=new T.DirectionalLight(0xffdcac,1.37)
  const horizon=new T.FogExp2(0x374860,.00085)
  near.fog=horizon
  near.add(ambient,sun,sun.target,flood,flood.target)
  const lamps=[[0,12.46,2.03,3,3.4],[0,9.78,2.49,8,5.8],[0,9.70,40.02,7,5.8],
    [.15,6.57,39.50,4,5.8],[-.24,3.73,39.44,2.4,5.8]].map(([e,n,u,p,d])=>{
      const lamp=new T.PointLight(0xffe7d5,p,d)
      lamp.position.copy(local([e,n,u]))
      return lamp
    })
  if(!low){
    renderer.shadowMap.enabled=true
    renderer.shadowMap.type=T.PCFShadowMap
    flood.castShadow=true
    flood.shadow.mapSize.set(2048,2048)
    Object.assign(flood.shadow.camera,{left:-46,right:46,top:46,bottom:-46,near:2,far:200})
    flood.shadow.camera.updateProjectionMatrix()
    flood.shadow.normalBias=.012
    flood.shadow.bias=-.00009
  }
  const landscape=new T.Group()
  const ready=Promise.all([loadAssembly(low),buildSite(low)]).then(async([m,site])=>{
    landscape.add(m.pad,site)
    landscape.add(...lamps)
    cameras.tower.copy(local(m.parts.get('SLP')!.sockets.towerCam))
    cameras.parts=m.parts
    cameras.sockets=m.parts.get('CM')!.sockets
    // Preserve an untouched, shallow-buffer copy before adding dynamic instruments.
    const blueprint={ship:m.ship.clone(true),parts:m.parts}
    const cabin=installCabin(m,low)
    const effects=await exhaust(m,low)
    near.add(m.ship,landscape,effects.light,effects.plume)
    return {effects,m,cabin,blueprint}
  })
  let model:Awaited<typeof ready>|undefined
  const enter=async()=>{model=await ready}
  function set(mode:CameraName){cameras.mode=mode;cameras.reset()}
  function draw(f:Snapshot,home:boolean,elapsed:number,inspect=false) {
    const frame=new Frame(f)
    const global=home || cameras.mode==='map'
    marker.visible=!home&&global
    sky.dome.visible=!global
    // Three's V grows northward. Compensate eastward surface
    // displacement in longitude using the site latitude.
    const [east,north,layer]=f.cloudDeck
    const circumference=2*Math.PI*(f.radius+layer)
    const cosLat=Math.hypot(f.origin[0],f.origin[1])/Math.hypot(...f.origin)
    earth.drift.value.set(-east/(circumference*cosLat),-2*north/circumference)
    renderer.clear()
    if(global) {
      if(home)cameras.home(elapsed)
      else cameras.globe(frame)
      earth.root.rotation.set(0,f.rotation,0)
      earth.sun.value.copy(local(f.sun))
      marker.position.copy(local(f.r)).divideScalar(f.radius)
      if(!inspect)renderer.render(far,map)
      if(home)return
    }
    if(!model)return
    const {effects,m}=model
    // Keep flight-space origins current even when another view is drawn.
    if(!global && !cameras.place(frame)){ set('chase');cameras.place(frame) }
    const pad=frame.ground
    const padDistance=camera.position.distanceTo(pad)
    landscape.position.copy(pad)
    landscape.visible=padDistance<55000 && camera.position.length()<1000000
    m.objects.get('ARM')!.rotation.y=f.arm*Math.PI/2
    m.objects.get('UMB')!.rotation.y=-f.umbilical*Math.PI/2
    m.objects.get('T0')!.rotation.x=-f.plug*T.MathUtils.degToRad(118)
    m.objects.get('LIFT')!.position.y=f.access.feet[2]
    m.objects.get('GATE')!.position.y=m.parts.get('GATE')!.pivot_enu[2]+f.access.feet[2]+1.15*f.access.gate
    lamps[0].position.y=2.03+f.access.feet[2]
    for(const lamp of lamps)lamp.visible=cameras.mode==='walk'
    // Keep the near end of the bridge from overexposing the shroud.
    lamps[4].intensity=1.2-.75*f.access.travel
    for(const part of f.parts){
      const object=m.objects.get(part.id)!
      object.visible=part.landed===null
      const pivot=local(m.parts.get(part.id)!.pivot_enu)
      if(part.attached){
        object.quaternion.copy(frame.ship)
        object.position.copy(pivot).sub(local(f.com)).applyQuaternion(frame.ship)
      }else{
        const position=frame.point(part.r)
        object.quaternion.copy(frame.orientation(part.q))
        object.position.copy(pivot).sub(local(part.station)).applyQuaternion(object.quaternion).add(position)
        if(camera.position.distanceToSquared(object.position)>1e9)object.visible=false
      }
    }
    model.cabin.update(f,cameras.mode)
    if(inspect||global)return
    const localSun=frame.light
    const height=(map.position.length()-1)*f.radius
    const sunElevation=map.position.clone().normalize().dot(localSun)
    const daylight=T.MathUtils.smoothstep(sunElevation,-.16,.17)
    const groundLight=1-T.MathUtils.smoothstep(f.altitude,100,480)
    const air=1-T.MathUtils.smoothstep(height,2500,60000)
    ambient.intensity=.16+air*(.87+daylight*.85)+groundLight*.41
    sun.position.copy(localSun).multiplyScalar(100)
    sun.intensity=f.sunlit ? 3.45 : 0
    sun.color.set(0xfff4e4).lerp(new T.Color(0xffb470),air*(1-daylight))
    flood.position.set(-52,47,47).add(pad)
    flood.target.position.copy(pad).y+=24
    flood.intensity=(2.6-daylight*1.55)*groundLight
    const cabinView=['seat','left','right'].includes(cameras.mode)
    if(cabinView){
      flood.intensity*=.045
      ambient.intensity=.5
    }
    flood.visible=groundLight>0
    horizon.color.set(0x334767).lerp(new T.Color(0x9bc3e2),daylight)
    horizon.density=.00066*Math.exp(-Math.max(height,0)/2200)
    effects.update(frame,camera)
    earth.root.quaternion.copy(frame.planet)
    earth.sun.value.copy(localSun)
    sky.move(map,height,localSun,1)
    renderer.render(far,map)
    renderer.clear(false,true,false)
    renderer.render(near,camera)
  }
  const eye=new T.Vector3(),axis=new T.Vector3()
  function sound(f:Snapshot){
    if(!model || cameras.mode==='map')return
    eye.copy(camera.position).sub(landscape.position)
    axis.set(1,0,0).applyQuaternion(camera.quaternion)
    const cabin=['seat','left','right'].includes(cameras.mode)
    return model.effects.listen(f,[eye.x,-eye.z,eye.y],[axis.x,-axis.z,axis.y],
      cabin?(f.access.sealed?2:1):0)
  }
  function position(id:string){return model?.m.objects.get(id)?.getWorldPosition(new T.Vector3()).toArray()}
  function connector(id:string,key:string){
    if(!model)return
    const part=model.m.parts.get(id)!
    return model.m.objects.get(id)!.localToWorld(local(part.sockets[key]).sub(local(part.pivot_enu))).toArray()
  }
  return {renderer,backend,resize,enter,draw,set,sound,cameras,position,connector,plume:()=>model?.effects.report(),blueprint:()=>model!.blueprint,cabin:()=>model?.cabin.report()}
}
export type World=Awaited<ReturnType<typeof openWorld>>
