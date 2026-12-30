import * as T from 'three/webgpu'
import {loadAssembly,local} from '../assembly'
import {low,createRenderer} from '../platform'
import {earthLayers,peninsulaLayers} from '../earth'
import {createSky} from '../sky'
import {buildSite} from '../site'
import {coastalAir} from '../coastal-air'
import {bounce} from '../bounce'
import {ocean,type OceanLibrary} from '../ocean'
import type {EarLibrary} from '../acoustics'
import {microphone} from '../workshop/mix'
import {articles} from './articles'
import {plumes} from './jets'
import {recovery} from './canopies'
import type {State} from './pilot'
import type {V3,Quat} from '../pilot'

const turn=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-Math.PI*.5)
const inverse=turn.clone().invert()
const q=([w,x,y,z]:Quat)=>new T.Quaternion(x,y,z,w)
const up=new T.Vector3(0,1,0)
const clamp=T.MathUtils.clamp
export type Mode='follow'|'track'|'mounted'
export async function open(canvas:HTMLCanvasElement){
  const load=new T.TextureLoader()
  const path=new URL('/effects.mjs',location.origin).href
  const [device,assets,earth,detail,region,peninsula,atlas,ripple,lib]=await Promise.all([
    createRenderer(canvas),loadAssembly(low),earthLayers(),load.loadAsync('/shar.jpg'),load.loadAsync('/region.jpg'),
    peninsulaLayers(low),load.loadAsync('/T_Mist.png'),load.loadAsync('/T_Ripples.png'),
    import(/* @vite-ignore */path).then(m=>m.default() as Promise<OceanLibrary&EarLibrary>)
  ])
  const [site,listen]=await Promise.all([buildSite(low,detail),microphone(lib)])
  const {renderer,backend,resize}=device
  renderer.autoClear=false
  renderer.toneMapping=T.NeutralToneMapping
  renderer.shadowMap.enabled=!low
  renderer.shadowMap.type=T.PCFShadowMap
  const atmosphere=coastalAir()
  const sky=createSky(low,earth,detail,region,peninsula,atmosphere)
  const water=ocean(lib,ripple,low,earth.air)
  const world=new T.Scene(),background=new T.Scene()
  world.environment=low?null:bounce(false)
  world.fogNode=atmosphere.node
  const camera=new T.PerspectiveCamera(32,1,.06,48000)
  const outer=new T.PerspectiveCamera(32,1,.00000035,100)
  const light=new T.DirectionalLight(0xffecdc,3.3)
  const soft=new T.HemisphereLight(0xc7e0ff,0xb19a88,1.24)
  if(!low){
    light.castShadow=true
    light.shadow.mapSize.setScalar(1536)
    light.shadow.normalBias=.009
    light.shadow.bias=-.00022
    Object.assign(light.shadow.camera,{left:-33,right:33,top:33,bottom:-33,near:2,far:240})
    light.shadow.camera.updateProjectionMatrix()
  }
  const landscape=new T.Group()
  landscape.add(assets.pad,site.root)
  for(const id of ['T0','ARM','UMB'])assets.objects.get(id)!.visible=false
  const mobile=assets.parts.get('FLP.MST')!
  assets.objects.get('FLP.MST')!.position.copy(local(mobile.sockets.Park))
  // The surveyed pedestal lies on the rail datum. Register the whole
  // landscape, preserving the trench opening and the parked tower.
  const first=local(assets.parts.get('FLP.Light')!.sockets.Aim)
  first.y=mobile.pivot_enu[2]+5.90
  const models=[true,false].map(pad=>({vehicle:articles(pad,low),cloth:recovery(low,pad)}))
  for(const {vehicle,cloth} of models)world.add(vehicle.whole,vehicle.furniture,cloth.root)
  const exhaust=plumes(atlas,low)
  background.add(sky.dome)
  world.add(landscape,light,light.target,soft,exhaust.group,water.mesh,site.deck)
  const basis=new T.Quaternion(),centre=new T.Vector3(),padPoint=new T.Vector3()
  const vector=(p:V3)=>new T.Vector3(...p).applyQuaternion(basis)
  const project=(p:V3)=>new T.Vector3(...p).sub(centre).applyQuaternion(basis)
  const orientation=(a:Quat)=>basis.clone().multiply(q(a)).multiply(inverse)
  let az=0,el=0,zoom=1,lens=0,mode:Mode='follow'
  let current:typeof models[number]
  const aim=new T.Vector3(),radial=new T.Vector3()
  function reset(next:Mode=mode){mode=next;az=el=lens=0;zoom=1}
  function frame(s:State,menu:boolean,photo:boolean){
    const {vehicle,cloth}=current
    const width=canvas.clientWidth,height=canvas.clientHeight
    const aspect=width/height,narrow=aspect<.88,short=height<=480
    camera.aspect=outer.aspect=aspect
    camera.clearViewOffset();outer.clearViewOffset()
    const pad=s.year===2018
    const combined=!pad&&s.escapeTick<0
    const attached=s.freeTick<0
    const span=combined?34.954:attached?(pad?14:15.554):2.98
    const deployed=cloth.scale.height
    const separation=s.freeTick>=0?s.time-s.freeTick*.05:s.escapeTick>=0&&!pad?s.time-s.escapeTick*.05:999
    const recede=1-T.MathUtils.smoothstep(separation,.48,6)
    const tall=span+deployed+recede*(attached?20:19)
    aim.set(0,span*.5-s.centre,0).applyQuaternion(vehicle.cm.quaternion)
    if(deployed>0)aim.addScaledVector(up,deployed*.52)
    if(recede)aim.addScaledVector(new T.Vector3(0,1,0).applyQuaternion(vehicle.cm.quaternion),recede*(attached?-6:4))
    camera.up.copy(up)
    camera.near=.058;camera.far=48000
    let fov=32
    const squeeze=menu?(narrow?3.05:short?1.45:1.04):photo?1:narrow?1.85:short?1.53:1.1
    if(mode==='mounted'){
      fov=78
      camera.near=.028
      if(attached){
        // The fairing camera clears the grids and faces the retreating stage.
        camera.position.copy(vehicle.tower.localToWorld(new T.Vector3(0,pad?2.18:2.89,pad?2.29:2.51)))
        camera.up.set(0,0,1).applyQuaternion(vehicle.tower.quaternion)
        aim.copy(vehicle.tower.localToWorld(new T.Vector3(0,-8.7,2.9)))
      }else{
        const rising=s.freeTick>=0&&s.time-s.freeTick*.05<(pad?9.3:5.65)
        const eye=new T.Vector3(0,rising?.56:2.55,rising?1.64:.981)
        camera.position.copy(vehicle.cm.localToWorld(eye))
        camera.up.set(0,0,1).applyQuaternion(vehicle.cm.quaternion)
        if(rising)aim.copy(vehicle.cm.localToWorld(new T.Vector3(0,15,1.33)))
        else aim.set(0,18,0)
      }
      const forward=aim.clone().sub(camera.position).normalize().applyAxisAngle(camera.up,az)
      const axis=forward.clone().cross(camera.up).normalize()
      aim.copy(camera.position).add(forward.applyAxisAngle(axis,el))
      fov=clamp(fov*zoom,14,105)
    }else if(mode==='track'){
      const range=pad?187:286
      camera.position.setFromSphericalCoords(range,Math.PI*.5-clamp(.027+el,.02,.53),az+(pad?.5:2.21))
      camera.position.add(padPoint)
      const d=camera.position.distanceTo(aim)
      fov=clamp(T.MathUtils.radToDeg(2*Math.atan(tall*zoom*squeeze*.81/d)),.032,64)
      camera.near=Math.max(.33,d-tall*3-320)
    }else{
      const spread=T.MathUtils.smoothstep(deployed,0,14)
      const bearing=az+(menu?(pad?.47:2.22):.67-spread*1.21)
      const angle=el+(menu?.08:attached?.091:.18)
      const aspectRoom=deployed>4?Math.max(1,.98/aspect):1
      const near=menu?2.32:2.45
      const range=Math.max(3.2,tall*near*zoom*Math.max(aspectRoom,squeeze))
      camera.position.setFromSphericalCoords(range,Math.PI*.5-clamp(angle,-1.48,1.48),bearing).add(aim)
      const floor=s.level+1.55-s.height
      camera.position.y=Math.max(camera.position.y,floor)
    }
    camera.lookAt(aim)
    camera.fov=outer.fov=lens||fov
    if(!photo){
      let dx=menu&&!narrow?-width*(width<840?.234:.191):0
      let dy=menu&&narrow?height*.278:0
      if(!menu&&mode!=='mounted'){
        dx=narrow?0:-Math.min(width*.09,94)
        dy=narrow?-height*.014:height*(short?.134:.026)
      }
      camera.setViewOffset(width,height,dx,dy,width,height)
      outer.setViewOffset(width,height,dx,dy,width,height)
    }
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    outer.quaternion.copy(camera.quaternion)
    outer.position.copy(vector(s.r)).add(camera.position).divideScalar(s.radius)
    outer.updateProjectionMatrix()
    outer.updateMatrixWorld()
  }
  function draw(s:State,menu=false,photo=false){
    resize()
    centre.set(...s.r)
    basis.copy(turn).multiply(q(s.site).invert())
    padPoint.copy(project(s.origin))
    current=models[s.year===2018?0:1]
    for(const m of models){
      m.vehicle.whole.visible=m.vehicle.furniture.visible=current===m
      if(current!==m)m.cloth.root.visible=false
    }
    const {vehicle,cloth}=current
    vehicle.furniture.position.copy(padPoint)
    vehicle.place(s,project,orientation)
    cloth.place(s,vehicle.cm,vector)
    const ground=project(s.landscape)
    assets.pad.rotation.y=s.railYaw
    landscape.quaternion.copy(orientation(s.reference))
    if(s.year===2023){
      const align=first.clone().applyQuaternion(assets.pad.quaternion).applyQuaternion(landscape.quaternion)
      ground.copy(padPoint).sub(align)
    }
    landscape.position.copy(ground)
    radial.copy(vector(s.r)).normalize()
    frame(s,menu,photo)
    const sun=vector(s.sun).normalize()
    const cos=radial.dot(sun)
    const daylight=T.MathUtils.smoothstep(cos,-.13,.24)
    const height=(outer.position.length()-1)*s.radius
    const distance=camera.position.distanceTo(ground)
    landscape.visible=distance<26000
    site.deck.visible=distance<1000
    site.deck.position.copy(ground)
    site.wind(s.world,s.padWind)
    site.light(1-daylight,distance,s.railYaw,0,sun)
    const [east,north,z]=s.cloudDeck
    const circ=2*Math.PI*(s.radius+z)
    const lat=Math.hypot(s.origin[0],s.origin[1])/Math.hypot(...s.origin)
    earth.drift.value.set(-east/(circ*lat),-2*north/circ)
    earth.sun.value.copy(sun)
    sky.move(outer,height,{s:{...s,storm:null}})
    atmosphere.update(camera,sun,height,distance,daylight,0,0)
    light.target.position.copy(aim)
    light.position.copy(sun).multiplyScalar(115).add(aim)
    light.color.set(0xffba82).lerp(new T.Color(0xfff7ea),1-Math.exp(-Math.max(.01,cos)*4))
    light.intensity=daylight*(2.92+.9*T.MathUtils.smoothstep(s.height,1500,17000))
    soft.position.copy(radial)
    soft.intensity=daylight*(1.34-.54*T.MathUtils.smoothstep(s.height,1800,17000))
    exhaust.update(s,vehicle,camera,vector)
    const phase=1.54
    const tide=new T.Vector3(...s.origin).normalize().applyAxisAngle(new T.Vector3(0,0,1),-s.rotation)
    water.updateSurface({s:{...s,terrain:s.overOcean?{surface:'ocean'}:null,recovery:null,
      sea:{water:{origin:tide.toArray(),phase},strike:null,swell:.65,solved:false}},
      ship:vehicle.cm.quaternion,point:project},camera)
    renderer.clear()
    renderer.render(background,outer)
    renderer.clear(false,true,false)
    renderer.render(world,camera)
  }
  return {
    draw,reset,
    turn:(x:number,y:number)=>{az-=x*.008;el=clamp(el+y*.006,-1.6,1.4)},
    dolly:(d:number)=>{zoom=clamp(zoom*Math.exp(d),.17,3.8)},
    optics:()=>camera.fov,setLens:(v:number)=>{lens=v},
    mix:(s:State,rate:number)=>listen(s,camera,padPoint,rate),
    stats:()=>({mode,backend,low,zoom,el,az,fov:camera.fov,sea:water.mesh.visible,
      grid:current.vehicle.grids[0].rotation.x,canopy:current.cloth.scale.radius,
      screen:aim.clone().project(camera).toArray(),calls:renderer.info.render.drawCalls})
  }
}
