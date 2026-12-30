import * as T from 'three/webgpu'
import {landingGround} from './landing-ground'
import {indu} from './indu'
import {relative,sagar} from './sagar'
import type {FabricLibrary} from '../fabric'
import type {EntryLibrary} from '../entry-light'
import type {OceanLibrary} from '../ocean'
import type {EarLibrary} from '../acoustics'
import {createRenderer,low} from '../platform'
import {loadAssembly,local} from '../assembly'
import {bounce} from '../bounce'
import {frameEarth,orbitalCover} from '../orbital-cover'
import {coastalAir} from '../coastal-air'
import {earthLayers,peninsulaLayers} from '../earth'
import {createSky} from '../sky'
import {buildSite} from '../site'
import {boosterWake} from '../wake'
import {draft,modular,envelope,offset,type Draft,type Catalogue} from './airframe'
import {vehicleModel,type VehicleModel} from './vehicle-model'
import {saathi} from './saathi'
import {formation} from './formation'
import {laboratory} from './laboratory'
import {onWalk} from './vehicle'
import {draftingRoom} from './studio'
import {inHand,type Preview} from './in-hand'
import {engineLight} from './exhaust'
import {flightChart} from './chart'
import {lohit} from './lohit'
import {planetChart} from './planet-chart'
import {marsSurface} from './mars-surface'
import {lunarSurface} from './lunar-surface'
import {microphone} from './mix'
import type {Design,Route,PlanetRoute,State} from './vehicle'
import type {Quat,V3} from '../pilot'

const up=new T.Vector3(0,1,0)
const three=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-Math.PI/2)
const inverse=three.clone().invert()
const q=([w,x,y,z]:Quat)=>new T.Quaternion(x,y,z,w)
type Mode='design'|'chase'|'track'|'map'|'mounted'|'formation'|'reverse'
export async function openScene(canvas:HTMLCanvasElement){
  const loader=new T.TextureLoader()
  const path=new URL('/effects.mjs',location.origin).href
  const [device,assets,earth,detail,region,peninsula,atlas,ripples,lib]=await Promise.all([
    createRenderer(canvas),loadAssembly(low),earthLayers(),loader.loadAsync('/shar.jpg'),loader.loadAsync('/region.jpg'),
    peninsulaLayers(low),loader.loadAsync('/T_Mist.png'),loader.loadAsync('/T_Ripples.png'),
    import(/* @vite-ignore */path).then(m=>m.default() as Promise<OceanLibrary&EntryLibrary&FabricLibrary&EarLibrary>)
  ])
  const listen=await microphone(lib)
  let returning:ReturnType<typeof sagar>|undefined
  const {renderer,backend,resize}=device
  renderer.autoClear=false
  renderer.toneMapping=T.NeutralToneMapping
  renderer.shadowMap.enabled=!low
  renderer.shadowMap.type=T.PCFShadowMap
  const near=new T.Scene(),far=new T.Scene()
  const room=draftingRoom(low)
  const carried=inHand(near,canvas)
  const companion=formation(near,assets,low)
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
  const planetary=planetChart()
  let mars:Awaited<ReturnType<typeof marsSurface>>|undefined
  let pendingMars:ReturnType<typeof marsSurface>|undefined
  let probe:ReturnType<typeof lohit>|undefined
  async function prepareMars(){
    if(mars)return
    try{mars=await (pendingMars??=marsSurface(low))}
    finally{pendingMars=undefined}
  }
  let moon:Awaited<ReturnType<typeof lunarSurface>>|undefined
  let loading:ReturnType<typeof lunarSurface>|undefined
  let onTransfer=false
  async function prepareMoon(){
    if(moon)return
    try{moon=await (loading??=lunarSurface(low))}
    finally{loading=undefined}
  }
  let soil:Awaited<ReturnType<typeof landingGround>>|undefined
  let lander:ReturnType<typeof indu>|undefined
  async function prepareLanding(){
    if(soil&&lander)return
    soil=await landingGround(low)
    lander=indu(low)
    soil.root.visible=lander.root.visible=false
    near.add(soil.root,lander.root)
  }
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
  let lab:ReturnType<typeof laboratory>|undefined
  let hiking=false
  let pair:ReturnType<typeof saathi>|undefined
  let model:VehicleModel
  let mode:Mode='design',azimuth=0,elevation=0,zoom=1,fov=30
  let elevationFraction=.5
  let configuration:Design
  let generation=''
  let catalogue:Catalogue|undefined
  let modelDraft:Draft|undefined
  function rebuild(d:Design,s:State,layout?:Draft){
    carried.end()
    modelDraft=layout??(modular(d)?draft(d):undefined)
    const signature=JSON.stringify(modelDraft?[modelDraft.payload,modelDraft.strap,modelDraft.boosters,
      modelDraft.stages.map(t=>[t.motor,t.engines,t.fins,t.joint,t.tanks.map(c=>c.id)])]:
      [d.payload,d.boosters,d.stages.map(x=>[x.tank,x.engines])])
    configuration=structuredClone(d)
    if(signature===generation)return
    if(modelDraft&&!catalogue)throw Error('Missing component specifications')
    const replacement=vehicleModel(assets,d,s,low,modelDraft?{catalogue:catalogue!,draft:modelDraft}:undefined)
    if(lab){lab.map.removeFromParent();lab.map.visible=false}
    if(model){near.remove(model.collection);model.dispose()}
    generation=signature
    model=replacement
    for(const unit of model.units.values()){
      unit.userData.initial=unit.position.clone()
      unit.userData.rotation=unit.quaternion.clone()
    }
    near.add(model.collection)
  }
  function switchTo(next:Mode){
    carried.end()
    mode=next
    elevationFraction=.5
    zoom=1
    fov=mode==='design'?49:mode==='mounted'?(hiking?77:pair?.root.visible?78:64):32
    azimuth=mode==='design'?-.228:mode==='map'?0:mode==='track'?1.15:.42
    elevation=mode==='design'?.162:mode==='map'?.22:mode==='track'?.025:.072
    if(mode==='formation'||mode==='reverse'){
      companion.reset()
      const portrait=canvas.clientWidth<canvas.clientHeight
      const short=canvas.clientHeight<=500&&!portrait
      const medium=canvas.clientWidth<=1050&&!portrait
      fov=portrait?34:short?31:medium?29:24
      azimuth=portrait?-.098:-.29
      elevation=portrait?.18:short?.16:medium?.166:.199
    }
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
    companion.place(project,attitude)
    if(s.twins&&!pair){
      pair=saathi(low)
      near.add(pair.root)
    }
    if(pair){
      pair.root.visible=!!s.twins
      if(s.twins)pair.place(s.twins,project,basis)
    }
    const ship=model.collection
    const studio=mode==='design'
    ground.copy(project(s.origin))
    assets.pad.rotation.y=s.railYaw
    const rotation=studio?new T.Quaternion():attitude(s.q)
    if(s.capsule&&!returning){
      returning=sagar(assets,lib,ripples,earth.air,low)
      near.add(returning.root)
    }
    if(returning){
      returning.root.visible=!!s.capsule
      if(s.capsule)returning.place(s,rotation,vector)
    }
    ship.quaternion.copy(rotation)
    ship.position.set(0,-s.centre,0).applyQuaternion(rotation)
    if(lander&&soil){
      lander.root.visible=!!s.landing
      soil.update(s,basis)
      if(s.landing){
        lander.root.quaternion.copy(rotation)
        lander.place(s,base=>soil!.adjust(base.clone().applyQuaternion(rotation))+Math.max(0,s.landing!.clearance))
      }
    }
    if(s.planet&&!probe){
      probe=lohit(low)
      near.add(probe.root)
    }
    if(probe){
      probe.root.visible=!!s.planet
      if(s.planet){
        probe.root.quaternion.copy(rotation)
        probe.place(s,vector(s.sun).applyQuaternion(rotation.clone().invert()))
      }
    }
    hiking=onWalk(s)
    if(lab)lab.map.visible=!!s.lab
    if(s.lab){
      if(!lab){
        lab=laboratory(low)
        ship.add(lab.map)
      }
      if(!lab.map.parent)ship.add(lab.map)
      lab.map.visible=true
      lab.map.position.y=model.units.get(99)!.position.y
      const localSun=vector(s.sun).applyQuaternion(rotation.clone().invert()).applyQuaternion(lab.map.quaternion.clone().invert())
      lab.place(s.lab,localSun)
    }
    const revert=rotation.clone().invert()
    for(const [key,unit] of model.units){
      const attached=studio&&modelDraft?key<99||key===99&&modelDraft.payload>=0:!s.capsule&&!s.planet&&!s.landing&&(key===99?!s.twins&&!s.busLink&&!s.lab:key===102?!!(s.twins||s.busLink):key>=100?false:key<0?s.solids>0:key>=s.active)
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
  let frameHeight=0,playback:DOMRect|undefined
  function saveCamera(){
    const stored={mode,fov,zoom,azimuth,elevation}
    return ()=>{
      switchTo(stored.mode)
      fov=stored.fov
      zoom=stored.zoom
      azimuth=stored.azimuth
      elevation=stored.elevation
    }
  }
  function replayArea(area?:HTMLElement){playback=area?.getBoundingClientRect()}
  let fuselage:{bottom:number,top:number,radius:number}|undefined
  function flightBounds(){
    if(mode!=='chase'||!fuselage)return
    const box=new T.Box2()
    const {bottom,top,radius}=fuselage
    for(const y of [bottom,top]){
      for(let i=0;i<16;i++){
        const a=i*Math.PI/8
        const p=new T.Vector3(Math.cos(a)*radius,y,Math.sin(a)*radius)
          .applyMatrix4(model.collection.matrixWorld).project(camera)
        box.expandByPoint(new T.Vector2((p.x+1)*canvas.clientWidth*.5,(1-p.y)*canvas.clientHeight*.5))
      }
    }
    return {left:box.min.x,top:box.min.y,right:box.max.x,bottom:box.max.y}
  }
  function assemblyY(){
    const point=(h:number)=>{
      const p=new T.Vector3(0,h,0).applyMatrix4(model.collection.matrixWorld).project(camera)
      return (1-p.y)*canvas.clientHeight*.5
    }
    return {base:point(0),tip:point(frameHeight)}
  }
  function focus(s:State,route?:Route){
    const width=canvas.clientWidth,height=canvas.clientHeight,aspect=width/height
    const studio=mode==='design'
    const lane=mode==='chase'&&s.parts&&!playback&&document.querySelector<HTMLElement>('#flight.pilotDeck:not([hidden]) #velocityFrame')
    const clearTo=lane?lane.getBoundingClientRect().top:0
    const clearFrom=clearTo?document.querySelector<HTMLElement>('#telemetry')!.getBoundingClientRect().bottom:0
    const fit=studio?carried.fit():undefined
    const sketch=fit?.draft??modelDraft,display=fit?.model??model
    const sheet=studio&&sketch?document.getElementById('bayViewport')?.getBoundingClientRect():undefined
    const span=catalogue?.boosters[(sketch?.strap??0)-1]?.length??25.75
    const length=studio&&sketch?Math.max(display.ports.length?envelope(sketch,catalogue!)*2.25:26,display.top,sketch.boosters?span:0):
      Math.max(s.diameter?Math.min(8,s.diameter*2.25):8,s.length-s.base,s.solids?span:0)
    if(studio)frameHeight=length
    fuselage=s.parts?{bottom:s.base,top:s.length,radius:(s.diameter??4)*.5375}:undefined
    const x=studio?Math.min(.65,Math.max(.45,aspect*.46)):.58
    const narrow=width<=730&&height>500
    let vertical=narrow?(studio?.342:.364):studio?.70:.55
    let designOffset=narrow?height*.206:0
    // Leave room for the open part drawer and for the zoom bar on short screens.
    let designHorizontal=0
    if(sheet&&sheet.width&&sheet.height){
      const diameter=sketch?.boosters?2*(offset(sketch,catalogue!)+catalogue!.boosters[sketch.strap-1].radius):
        envelope(sketch!,catalogue!)*(sketch?.stages.some(t=>t.fins)?1.95:1.125)
      vertical=Math.min(.87*sheet.height,.68*sheet.width*length/diameter)/height
      designOffset=(height-sheet.top-sheet.bottom)*.5
      designHorizontal=(width-sheet.left-sheet.right)*.5
    }else if(studio&&(narrow||height<=500)){
      const lower=document.getElementById(narrow?'configure':'editView')!.getBoundingClientRect()
      if(lower.width>0){
        const upper=document.getElementById('nav')!.getBoundingClientRect().bottom
        vertical=Math.max(.12,(lower.top-upper-18)/height)
        designOffset=(height-upper-lower.top)*.5
      }
    }
    if(clearTo)vertical=Math.min(.59,.88*Math.max(80,clearTo-clearFrom)/height)
    if(playback&&mode==='chase')vertical=Math.min(.6,.8*playback.height/height)
    const mult=studio&&(narrow||sheet?.width)?1:Math.min(1,aspect*x*2.36)
    // In portrait the unobstructed window can occupy only a quarter
    // of the screen. Use a shorter lens so a fit does not pull the eye
    // outside the whole site. Scale about the same optical axis.
    const tangent=Math.tan(fov*Math.PI/360)
    const lens=studio&&sheet?Math.max(tangent,1/(2*1.24*vertical*mult)):tangent
    const distance=length*zoom/(2*lens*vertical*mult)
    const ship=model.collection
    const midpoint=studio&&sketch?(display.ports.length?length*elevationFraction:8.4):length*.5
    const target=up.clone().multiplyScalar(s.base+midpoint-s.centre).applyQuaternion(ship.quaternion)
    const j=s.journey
    const m=s.planet
    onTransfer=!!j||!!m
    const lunar=j&&j.moonDistance<Math.hypot(...s.r)*.65
    const outward=m?project(m.mars).normalize().negate():j?project(j.moon).normalize().negate():up
    const verticalAxis=studio?up:lunar?outward:vector(s.r).normalize()
    camera.up.copy(verticalAxis)
    camera.clearViewOffset()
    camera.aspect=aspect
    camera.fov=lens===tangent?fov:Math.atan(lens)*360/Math.PI
    if((mode==='formation'||mode==='reverse')&&companion.visible()){
      companion.frame(camera,target,verticalAxis,vector(s.sun),mode==='reverse',zoom,azimuth,elevation)
    }else if(s.capsule&&returning&&mode!=='map'){
      returning.focus(s,camera,mode,vector,zoom,azimuth,elevation)
    }else if(s.landing&&lander&&soil&&mode!=='map'){
      const d=s.landing
      const forward=vector(d.forward),right=vector(d.right),normal=vector(d.up)
      const rise=Math.max(0,d.clearance)
      const dip=Math.acos(Math.min(1,j!.radius/j!.moonDistance))
      const age=(s.tick-d.release)*.05
      const reveal=T.MathUtils.smootherstep(age,2.8,15)
      const turn=lander.root.quaternion
      camera.up.copy(normal)
      if(mode==='mounted'){
        lander.inspection(camera,azimuth-.42,elevation-.072)
      }else if(mode==='track'&&rise>24){
        // Stabilised downward survey camera, aligned with the landing pad.
        const pitch=T.MathUtils.clamp(elevation-.025,-1.4,1.4)
        camera.position.copy(normal).multiplyScalar(-2.7)
        camera.up.copy(forward).applyAxisAngle(normal,azimuth-1.15)
        camera.fov=T.MathUtils.clamp(fov*zoom*1.6,3,106)
        camera.lookAt(camera.position.clone().addScaledVector(normal,-Math.cos(pitch)).addScaledVector(camera.up,Math.sin(pitch)))
      }else{
        const track=mode==='track'
        const angle=track?azimuth-2.41:azimuth+.57
        const across=forward.multiplyScalar(Math.cos(angle)).addScaledVector(right,Math.sin(angle))
        const pitch=track?elevation-.123:elevation+.024+.9*dip
        const framing=height<460?.68:narrow?.66:.91
        const reach=track?Math.max(5.7,10.6*zoom/Math.min(1,aspect)):
          Math.max(3.4,(5.5+15*(1-reveal))*zoom/(2*Math.tan(fov*Math.PI/360)*Math.min(framing,aspect*.69)))
        const aim=normal.clone().multiplyScalar(-.11)
        const view=across.multiplyScalar(Math.cos(pitch)).addScaledVector(normal,Math.sin(pitch))
        if(!track&&reveal<1){
          const initial=new T.Vector3(.58,Math.sin(elevation)+.23,.93).normalize().applyQuaternion(turn)
          view.lerp(initial,1-reveal).normalize()
          aim.addScaledVector(up.clone().applyQuaternion(turn),-3.15*(1-reveal))
        }
        camera.position.copy(aim).addScaledVector(view,reach)
        if(soil.root.visible){
          if(track)camera.position.addScaledVector(normal,-rise)
          camera.position.addScaledVector(normal,Math.max(0,soil.adjust(camera.position)+.39))
        }
        camera.lookAt(aim)
      }
      camera.near=mode==='mounted'?.015:.155
      camera.far=soil.root.visible?480000:46000
    }else if(m&&probe&&mode!=='map'){
      const turn=probe.root.quaternion
      const solar=vector(s.sun).normalize()
      if(mode==='track'){
        // Survey camera. Point along the Mars ray, then bring the limb
        // into frame on approach. Manual lens and framing still apply.
        const scale=Math.asin(Math.min(1,m.radius/m.distance))
        const phase=solar.projectOnPlane(outward).normalize()
        phase.applyAxisAngle(outward,azimuth-1.15)
        const tilt=scale*T.MathUtils.smoothstep(scale,.26,1.06)*.78+
          (elevation-.025)*Math.min(1,scale*2)
        camera.up.copy(phase)
        camera.position.set(0,0,0)
        camera.fov=Math.min(104,fov/32*zoom*Math.min(59,scale*155/Math.min(1,aspect*.86)))
        camera.lookAt(outward.clone().multiplyScalar(-Math.cos(tilt)).addScaledVector(phase,Math.sin(tilt)))
      }else if(mode==='mounted'){
        probe.inspection(camera,azimuth-.42,elevation-.072)
      }else{
        const receding=m.earthRange<m.distance
        const normal=receding?vector(s.r).normalize():outward
        const r=receding?s.radius/m.earthRange:m.radius/m.distance
        const dip=Math.acos(Math.min(1,r))
        const span=T.MathUtils.smootherstep((s.tick-m.release)*.05,29,61)
        const pitch=elevation+(r>.014?Math.min(1.28,dip*.94):.41)*
          (1-T.MathUtils.smoothstep(Math.abs(elevation),.17,1.4))
        const axis=solar.projectOnPlane(normal).normalize().applyAxisAngle(normal,azimuth-.07)
        const direction=axis.multiplyScalar(Math.cos(pitch)).addScaledVector(normal,Math.sin(pitch))
        const target=new T.Vector3(.87*span,0,0).applyQuaternion(turn)
        const age=(s.tick-m.release)*.05
        const reveal=T.MathUtils.smootherstep(age,4,22)
        const early=new T.Vector3(.18+Math.sin(azimuth-.42),.52+elevation,Math.cos(azimuth-.42)).normalize().applyQuaternion(turn)
        const sight=early.lerp(direction,reveal).normalize()
        const deploying=1-T.MathUtils.smootherstep(age,75,122)
        const width=T.MathUtils.lerp(24,6.8+span*(2.65+deploying*(narrow?5:2.9)),reveal)
        const range=width*zoom/(2*Math.tan(fov*Math.PI/360)*Math.min(.76,aspect*.74))
        target.addScaledVector(up.clone().applyQuaternion(turn),-(narrow?2.9:4)*(1-reveal))
        camera.position.copy(sight).multiplyScalar(range).add(target)
        camera.up.copy(up).applyQuaternion(turn).lerp(normal,reveal).normalize()
        camera.lookAt(target)
      }
      camera.near=.015
      camera.far=46000
    }else if(s.lab&&lab&&hiking&&mode!=='map'&&!studio){
      const suit=lab.suit,walk=s.lab
      const turn=lab.root.getWorldQuaternion(new T.Quaternion())
      const frame=suit.getWorldQuaternion(new T.Quaternion())
      const head=suit.getWorldPosition(new T.Vector3())
      const pose=(p:T.Vector3)=>p.applyQuaternion(frame).add(head)
      const cover=1-T.MathUtils.smoothstep(walk.egress,0,1)
      const releasing=1-T.MathUtils.smoothstep(walk.age,1.25,5.5)
      const portrait=mode==='track'
      camera.up.set(0,1,0).applyQuaternion(turn)
      camera.near=.01
      camera.far=46000
      if(mode==='mounted'&&walk.egress>.82){
        camera.position.copy(pose(new T.Vector3(.226,.817,-.254)))
        const target=lab.root.localToWorld(walk.fixed?new T.Vector3(0,2.18,1.784):new T.Vector3(.35,6.612,2.039))
        const lens=new T.Vector3().subVectors(target,camera.position).normalize()
        const right=new T.Vector3(1,0,0).applyQuaternion(frame)
        const top=right.cross(lens).normalize()
        const look=lens.applyAxisAngle(top,azimuth-.42)
        const axis=look.clone().cross(top).normalize()
        camera.up.copy(top).applyAxisAngle(axis,elevation-.072)
        camera.lookAt(look.applyAxisAngle(axis,elevation-.072).add(camera.position))
      }else{
        const aim=pose(new T.Vector3(0,portrait?.09:.18,0))
        const centre=lab.root.localToWorld(new T.Vector3(0,4.08,1.68))
        aim.lerp(centre,portrait?0:.38+.34*cover)
        // Keep the portrait ray just outside the curved hull.
        const bearing=portrait?T.MathUtils.clamp(azimuth-3.095,-1.998,1.998)+.92*cover:azimuth+.04
        const pitch=T.MathUtils.clamp(elevation+(portrait?.133:.098),-1.4,1.4)
        const scale=narrow?(portrait?.475:.60):height<500?.71:1
        const range=(portrait?4.68+cover*3:11.22+cover*2+releasing*21)*zoom/scale
        camera.position.setFromSphericalCoords(Math.max(.86,range),Math.PI/2-pitch,bearing)
          .applyQuaternion(frame).add(aim)
        camera.lookAt(aim)
      }
    }else if(s.twins&&pair&&mode!=='map'&&!studio){
      const {a,b}=pair
      const t=s.twins
      const onto=new T.Vector3()
      const screenScale=Math.max(.45,Math.min(1,aspect*.74))
      const targetOnly=mode==='track'
      if(mode==='mounted'){
        // Fixed to the camera on the forward sensor shelf of chaser A.
        const lens=new T.Vector3(-.189,.418,.514)
        camera.position.copy(lens).applyQuaternion(a.quaternion).add(a.position)
        camera.up.set(0,1,0).applyQuaternion(a.quaternion)
        // At close range frame both rims and the space between them.
        // Keep the gimbal on A's reference axis so a lateral miss is visible.
        const aim=new T.Vector3(0,0,t.port+Math.max(0,t.gap)-t.stroke*.5).sub(lens)
        // A gimballed view aimed down the chaser's line of approach. It
        // deliberately keeps the measured cross-track offset visible.
        const mount=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),aim.normalize())
        onto.setFromSphericalCoords(1,Math.PI/2-elevation+.072,azimuth-.42)
          .applyQuaternion(mount).applyQuaternion(a.quaternion).add(camera.position)
      }else if(t.twoLaunch){
        // Hold the horizon through release. During tip-off B's own roll
        // is independent of the carrier and of the line between the buses.
        const up=vector(t.b.r).normalize()
        const forward=vector(t.b.v).projectOnPlane(up).normalize()
        const side=new T.Vector3().crossVectors(forward,up)
        const release=1-T.MathUtils.smoothstep(t.age,2,11)
        const far=T.MathUtils.smoothstep(t.range,14,54)
        const horizontal=Math.min(1,aspect*.76)
        const spread=Math.min(t.range,16)
        const pitch=elevation+.241-far*.171+release*.03
        const turn=(azimuth-.42)+T.MathUtils.lerp(1,.357*horizontal,far)
        const wide=zoom*(10.8+4.2*release)/screenScale
        const inset=width>730&&width<=1050?1.16:1
        const close=zoom*inset*Math.max(3.1,3.49+spread*.81,spread*.61+2.21)/(.574*screenScale)
        const radius=Math.max(.82,targetOnly?zoom*(4.7+6*release)/screenScale:T.MathUtils.lerp(close,wide,far))
        const bearing=targetOnly?azimuth-1.88:turn
        const slope=targetOnly?elevation+.245:pitch
        const eye=up.clone().multiplyScalar(Math.sin(slope))
          .addScaledVector(side,Math.cos(slope)*Math.sin(bearing))
          .addScaledVector(forward,-Math.cos(slope)*Math.cos(bearing))
        onto.copy(b.position)
        if(!targetOnly)onto.lerp(a.position,(1+far)*.5)
        camera.position.copy(onto).addScaledVector(eye,radius)
        if(!targetOnly&&far>0){
          // Blend directions on the lens instead of aiming at a midpoint
          // hundreds of metres away. Release framing as the player pans.
          const other=b.position.clone().sub(camera.position).normalize()
          const strength=1-T.MathUtils.smoothstep(eye.dot(forward),-.82,-.34)
          onto.copy(eye).negate().lerp(other,.46*far*strength).normalize().add(camera.position)
        }
        camera.up.copy(up)
      }else{
        onto.copy(b.position)
        if(!targetOnly)onto.lerp(a.position,.5)
        const release=targetOnly?0:1-T.MathUtils.smoothstep(t.age,1,7.5)
        const pitch=targetOnly?elevation+.245:elevation+.241+.81*release
        const bearing=targetOnly?azimuth-1.88:azimuth+.58+.56*release
        const extension=1+2.88*t.wing
        const spread=targetOnly?0:t.range
        const frame=targetOnly?2.62:Math.max(3.1,extension*.9+spread*.81,spread*.61+2.21)+release*7.6
        const range=zoom*frame/(.574*screenScale)
        camera.position.setFromSphericalCoords(Math.max(.82,range),Math.PI/2-pitch,bearing)
          .applyQuaternion(b.quaternion).add(onto)
        camera.up.set(0,1,0).applyQuaternion(b.quaternion)
      }
      camera.near=.009
      camera.far=46000
      camera.lookAt(onto)
    }else if(j&&mode==='track'){
      // A gimballed lunar survey view at the craft, with the sunlit
      // limb toward the top of the frame. At distance, use a long lens.
      const scale=Math.asin(Math.min(1,j.radius/j.moonDistance))
      const phase=vector(s.sun).projectOnPlane(outward).normalize()
      const tilt=scale*T.MathUtils.smoothstep(scale,.26,1.06)*.83+elevation-.025
      phase.applyAxisAngle(outward,azimuth-1.15)
      camera.up.copy(phase)
      camera.position.set(0,0,0)
      camera.fov=Math.min(98,fov/32*zoom*Math.min(55,scale*145/Math.min(1,aspect*.82)))
      camera.near=.25
      camera.far=46000
      camera.lookAt(outward.clone().multiplyScalar(-Math.cos(tilt)).addScaledVector(phase,Math.sin(tilt)))
    }else if(mode==='track'){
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
      const dip=lunar?Math.acos(Math.min(1,j.radius/j.moonDistance)):Math.acos(s.radius/Math.max(s.radius,s.radius+s.height))
      const rise=mode==='chase'?(j?.98:.84)*dip*T.MathUtils.smoothstep(s.height,3200,76000):0
      const pitch=elevation+Math.min(j?1.34:.72,rise)*(1-T.MathUtils.smoothstep(Math.abs(elevation),.16,1.32))
      const orbit=new T.Vector3()
      if(j&&!studio){
        const across=vector(s.sun).projectOnPlane(verticalAxis).normalize()
        across.applyAxisAngle(verticalAxis,azimuth-.15)
        orbit.copy(verticalAxis).multiplyScalar(Math.sin(pitch)).addScaledVector(across,-Math.cos(pitch)).multiplyScalar(distance)
      }else{
        orbit.setFromSphericalCoords(distance,Math.PI/2-pitch,azimuth)
        orbit.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,verticalAxis))
      }
      camera.position.copy(orbit).add(target)
      if(studio)camera.position.y=Math.max(room.group.position.y+1,camera.position.y)
      if(!studio&&s.height<distance*2)camera.position.y=Math.max(ground.y+1.5,camera.position.y)
      camera.near=Math.max(.08,distance*.001)
      camera.far=46000
      camera.lookAt(target)
      if(studio)camera.setViewOffset(width,height,designHorizontal,designOffset,width,height)
    }
    outer.clearViewOffset()
    if(!studio&&mode!=='map'){
      const pairView=mode==='formation'||mode==='reverse'
      const offset=clearTo?(height-clearTo-clearFrom)*.5:playback?(height-playback.top-playback.bottom)*.5:pairView&&aspect>=1?height*(height<=500?.139:width<=1050?.119:.083):s.capsule?(narrow?-height*.012:height*.035):narrow||(j||m)&&mode==='track'?0:s.landing?height*(height<460?.056:.018):m&&height<=500?height*.093:Math.min(52,height*.065)
      const compactFollow=s.twins?.twoLaunch&&mode==='chase'&&!narrow&&width<=1050
      const dx=compactFollow?-width*.158:pairView?(narrow?0:-width*(width<=1050?.082:.018)):s.landing&&height<460?-width*.064:
        (s.capsule||s.twins||s.landing&&mode!=='mounted'||m&&mode==='chase'||hiking&&mode!=='mounted')&&!narrow?-Math.min(124,width*.10):0
      camera.setViewOffset(width,height,dx,offset,width,height)
      outer.setViewOffset(width,height,dx,offset,width,height)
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
      if(route&&!j?.captured&&(!j||j.moonHeight>8e6)&&s.tick<route.arrival){
        // Wide transfers use the horizontal room. Leave the HUD and the
        // circular map framing unchanged when approaching perilune.
        const available=sidebar?sidebar.getBoundingClientRect():null
        const dx=available&&available.width<=width*.64?width-available.left:0
        const dy=available&&available.width>width*.64?height-available.top:0
        const left=sidebar||narrow?0:width<=730?width*.29+12:width<=1050?238:278
        room=Math.max(room,Math.min(width-dx-left,(height-dy)*2.1)*.99)
        if(!sidebar&&left){
          const short=height<=500
          if(short)room*=.82
          outer.setViewOffset(width,height,-left*.5,short?-height*.038:0,width,height)
        }
      }
      const span=j&&(j.captured||j.moonHeight<8e6)?1.08:!route&&!s.journey&&preview?.period?Math.min(105,Math.max(1,(1+preview.apoapsis/s.radius)/1.13)):1
      chart.position(s,basis,outer,azimuth,elevation,Math.max(1.24,zoom*3.7*height*span/Math.max(60,room)),preview,route)
    }else{
      outer.position.copy(vector(s.r)).add(camera.position).divideScalar(s.radius)
      outer.near=.00000035
      outer.far=100
      outer.quaternion.copy(camera.quaternion)
    }
    outer.updateProjectionMatrix()
    outer.updateMatrixWorld()
    chart.caption(outer,mode==='map',s,width,height)
  }
  let art:ReturnType<typeof orbitalCover>|undefined
  function cover(s:State,age:number,n:number,title:HTMLElement){
    resize()
    renderer.clear()
    basis.copy(three).multiply(q(s.site).invert())
    const spin=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),s.rotation)
    const globe=basis.clone().multiply(spin).multiply(inverse)
    const longitude=1.44+.085*Math.sin(age*.033),latitude=.25
    outer.position.set(Math.cos(latitude)*Math.cos(longitude),Math.sin(latitude),-Math.cos(latitude)*Math.sin(longitude))
      .multiplyScalar(1.27).applyQuaternion(globe)
    outer.up.copy(up).applyQuaternion(globe)
    outer.lookAt(0,0,0)
    outer.rotateZ(.2)
    outer.near=.005
    outer.far=20
    const limb=frameEarth(outer,n)
    atmosphere.clear()
    earth.sun.value.copy(vector(s.sun).normalize())
    earth.drift.value.set(0,0)
    sky.move(outer,(outer.position.length()-1)*s.radius,{s:{...s,storm:null}})
    renderer.render(far,outer)
    art??=orbitalCover()
    art.draw(renderer,age,n,limb,title)
  }
  function draw(s:State,route?:Route,path?:PlanetRoute){
    resize()
    renderer.clear()
    updateRocket(s)
    if(mode==='map'&&(s.planet||path)){
      const w=canvas.clientWidth,h=canvas.clientHeight
      chart.caption(outer,false,s,w,h)
      const {eye,arrival}=planetary.aim(s,path,preview,sidebar,basis,azimuth,elevation,zoom,w,h)
      if(arrival)mars?.render(renderer,eye,s,basis,true)
      renderer.render(planetary.scene,eye)
      return
    }
    planetary.hide()
    focus(s,route)
    lamp.target.position.set(0,0,0)
    if(lab&&hiking)lab.suit.getWorldPosition(lamp.target.position)
    // Distant launches can be farther apart than the light's depth range.
    // Keep contact shadows on the subject and expand as the buses close.
    const singleShadow=s.twins?.twoLaunch?T.MathUtils.smoothstep(s.twins.range,16,38):0
    if(pair&&s.twins)lamp.target.position.copy(pair.b.position)
      .lerp(pair.a.position,.5+singleShadow*(mode==='track'?-.5:.5))
    if(!low){
      const half=s.capsule?(s.capsule.sails>0?55:4):s.landing?5.8:s.planet?6.8:hiking?5.3:s.twins?T.MathUtils.lerp(Math.max(3,s.twins.range*.6+2.8),6.5,singleShadow):43
      const c=lamp.shadow.camera
      if(half!==c.right){
        Object.assign(c,{left:-half,right:half,top:half,bottom:-half})
        lamp.shadow.normalBias=s.capsule?.003:s.landing?.004:s.planet?.0018:hiking?.0012:s.twins?.002:.02
        c.updateProjectionMatrix()
      }
    }
    if(mode==='design'){
      landscape.visible=site.deck.visible=false
      carried.draw(camera,model)
      room.section(camera,frameHeight)
      lamp.position.set(-58,68,46)
      lamp.intensity=low?3.05:2.37
      soft.position.copy(up)
      soft.intensity=low?1.58:1.21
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
    let lit=T.MathUtils.smoothstep(cosine-horizon,-.014,.013)
    if(s.journey){
      const moonRay=project(s.journey.moon)
      const clearance=moonRay.angleTo(sunlight)-Math.asin(Math.min(1,s.journey.radius/s.journey.moonDistance))
      lit*=T.MathUtils.smoothstep(clearance,-.0047,.0047)
    }
    if(s.planet){
      const ray=project(s.planet.mars)
      const angle=ray.angleTo(sunlight)-Math.asin(Math.min(1,s.planet.radius/s.planet.distance))
      const angularSun=695700000/s.planet.solarRange
      lit*=T.MathUtils.smoothstep(angle,-angularSun,angularSun)
    }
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
    if(s.planet&&mars){
      if(s.planet.distance<2.4e9||mode==='track')mars.render(renderer,outer,s,basis,false)
      if(mode==='track')return
      renderer.clear(false,true,false)
    }
    if(s.journey&&moon&&(!soil?.root.visible||mode==='map')){
      moon.render(renderer,outer,s,basis,mode==='map')
      if(mode==='track'&&!s.landing)return
      renderer.clear(false,true,false)
    }
    if(mode==='map'){
      renderer.render(chart.group,outer)
      return
    }
    landscape.visible=distance<26000
    site.deck.visible=distance<1950
    site.deck.position.copy(ground)
    site.wind(s.world,s.padWind)
    site.light(1-daylight,distance,s.railYaw,0,sunlight)
    lamp.position.copy(sunlight).multiplyScalar(106).add(lamp.target.position)
    lamp.color.set(0xffc99a).lerp(new T.Color(0xfff6e9),1-Math.exp(-Math.max(0,cosine)*4)*thin)
    lamp.intensity=lit*(3.86-.72*thin)
    soft.position.copy(radial)
    soft.intensity=(.25+thin*.87+lit*.18+(s.twins?.34*lit:0))*(.24+.76*daylight)
    jets.group.visible=!s.planet&&!s.landing&&!s.capsule
    if(s.capsule&&returning){
      wake.mesh.visible=false
      returning.update(s,camera,vector,project)
      renderer.render(near,camera)
      return
    }
    if(s.landing){
      const d=s.landing
      const normal=vector(d.up)
      lamp.intensity=lit*4.07
      soft.position.copy(normal)
      soft.groundColor.set(0xc4b49d)
      soft.intensity=.39+.35*lit
      wake.mesh.visible=false
      renderer.render(near,camera)
      return
    }
    if(s.planet){
      const m=s.planet
      const flux=(149597870700/m.solarRange)**2
      const light=flux**.55
      lamp.intensity=lit*3.86*light
      const marsSide=m.distance<m.earthRange
      const beneath=marsSide?project(m.mars).normalize().negate():radial
      const size=marsSide?m.radius/m.distance:s.radius/m.earthRange
      soft.position.copy(beneath)
      soft.groundColor.set(marsSide?0xffb583:0xb2d3f2)
      soft.intensity=light*(.11+.18*lit+.56*size**2*Math.max(0,beneath.dot(sunlight)))
      wake.mesh.visible=false
      renderer.render(near,camera)
      return
    }
    jets.update(model,s,configuration.stages[s.active].tank===2,camera,ground)
    wake.update({s:{...s,met:s.time,tick:String(s.tick),releaseTick:'0'},ground,vector,
      shipPoint:v=>local(v).applyQuaternion(model.collection.quaternion).add(model.collection.position)},camera)
    renderer.render(near,camera)
  }
  function partZone(){
    if(!model||!modelDraft||mode!=='design')return []
    const point=(y:number,x=0)=>{
      const p=new T.Vector3(x,y,0).applyMatrix4(model.collection.matrixWorld).project(camera)
      return {x:(1+p.x)*canvas.clientWidth*.5,y:(1-p.y)*canvas.clientHeight*.5}
    }
    return model.ports.map(p=>({id:p.id,base:point(p.base),top:point(p.top),
      mid:point((p.base+p.top)*.5),edge:point((p.base+p.top)*.5,p.r)}))
  }
  function pick(x:number,y:number,slot=false){
    if(!model||mode!=='design')return
    const rect=canvas.getBoundingClientRect()
    const ray=new T.Raycaster()
    screen.set(2*(x-rect.left)/rect.width-1,1-2*(y-rect.top)/rect.height)
    ray.setFromCamera(screen,camera)
    const closest=ray.intersectObjects([...model.units.values()].filter(g=>g.visible),true).find(hit=>hit.object.visible)
    let o:T.Object3D|null=closest?.object??null
    const key=slot?'slot':'unit'
    while(o&&o.userData[key]===undefined)o=o.parent
    return o?.userData[key] as number|string|undefined
  }
  function turn(dx:number,dy:number){
    azimuth-=dx*.009
    if(hiking&&mode==='track')azimuth=T.MathUtils.clamp(azimuth,3.095-1.998,3.095+1.998)
    const groundCamera=mode==='track'&&!pair?.root.visible&&!onTransfer&&!hiking
    const limit=pair?.root.visible?1.15:1.43
    elevation=T.MathUtils.clamp(elevation+dy*.007,groundCamera?0:-limit,groundCamera?.75:limit)
  }
  function raise(px:number){
    if(mode!=='design'||!modelDraft)return
    const rect=document.getElementById('bayViewport')!.getBoundingClientRect()
    elevationFraction=T.MathUtils.clamp(elevationFraction+px*zoom/Math.max(80,rect.height*.87),0,1)
  }
  function isolate(key:string){
    const port=model?.ports.find(v=>v.id===key)
    if(!port||!frameHeight||mode!=='design')return
    elevationFraction=(port.base+port.top)*.5/frameHeight
    const rect=document.getElementById('bayViewport')!.getBoundingClientRect()
    const width=port.r*(rect.height/Math.max(1,rect.width))*3.35
    const depth=Math.max(2.5,port.r*3.65,modelDraft?.boosters?offset(modelDraft,catalogue!)*3.06:0)
    zoom=Math.min(1,Math.max(depth,width,(port.top-port.base)*1.42)/frameHeight)
  }
  function dolly(delta:number){
    if(mode==='mounted')fov=T.MathUtils.clamp(fov*Math.exp(delta),22,100)
    else{
      const min=mode==='design'&&modelDraft?Math.min(.87,(modelDraft.boosters?offset(modelDraft,catalogue!)+2.5:envelope(modelDraft,catalogue!)*.8)/Math.max(2.5,frameHeight)):mode==='map'?.35:.14
      zoom=T.MathUtils.clamp(zoom*Math.exp(delta),min,mode==='map'?60:4)
    }
  }
  const place=(held:Preview|undefined,s:State)=>{
    if(!held){carried.end();return}
    if(!catalogue||mode!=='design')return
    carried.show(held,draft=>vehicleModel(assets,configuration,s,low,{catalogue:catalogue!,draft}))
  }
  return {catalogue:(c:Catalogue)=>{catalogue=c},partZone,place,raise,isolate,
    pickSlot:(x:number,y:number)=>pick(x,y,true) as string|undefined,
    saveCamera,replayArea,cover,art:()=>art?.report(),atlas:earth.day.image as HTMLImageElement,draw,prepareMoon,prepareMars,prepareLanding,forecast,contact:companion.set,rendezvous:chart.rendezvous,trail:chart.trail,fleet:chart.display,rebuild,pick:(x:number,y:number)=>pick(x,y) as number|undefined,switchTo,turn,dolly,backend,mode:()=>mode,reset:()=>switchTo(mode),
    mix:(s:State,rate:number)=>mode==='map'||mode==='design'||s.journey||s.planet?undefined:listen(s,camera,ground,rate,s.capsule?Math.hypot(...relative(s)):undefined),
    optics:()=>fov,setLens:(degrees:number)=>{fov=degrees},
    stats:()=>({backend,mode,low,hardware:model.dimensions(),placement:carried.inspect(),hall:mode==='design'?room.inspect():undefined,fuselage:flightBounds(),assembly:mode==='design'?assemblyY():undefined,formation:companion.stats(camera),capsule:returning?.root.visible?returning.stats():undefined,ground:soil?.stats(),lander:lander?.root.visible?lander.stats():undefined,lab:lab?.map.visible?{
        screen:lab.suit.getWorldPosition(new T.Vector3()).project(camera).toArray(),
        position:lab.suit.position.toArray(),visible:lab.suit.visible}:undefined,moon:onTransfer&&!probe?.root.visible?moon?.stats():undefined,
      mars:probe?.root.visible?mars?.stats():undefined,probe:probe?.root.visible?probe.stats():undefined,
      planetary:planetary.stats(),saathi:pair?.root.visible?[pair.a,pair.b].map(node=>({
        position:node.position.toArray(),rotation:node.quaternion.toArray(),
        screen:node.position.clone().project(camera).toArray()})):undefined,trail:mode==='map'?chart.samples():0,meetingPoints:mode==='map'?chart.meetingPoints():0,traffic:mode==='map'?chart.traffic():0,calls:renderer.info.render.drawCalls,azimuth,elevation,zoom,fov:mode==='design'?camera.fov:fov,
      units:[...model.units.values()].filter(o=>o.visible).map(o=>o.userData.unit),wake:wake.report()})}
}
export type Scene=Awaited<ReturnType<typeof openScene>>
