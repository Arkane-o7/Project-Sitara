import * as T from 'three/webgpu'
import {createRenderer,low} from '../platform'
import {loadAssembly,local} from '../assembly'
import {bounce} from '../bounce'
import {coastalAir} from '../coastal-air'
import {earthLayers,peninsulaLayers} from '../earth'
import {createSky} from '../sky'
import {buildSite} from '../site'
import {boosterWake} from '../wake'
import {vehicleModel,type VehicleModel} from './vehicle-model'
import {draftingRoom} from './studio'
import {engineLight} from './exhaust'
import {flightChart} from './chart'
import {microphone} from './mix'
import type {Design,State} from './vehicle'
import type {Quat,V3} from '../pilot'

const up=new T.Vector3(0,1,0)
const three=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-Math.PI/2)
const inverse=three.clone().invert()
const q=([w,x,y,z]:Quat)=>new T.Quaternion(x,y,z,w)
type Mode='design'|'chase'|'track'|'map'|'mounted'
export async function openScene(canvas:HTMLCanvasElement){
  const loader=new T.TextureLoader()
  const [device,assets,earth,detail,region,peninsula,atlas,listen]=await Promise.all([
    createRenderer(canvas),loadAssembly(low),earthLayers(),loader.loadAsync('/shar.jpg'),loader.loadAsync('/region.jpg'),
    peninsulaLayers(low),loader.loadAsync('/T_Mist.png'),microphone()
  ])
  const {renderer,backend,resize}=device
  renderer.autoClear=false
  renderer.toneMapping=T.NeutralToneMapping
  renderer.shadowMap.enabled=!low
  renderer.shadowMap.type=T.PCFShadowMap
  const near=new T.Scene(),far=new T.Scene()
  const room=draftingRoom(low)
  const camera=new T.PerspectiveCamera(34,1,.075,46000)
  const outer=new T.PerspectiveCamera(34,1,.00000035,10)
  const atmosphere=coastalAir()
  const sky=createSky(low,earth,detail,region,peninsula,atmosphere)
  far.add(sky.dome)
  const site=await buildSite(low,detail)
  const landscape=new T.Group()
  landscape.add(assets.pad,site.root)
  // The modular flights have no occupied access arm or reference couplers.
  for(const id of ['T0','ARM','UMB'])assets.objects.get(id)!.visible=false
  const lamp=new T.DirectionalLight(0xffeddb,2.6)
  const soft=new T.HemisphereLight(0xcde1ff,0xb0a497,1.65)
  if(!low){
    lamp.castShadow=true
    lamp.shadow.mapSize.setScalar(1536)
    lamp.shadow.normalBias=.02
    lamp.shadow.bias=-.00025
    Object.assign(lamp.shadow.camera,{left:-43,right:43,top:43,bottom:-43,near:2,far:225})
    lamp.shadow.camera.updateProjectionMatrix()
  }
  const chart=flightChart()
  let preview:State|undefined
  let sidebar:HTMLElement|undefined
  function forecast(panel?:HTMLElement,s?:State){
    sidebar=panel
    preview=s
  }
  atlas.flipY=false
  atlas.colorSpace=T.NoColorSpace
  const wake=boosterWake(atlas,low)
  const jets=engineLight(atlas,low)
  near.add(room.group,landscape,site.deck,lamp,lamp.target,soft,wake.mesh,jets.group)
  const ground=landscape.position
  const basis=new T.Quaternion()
  const centre=new T.Vector3()
  const vector=(v:V3)=>new T.Vector3(...v).applyQuaternion(basis)
  const project=(v:V3)=>new T.Vector3(...v).sub(centre).applyQuaternion(basis)
  const attitude=(r:Quat)=>basis.clone().multiply(q(r)).multiply(inverse)
  let model:VehicleModel
  let mode:Mode='design',azimuth=0,elevation=0,zoom=1,fov=30
  let configuration:Design
  let generation=''
  function rebuild(d:Design,s:State){
    const signature=JSON.stringify([d.payload,d.boosters,d.stages.map(x=>[x.tank,x.engines])])
    configuration=structuredClone(d)
    if(signature===generation)return
    generation=signature
    if(model){near.remove(model.collection);model.dispose()}
    model=vehicleModel(assets,d,s,low)
    for(const unit of model.units.values()){
      unit.userData.initial=unit.position.clone()
      unit.userData.rotation=unit.quaternion.clone()
    }
    near.add(model.collection)
  }
  function switchTo(next:Mode){
    mode=next
    zoom=1
    fov=mode==='design'?25:mode==='mounted'?64:32
    azimuth=mode==='design'?-.33:mode==='map'?0:mode==='track'?1.15:.42
    elevation=mode==='design'?.088:mode==='map'?.22:mode==='track'?.025:.072
    const studio=mode==='design'
    near.background=studio?room.wall:null
    near.fogNode=studio?null:atmosphere.node
    near.environment=low?null:bounce(studio)
    room.group.visible=studio
    jets.group.visible=!studio
    wake.mesh.visible=false
    soft.groundColor.set(studio?0x989db8:0xb0a497)
  }
  switchTo('design')
  function updateRocket(s:State){
    centre.set(...s.r)
    basis.copy(three).multiply(q(s.site).invert())
    const ship=model.collection
    const studio=mode==='design'
    ground.copy(project(s.origin))
    assets.pad.rotation.y=s.railYaw
    const rotation=studio?new T.Quaternion():attitude(s.q)
    ship.quaternion.copy(rotation)
    ship.position.set(0,-s.centre,0).applyQuaternion(rotation)
    const revert=rotation.clone().invert()
    for(const [key,unit] of model.units){
      const attached=key===99||(key<0?s.solids>0:key>=s.active)
      unit.visible=attached
      if(attached){
        unit.position.copy(unit.userData.initial)
        unit.quaternion.copy(unit.userData.rotation)
        continue
      }
      const piece=s.debris.find(p=>p.part===key)
      if(!piece)continue
      const at=project(piece.r)
      if(at.length()>32000)continue
      unit.visible=true
      const turn=attitude(piece.q)
      unit.position.set(0,-piece.centre,0).applyQuaternion(turn).add(at).sub(ship.position).applyQuaternion(revert)
      unit.quaternion.copy(revert).multiply(turn).multiply(unit.userData.rotation)
    }
    room.group.position.copy(ship.position)
  }

  const screen=new T.Vector2()
  function focus(s:State){
    const width=canvas.clientWidth,height=canvas.clientHeight,aspect=width/height
    const length=Math.max(8,s.length-s.base,s.solids?25.75:0)
    const studio=mode==='design'
    const x=studio?Math.min(.65,Math.max(.45,aspect*.46)):.58
    const narrow=width<=730&&height>500
    const vertical=narrow?(studio?.342:.364):studio?.70:.55
    const mult=studio&&narrow?1:Math.min(1,aspect*x*2.36)
    const distance=length*zoom/(2*Math.tan(fov*Math.PI/360)*vertical*mult)
    const ship=model.collection
    const target=up.clone().multiplyScalar(s.base+length*.5-s.centre).applyQuaternion(ship.quaternion)
    const verticalAxis=studio?up:vector(s.r).normalize()
    camera.up.copy(verticalAxis)
    camera.clearViewOffset()
    camera.aspect=aspect
    camera.fov=fov
    if(mode==='track'){
      const reach=218*zoom
      camera.position.set(Math.sin(azimuth)*reach,Math.max(2,reach*elevation),Math.cos(azimuth)*reach).add(ground)
      camera.up.copy(up)
      const range=camera.position.distanceTo(target)
      camera.fov=Math.max(.25,Math.atan(length*(narrow?1.52:.95)/range)*360/Math.PI*fov/32)
      camera.near=Math.max(.1,range*.0005)
      camera.far=Math.max(45000,range*1.1)
      camera.lookAt(target)
    }else if(mode==='mounted'){
      const offset=new T.Vector3(2.9*Math.sin(azimuth),s.length-1.5,2.9*Math.cos(azimuth))
      camera.position.copy(offset).applyQuaternion(ship.quaternion).add(ship.position)
      camera.up.set(Math.sin(azimuth),0,Math.cos(azimuth)).applyQuaternion(ship.quaternion)
      offset.set(2*Math.sin(azimuth),s.base+length*elevation,2*Math.cos(azimuth))
      camera.lookAt(offset.applyQuaternion(ship.quaternion).add(ship.position))
      camera.near=.025
      camera.far=46000
    }else{
      // At orbital altitude the horizon has dipped below the local
      // horizontal. Track most of that angle in Follow, keeping a little
      // sky behind the stack. Fade the correction out during steep manual
      // tilts so the full range of the player's orbit control is retained.
      const dip=Math.acos(s.radius/Math.max(s.radius,s.radius+s.height))
      const rise=mode==='chase'?.84*dip*T.MathUtils.smoothstep(s.height,3200,76000):0
      const pitch=elevation+Math.min(.72,rise)*(1-T.MathUtils.smoothstep(Math.abs(elevation),.16,1.32))
      const orbit=new T.Vector3().setFromSphericalCoords(distance,Math.PI/2-pitch,azimuth)
      orbit.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,verticalAxis))
      camera.position.copy(orbit).add(target)
      if(!studio&&s.height<distance*2)camera.position.y=Math.max(ground.y+1.5,camera.position.y)
      camera.near=Math.max(.08,distance*.001)
      camera.far=46000
      camera.lookAt(target)
      if(studio){
        const offset=narrow?height*.206:0
        camera.setViewOffset(width,height,0,offset,width,height)
      }
    }
    outer.clearViewOffset()
    if(!studio&&mode!=='map'){
      const offset=narrow?0:Math.min(52,height*.065)
      camera.setViewOffset(width,height,0,offset,width,height)
      outer.setViewOffset(width,height,0,offset,width,height)
    }
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    outer.aspect=aspect
    outer.fov=camera.fov
    if(mode==='map'){
      outer.near=.025
      outer.far=760
      outer.fov=42
      let room=Math.min(width,height)
      if(sidebar){
        const rect=sidebar.getBoundingClientRect()
        const below=rect.width>width*.64
        const dx=below?0:width-rect.left,dy=below?height-rect.top:0
        room=Math.min(width-dx,height-dy)
        outer.setViewOffset(width,height,dx*.5,dy*.5,width,height)
      }
      if(!sidebar){
        if(narrow){
          const top=Math.min(height*.31,170)+44,bottom=height-190
          room=Math.min(width,Math.max(140,bottom-top))
          outer.setViewOffset(width,height,0,(height-top-bottom)*.5,width,height)
        }else if(height<=500){
          room=height*.55
          outer.setViewOffset(width,height,0,height*.126,width,height)
        }else if(width<=1050){
          room=Math.min(height*.78,width-300)
          outer.setViewOffset(width,height,-Math.min(94,width*.10),height*.067,width,height)
        }
      }
      const span=preview?.period?Math.min(105,Math.max(1,(1+preview.apoapsis/s.radius)/1.13)):1
      chart.position(s,basis,outer,azimuth,elevation,Math.max(1.24,zoom*3.7*height*span/Math.max(60,room)),preview)
    }else{
      outer.position.copy(vector(s.r)).add(camera.position).divideScalar(s.radius)
      outer.near=.00000035
      outer.far=100
      outer.quaternion.copy(camera.quaternion)
    }
    outer.updateProjectionMatrix()
    outer.updateMatrixWorld()
  }
  function draw(s:State){
    resize()
    renderer.clear()
    updateRocket(s)
    focus(s)
    if(mode==='design'){
      landscape.visible=site.deck.visible=false
      lamp.position.set(-58,68,46)
      lamp.intensity=2.8
      soft.position.copy(up)
      soft.intensity=1.48
      renderer.render(near,camera)
      return
    }
    const height=(outer.position.length()-1)*s.radius
    const distance=ground.distanceTo(camera.position)
    const sunlight=vector(s.sun).normalize()
    const radial=vector(s.r).normalize()
    const cosine=radial.dot(sunlight)
    const daylight=T.MathUtils.smoothstep(cosine,-.14,.23)
    const horizon=-Math.sqrt(Math.max(0,1-(s.radius/Math.max(s.radius,s.height+s.radius))**2))
    const lit=T.MathUtils.smoothstep(cosine-horizon,-.014,.013)
    const thin=1-T.MathUtils.smoothstep(s.height,22000,90000)
    const [e,n,z]=s.cloudDeck
    const circ=2*Math.PI*(s.radius+z)
    // As in the crewed flight, the site origin is in metres. The
    // longitude scale requires the cosine of latitude, a length ratio.
    const cosLat=Math.hypot(s.origin[0],s.origin[1])/Math.hypot(...s.origin)
    earth.drift.value.set(-e/(circ*cosLat),-2*n/circ)
    earth.sun.value.copy(sunlight)
    atmosphere.update(camera,sunlight,height,distance,daylight,0,0)
    sky.move(outer,height,{s:{...s,storm:null}})
    renderer.render(far,outer)
    renderer.clear(false,true,false)
    if(mode==='map'){
      renderer.render(chart.group,outer)
      return
    }
    landscape.visible=distance<26000
    site.deck.visible=distance<1950
    site.deck.position.copy(ground)
    site.wind(s.world,s.padWind)
    site.light(1-daylight,distance,s.railYaw,0,sunlight)
    lamp.position.copy(sunlight).multiplyScalar(106)
    lamp.color.set(0xffc99a).lerp(new T.Color(0xfff6e9),1-Math.exp(-Math.max(0,cosine)*4)*thin)
    lamp.intensity=lit*(3.86-.72*thin)
    soft.position.copy(radial)
    soft.intensity=(.25+thin*.87+lit*.18)*(.24+.76*daylight)
    jets.update(model,s,configuration.stages[s.active].tank===2,camera,ground)
    wake.update({s:{...s,met:s.time,tick:String(s.tick),releaseTick:'0'},ground,vector,
      shipPoint:v=>local(v).applyQuaternion(model.collection.quaternion).add(model.collection.position)},camera)
    renderer.render(near,camera)
  }
  function pick(x:number,y:number){
    if(!model||mode!=='design')return
    const rect=canvas.getBoundingClientRect()
    const ray=new T.Raycaster()
    screen.set(2*(x-rect.left)/rect.width-1,1-2*(y-rect.top)/rect.height)
    ray.setFromCamera(screen,camera)
    const closest=ray.intersectObject(model.collection,true).find(hit=>hit.object.visible)
    let o:T.Object3D|null=closest?.object??null
    while(o&&o.userData.unit===undefined)o=o.parent
    return o?.userData.unit as number|undefined
  }
  function turn(dx:number,dy:number){
    azimuth-=dx*.009
    elevation=T.MathUtils.clamp(elevation+dy*.007,mode==='track'?0:-1.43,mode==='track'?.75:1.43)
  }
  function dolly(delta:number){
    if(mode==='mounted')fov=T.MathUtils.clamp(fov*Math.exp(delta),22,100)
    else zoom=T.MathUtils.clamp(zoom*Math.exp(delta),mode==='map'?.35:.14,mode==='map'?60:4)
  }
  return {draw,forecast,fleet:chart.display,rebuild,pick,switchTo,turn,dolly,backend,mode:()=>mode,reset:()=>switchTo(mode),
    mix:(s:State,rate:number)=>mode==='map'||mode==='design'?undefined:listen(s,camera,ground,rate),
    optics:()=>fov,setLens:(degrees:number)=>{fov=degrees},
    stats:()=>({backend,mode,low,traffic:mode==='map'?chart.traffic():0,calls:renderer.info.render.drawCalls,azimuth,elevation,zoom,fov,
      units:[...model.units.values()].filter(o=>o.visible).map(o=>o.userData.unit),wake:wake.report()})}
}
export type Scene=Awaited<ReturnType<typeof openScene>>
