import {stageLighting} from './stage-lighting'
import {breeze,seaAmbience} from './acoustics'
import {deckLight} from './deck-light'
import {motorFinish} from './motor-finish'
import {contactLight} from './contact-light'
import {bayRadiosity} from './bay-radiosity'
import {armLight} from './arm-light'
import {bounce} from './bounce'
import {cloudSampler,discLight} from './earthshine'
import {hullLight} from './hull-light'
import {moonLight} from './moon'
import * as T from 'three/webgpu'
import {coastalAir} from './coastal-air'
import {transferRig} from './transport'
import {fittingRoom} from './fitting'
import {peninsulaLayers,earthLayers} from './earth'
import {remoteTest,shot} from './direction'
import {loadAssembly,loadVehicle,local,wingRig,gridRig} from './assembly'
import {createRenderer,low,options,openingMark} from './platform'
import {Frame} from './coordinates'
import {groundMotion} from './ground'
import {Cameras,flightView,carrier,recoveryShot,ingressTicks,type CameraName} from './cameras'
import {liftLighting} from './lift'
import {towerLight} from './pad-light'
import {workStandards} from './first-light'
import {parkedFirst} from './first'
import {weatherPad} from './apron'
import {buildSite} from './site'
import {createSky} from './sky'
import {openingEarth} from './opening-earth'
import {orbitalCover} from './orbital-cover'
import {SeatPages} from './seat-pages'
import {installCabin} from './cabin'
import {exhaust} from './exhaust'
import {recoveryAssets,recoveryModel} from './recovery'
import {isCabin} from './cabin-lens'
import type {Snapshot,Pilot} from './pilot'

export async function openWorld(canvas:HTMLCanvasElement,pilot:Pick<Pilot,'couches'|'state'|'landing'>,priority?:Promise<unknown>) {
  const shadeAt=23
  // Only the automated geographic check needs an unobstructed flight globe.
  const landmarkProbe=options.has('manual')&&options.has('probe')&&options.has('landmarks')
  const [{renderer,backend,resize,outputSize},planet]=await Promise.all([
    createRenderer(canvas),landmarkProbe?undefined:openingEarth()
  ])
  const parallelShaders=backend==='WebGPU'||('parallel' in renderer.backend&&!!renderer.backend.parallel)
  renderer.autoClear=false
  renderer.toneMapping=T.NeutralToneMapping
  renderer.setClearColor(0x000103,1)
  const near=new T.Scene(),far=new T.Scene()
  const loader=new T.TextureLoader()
  const aerosol=coastalAir()
  const groups=['rocket','pad','weather','island','region','terrain','crew','effects'] as const
  type Resource=typeof groups[number]
  const complete=new Set<Resource>()
  const track=<V>(id:Resource,p:Promise<V>)=>p.then(v=>{complete.add(id);return v})
  const progress=()=>({done:complete.size,total:groups.length})
  async function loadGlobe(){
    const [earth,detail,regional,peninsula]=await Promise.all([
      track('weather',earthLayers()),island,track('region',loader.loadAsync('/region.jpg')),peninsulaLayers(low)
    ])
    // A22: L2A TCI values encode reflectance up to 0.25, without sRGB decoding.
    detail.colorSpace=regional.colorSpace=T.NoColorSpace
    const sky=createSky(low,earth,detail,regional,peninsula,aerosol)
    const coverage=cloudSampler(earth.air.image as HTMLImageElement)
    far.add(sky.dome)
    return {earth,detail,sky,coverage}
  }
  const pageLoaded=document.readyState==='complete'?Promise.resolve():
    new Promise<void>(resolve=>window.addEventListener('load',()=>resolve(),{once:true}))
  // Avoid running all the large coastal downloads against the simulator.
  const loaded=Promise.all([pageLoaded,priority])
  let globe:Awaited<ReturnType<typeof loadGlobe>>|undefined
  const island=track('island',loaded.then(()=>loader.loadAsync('/shar.jpg')))
  const climate=loaded.then(loadGlobe).then(value=>globe=value)
  if(landmarkProbe)await climate
  let indirect=options.get('indirect')!=='0'
  let reflected:ReturnType<typeof discLight>|null=null
  const zenith=new T.Color(.029,.044,.068),nadir=new T.Color()
  const cameras=new Cameras(canvas)
  const {map,camera}=cameras
  const bloom=options.get('bloom')!=='0'
  const shutter=options.get('shutter')!=='0'
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const fixed=options.get('exposure')==='1'
  let film=false,exposure=1
  const contact=contactLight(renderer,camera,low)
  if(!low)near.environment=bounce(false)
  const horizonLight=new T.Vector3(),crossSky=new T.Vector3()
  const ambient=new T.HemisphereLight(0xbcd9ff,0x7a675c,1.5)
  const moon=moonLight()
  const lunarFill=new T.Color(),lunarBounce=new T.Color()
  const skyKey=new T.DirectionalLight(0xc0dfff,0)
  near.add(skyKey,skyKey.target)
  const sun=new T.DirectionalLight(0xffebd8,2)
  const beam=new T.Color(),geometric=new T.Color()
  const flood=new T.DirectionalLight(0xffdcac,1.37)
  const padKey=new T.SpotLight(0xf2f7ff,0,125,.595,.51,2)
  near.add(padKey,padKey.target)
  near.fogNode=aerosol.node
  near.add(ambient,sun,sun.target,flood,flood.target)
  const lamps=[[0,12.46,2.03,2.1,3.4],[0,9.78,2.49,8,5.8],[0,9.70,40.02,7,5.8]].map(([e,n,u,p,d],index)=>{
      const lamp=new T.PointLight(index===0?0xe8f5ff:0xffe7d5,p,d)
      lamp.position.copy(local([e,n,u]))
      return lamp
    })
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=low?T.BasicShadowMap:T.PCFShadowMap
  sun.castShadow=true
  sun.shadow.mapSize.setScalar(low?512:1536)
  Object.assign(sun.shadow.camera,{left:-31,right:31,top:31,bottom:-31,near:4,far:168})
  sun.shadow.camera.updateProjectionMatrix()
  if(!low){
    padKey.castShadow=true
    padKey.shadow.mapSize.setScalar(1536)
    padKey.shadow.camera.near=5
    padKey.shadow.normalBias=.026
    padKey.shadow.bias=-.00008
    flood.castShadow=true
    flood.shadow.mapSize.set(2048,2048)
    Object.assign(flood.shadow.camera,{left:-46,right:46,top:46,bottom:-46,near:2,far:200})
    flood.shadow.camera.updateProjectionMatrix()
    flood.shadow.normalBias=.012
    flood.shadow.bias=-.00009
  }
  const landscape=new T.Group()
  const pupil=new T.Vector3()
  let filmLights:ReturnType<typeof stageLighting>|undefined
  const pages=new SeatPages()
  let seatsReady=false
  function renderLocal(){
    if(!filmLights&&cameras.composition&&options.get('lightsets')!=='0')
      filmLights=stageLighting(near)
    const scene=filmLights?.select()??near
    // Distant observers can be a planet diameter away from the vehicle.
    // Rebase in doubles before the GPU rounds model and view matrices
    // independently. Preserve the flight frame for input, audio and probes.
    if(camera.position.lengthSq()<1e6){
      renderer.render(scene,camera)
      return
    }
    pupil.copy(camera.position)
    near.position.copy(pupil).negate()
    // The hemisphere light uses a direction encoded as a world position.
    ambient.position.add(pupil)
    camera.position.set(0,0,0)
    try {
      renderer.render(scene,camera)
    }finally{
      camera.position.copy(pupil)
      ambient.position.sub(pupil)
      near.position.set(0,0,0)
      camera.updateMatrixWorld()
      near.updateMatrixWorld(true)
    }
  }
  openingMark('assets')
  const recovery=track('crew',loaded.then(()=>recoveryModel(low)))
  const hardware=track('pad',loaded.then(()=>loadAssembly(low,track('rocket',loadVehicle(low)))))
  const terrain=track('terrain',island.then(detail=>buildSite(low,detail)))
  const ready=Promise.all([hardware,terrain,climate,recovery]).then(async([m,site])=>{
    const {earth}=globe!
    openingMark('vehicle')
    const apron=weatherPad(m.pad,m.objects.get('MOUNT')!,site.grain,site.hallSun)
    landscape.add(m.pad,site.root)
    m.pad.add(...lamps)
    cameras.tower.copy(local(m.parts.get('SLP')!.sockets.towerCam))
    cameras.parts=m.parts
    cameras.sockets=m.parts.get('CM')!.sockets
    // Preserve an untouched, shallow-buffer copy before adding dynamic instruments.
    const blueprint={ship:m.ship.clone(true),parts:m.parts}
    const cabin=installCabin(m,low,pages)
    const [effects,rescue]=await Promise.all([
      track('effects',exhaust(m,low,earth.air)),recoveryAssets(low,cabin.reflection,recovery)
    ])
    openingMark('crew')
    near.add(rescue.scene,effects.bay.group)
    near.add(m.ship,landscape,site.deck,...effects.bank,effects.wake,effects.plume,effects.fabric.group,effects.water.mesh,effects.water.impact)
    const wings=wingRig(m.objects.get('SM')!)
    cameras.wingBoxes=wings.boxes
    const grids=gridRig(m.objects.get('ES')!)
    const [bottom,top]=m.parts.get('FLP.Wires')!.bounds_enu.map(local)
    const wireSpan={bounds:new T.Box3().setFromPoints([bottom,top]),
                    inverse:new T.Quaternion(),mesh:m.objects.get('FLP.Wires')!}
    const standard=workStandards(m.pad,m.objects.get('FLP.Light')!,m.parts.get('FLP.Light')!,low)
    const arm=armLight(m,rescue.parts,site.grain,low,options.get('indirect')!=='0')
    const parts={effects,rescue,m,cabin,arm,hull:hullLight(m,site.grain,effects.fabric.skirt),apron,blueprint,site,wings,grids,wireSpan,standard,
            motor:motorFinish(m,site.grain,low),
            towerLight:towerLight(m.objects.get('LPS')!,low),
            fitting:fittingRoom(rescue.parts,low),transport:transferRig(m.pad,rescue.parts,low),
            deck:deckLight(rescue.parts,site.grain),car:liftLighting(m.objects.get('LIFT')!),
            motion:groundMotion(m),clear:remoteTest(m.objects)}
    openingMark('assembled')
    return parts
  })
  // The caller awaits this same promise on entry. A failure while the player
  // browses other game modes must not become an unhandled rejection.
  void ready.catch(()=>{})
  let model:Awaited<typeof ready>|undefined
  let bay:ReturnType<typeof bayRadiosity>|undefined
  // On the title screen there is a real initial pad state, but no crew
  // aboard. Prepare just the exterior pipelines while the user reads.
  // Only the title sky is rendered. Launch repeats the visibility check
  // at the actual countdown state and submits every draw before T-5.
  let standby:Promise<void>|undefined
  function prepareTitle(f:Snapshot,allowed:()=>boolean){
    if(!parallelShaders||f.phase!=='pad'||standby)return
    standby=ready.then(async assets=>{
      if(model||!allowed())return
      const previous=cameras.mode
      let compile
      try{
        openingMark('title.start')
        model=assets
        if(options.get('lightsets')!=='0')filmLights??=stageLighting(near)
        cameras.mode='chase'
        compile=draw(f,false,0,false,false,'prepare')
      }finally{
        cameras.mode=previous
        model=undefined
      }
      await compile
      openingMark('title.ready')
    }).catch(e=>console.warn('Launch preparation deferred until play.',e))
  }
  const enter=async()=>{await standby;model=await ready}
  function set(mode:CameraName){cameras.mode=mode;cameras.reset()}
  const manualFrames=options.has('manual')
  let art:ReturnType<typeof orbitalCover>|undefined
  // Pure menu animation. It has no mission state or mission clock.
  function opening(elapsed:number){
    if(!planet)return
    const title=document.querySelector<HTMLElement>('#home section')
    if(!title)return
    renderer.clear()
    art??=orbitalCover(planet)
    art.draw(renderer,elapsed,title)
  }
  function draw(f:Snapshot,home:boolean,elapsed:number,inspect=false,directed=false,compile?:'prepare'|'landing') {
    // Three caches shadows per camera per renderer frame. Inspection,
    // seeks and film shutter samples can share one display interval.
    // Start each sampled pose on its own frame without advancing time.
    if((manualFrames||cameras.composition)&&!compile)renderer.updateFrame(0)
    const frame=new Frame(f)
    reflected=null
    if(home&&planet){
      cameras.home(elapsed,frame)
      if(!inspect)opening(elapsed)
      else if(!compile)renderer.clear()
      return
    }
    if(!globe)return
    const {earth,sky,coverage}=globe
    const global=home || cameras.mode==='map'
    // Three's V grows northward. Compensate eastward surface
    // displacement in longitude using the site latitude.
    const [east,north,layer]=f.cloudDeck
    const circumference=2*Math.PI*(f.radius+layer)
    const cosLat=Math.hypot(f.origin[0],f.origin[1])/Math.hypot(...f.origin)
    earth.drift.value.set(-east/(circumference*cosLat),-2*north/circumference)
    if(!compile)renderer.clear()
    if(model&&!home&&!inspect&&f.role===1&&f.prep&&!f.prep.trip){
      const space=model.fitting.draw(f,cameras,frame)
      const render=()=>renderer.render(space,camera)
      if(!cameras.composition?.finish?.(render,!!contact)){
        if(contact)contact(render)
        else render()
      }
      return
    }
    if(global) {
      aerosol.clear()
      if(home)cameras.home(elapsed,frame)
      else cameras.globe(frame)
      earth.sun.value.copy(frame.light)
      sky.move(map,(map.position.length()-1)*f.radius,frame)
      if(!inspect)renderer.render(far,map)
      if(home)return
    }
    if(!model)return
    const {effects,m}=model
    const pad=frame.ground
    landscape.position.copy(pad)
    m.pad.quaternion.copy(frame.rail)
    m.objects.get('ARM')!.rotation.y=f.arm*Math.PI/2
    m.objects.get('UMB')!.rotation.y=-f.umbilical*Math.PI/2
    const enclosure=m.parts.get('FLP.MST')!
    const retracted=cameras.review?cameras.firstParkedReview:!!f.field||parkedFirst(cameras.mode)
    m.objects.get('FLP.MST')!.position.copy(local(retracted?enclosure.sockets.Park:enclosure.pivot_enu))
    model.motion.pad(f)
    model.apron.update(f.storm?.extinction??0)
    model.transport.update(f)
    if(directed){
      const active=shot(frame,()=>model!.clear(frame,camera.aspect<.8))
      if(active!==cameras.mode)set(active)
    }
    if(!global && !cameras.place(frame,directed)){set('chase');cameras.place(frame)}
    const padDistance=camera.position.distanceTo(pad)
    landscape.visible=padDistance<27000
    m.objects.get('LIFT')!.position.y=f.access.feet[2]
    m.objects.get('GATE')!.position.y=m.parts.get('GATE')!.pivot_enu[2]+f.access.feet[2]+1.15*f.access.gate
    model.car(f.access.feet[2])
    lamps[0].position.y=2.03+f.access.feet[2]
    for(const part of f.parts){
      if(part.attached||part.pending){
        model.motion.stack(f,part,frame.ship)
        continue
      }
      const object=m.objects.get(part.id)!
      const pivot=local(m.parts.get(part.id)!.pivot_enu)
      const position=frame.point(part.r)
      object.quaternion.copy(frame.orientation(part.q))
      object.position.copy(pivot).sub(local(part.station)).applyQuaternion(object.quaternion).add(position)
      object.visible=part.landed===null&&camera.position.distanceToSquared(object.position)<=1e9
    }
    model.motor(f,camera)
    model.site.wind(f.world,f.padWind)
    const cabinView=isCabin(cameras.mode)
    const crewVisible=f.boarded&&(cabinView||(!f.access.sealed&&camera.position.lengthSq()<85*85))
    const closed=cabinView&&f.access.sealed
    const covered=closed&&f.parts.some(p=>p.id==='ES'&&(p.attached||p.pending))
    if(covered)landscape.visible=false
    const transfer=model.rescue.update(frame,cameras.mode==='seat'?f.crew:0,crewVisible?pilot.couches:undefined)
    model.deck(f,indirect)
    model.wings.apply(f.habitat)
    model.grids.apply(f.escape)
    const onArm=cameras.mode==='walk'&&(f.access.feet[2]>34||compile==='landing')&&!f.field
    model.cabin.update(f,cameras.mode,transfer||onArm,f===pilot.state?pilot.landing:undefined)
    if(inspect||global)return
    // The 12 mm overhead lines break up into dark speckles at distance.
    // A sphere included the observer under the overhead wires. Instead
    // measure to the near edge of the pad-aligned box. Use the widest
    // off-axis ray so a shifted or zoomed view retains resolvable spans.
    const wires=model.wireSpan
    const at=eye.subVectors(camera.position,pad).applyQuaternion(wires.inverse.copy(frame.rail).invert())
    const optics=camera.projectionMatrix.elements
    const corner=Math.hypot(1,(1+Math.abs(optics[8]))/optics[0],(1+Math.abs(optics[9]))/optics[5])
    const focal=.5*canvas.height*optics[5]
    wires.mesh.visible=.012*focal*corner>=.22*wires.bounds.distanceToPoint(at)
    const localSun=frame.light
    const height=(map.position.length()-1)*f.radius
    const pupilUp=map.position.clone().normalize()
    const sunElevation=pupilUp.dot(localSun)
    // A site lens may still be near the launch complex while the vehicle
    // is over another continent. Use the observer's geometric horizon.
    const distantSite=padDistance<27000&&height<6000&&camera.position.lengthSq()>1e8
    const subjectUp=distantSite?pupilUp:frame.up
    const daylight=T.MathUtils.smoothstep(sunElevation,-.16,.17)
    const groundLight=1-T.MathUtils.smoothstep(f.altitude,100,480)
    const air=1-T.MathUtils.smoothstep(height,2500,60000)
    // Change the lighting region with the physical camera crossing.
    // The pilot boards at the beginning of the move, outside the shroud.
    const crossing=cabinView&&cameras.ingress!==undefined&&Number(f.tick)-cameras.ingress<ingressTicks&&f.phase==='pad'&&!f.access.door&&!f.access.sealed
    const inside=crossing?T.MathUtils.smoothstep(Number(f.tick)-cameras.ingress!,9,shadeAt):+cabinView
    const entry=onArm||crossing
    const open=cabinView&&f.phase==='pad'&&f.access.manual&&!f.access.sealed
    for(const lamp of lamps)lamp.visible=cameras.mode==='walk'||(crossing&&inside<1)
    lamps[2].intensity=7*(1-inside)
    model.arm.update(f,entry||open,inside,onArm)
    const cosine=subjectUp.dot(localSun)
    const exterior=!f.yard?.live&&!f.field&&!cabinView&&cameras.mode!=='walk'
    // Keep the three finite-range work lamps registered even as the pad
    // leaves the view. Their hard cutoff is at most 21 m from the bulbs.
    const climb=exterior&&['pad','countdown','ascent'].includes(f.phase)&&!f.escape?.exercise
    model.site.deck.position.copy(pad)
    // At the seat, the launch tower's downward spots have no direct
    // path to the pilot. The arm still lights the moving hatch itself.
    model.site.deck.visible=climb||landscape.visible&&padDistance<5600&&!(open&&inside===1)
    const dawn=effects.twilight(cosine)*Math.exp(-Math.max(0,distantSite?height:f.altitude)/12000)
    const dusk=dawn*(exterior?T.MathUtils.smoothstep(f.altitude,12,85):1-groundLight)
    horizonLight.copy(localSun).addScaledVector(subjectUp,-cosine).normalize()
    crossSky.crossVectors(subjectUp,horizonLight)
    ambient.position.set(0,1,0)
    if(dusk>0)ambient.position.copy(subjectUp).addScaledVector(horizonLight,1.24*dusk)
      .addScaledVector(crossSky,.48*dusk).normalize()
    ambient.color.set(0xbcd9ff)
    ambient.groundColor.set(0x7a675c)
    ambient.intensity=.28+air*(.69+daylight*.83)+groundLight*.4+.64*dusk
    const cloud=f.storm?.overcast??0
    moon.update(frame,map.position,sunElevation,height,cloud)
    const beta=f.storm?(cameras.mode==='remote'?f.storm.lensExtinction:f.storm.extinction):0
    ambient.intensity*=1-.57*cloud
    effects.bay.cover(pad,camera.position,f.yard?.gate??0,ambient)
    const enclosed=!!f.yard?.live&&effects.bay.group.visible
    if(enclosed&&indirect)bay??=bayRadiosity(m.objects.get('SVAB')!,model.site.grain,low)
    bay?.apply(enclosed&&indirect?effects.bay.group.userData.power:0)
    // Sun map follows the physical camera carrier after it leaves the stack.
    // Centre the frustum on the hardware. Updating the pupil must not rotate the Sun.
    sun.target.position.set(0,0,0)
    if(flightView(cameras.mode)){
      const body=carrier(cameras.mode,f)
      if(!body.attached&&!body.pending)sun.target.position.copy(frame.point(body.r))
    }
    const returning=f.rig.start!==null&&f.sea.touch===null&&!flightView(cameras.mode)
    if(returning)sun.target.position.addScaledVector(frame.up,17)
    const shotAt=['chase','director'].includes(cameras.mode)?recoveryShot(f):null
    if(shotAt)sun.target.position.copy(frame.point(shotAt.centre))
    let extent=flightView(cameras.mode)?15:returning?37:shotAt?Math.max(11,shotAt.width*.7):31
    let mobileRange=Infinity
    if(padDistance<2600&&!flightView(cameras.mode)){
      const hall=frame.padPoint(local(m.parts.get('FLP.PIF')!.pivot_enu))
      hall.y+=33
      const tower=frame.padPoint(local(m.parts.get('FLP.MST')!.pivot_enu))
      tower.y+=38
      mobileRange=camera.position.distanceTo(tower)
      if(mobileRange<320){
        sun.target.position.copy(tower)
        extent=55
      }else if(camera.position.distanceToSquared(hall)<320*320){
        sun.target.position.copy(hall)
        extent=51
      }
    }
    const trip=f.prep?.trip
    if(trip&&f.role===1){
      const ride=trip.stage==='parked'||trip.stage==='ride'
      sun.target.position.copy(frame.padPoint(local(ride?trip.rear:trip.feet))).y+=1.27
      extent=ride?11:18
    }
    // A ground observer can still be at the pad when the primary is
    // thousands of kilometres away. Centre this shadow map on the yard
    // instead of spending the entire map on the unseen orbiting stack.
    const yardShadow=distantSite&&padDistance<540
    if(yardShadow){
      sun.target.position.copy(pad).addScaledVector(subjectUp,24)
      extent=127
    }
    // Match depth bias to the footprint of a texel. The wide view
    // spans four times as much ground as the tracking view.
    sun.shadow.normalBias=yardShadow?(low?.29:.095):(low?.11:.04)
    sun.shadow.bias=yardShadow?(low?-.00125:-.00042):(low?-.00042:-.00016)
    model.standard(localSun.y,mobileRange)
    model.towerLight(camera,localSun.y,padDistance,beta)
    if(sun.shadow.camera.right!==extent){
      Object.assign(sun.shadow.camera,{left:-extent,right:extent,top:extent,bottom:-extent,far:yardShadow?410:168})
      sun.shadow.camera.updateProjectionMatrix()
    }
    sun.position.copy(sun.target.position).addScaledVector(localSun,yardShadow?205:90)
    // Fade from the local lighting rig to the curved optical path. The
    // mission reports geometric centre visibility even during partial sunrise.
    const visible=distantSite?cosine>=-Math.sqrt(Math.max(0,1-1/map.position.lengthSq())):f.sunlit
    geometric.setScalar(Number(visible))
    const limb=distantSite?0:T.MathUtils.smoothstep(f.altitude,14000,25000)
    if(limb)effects.sunBeam(f.radius,f.altitude,cosine,f.sunAU,beam).lerp(geometric,1-limb)
    else beam.copy(geometric)
    // Keep the exterior rig through liftoff, fading pad lights and first
    // sunlight. Changing the light list rebuilds every lit material, even
    // when the new light has barely reached the vehicle. Skip the shadow
    // passes for dark lamps while retaining their shader bindings.
    const sunlight=beam.r>1e-5
    // The same directional shadow map can serve the lunar source when
    // direct sunlight has faded. Keep the flight's solar vector untouched.
    const moonKey=exterior&&!sunlight?moon.key:0
    sun.visible=climb||sunlight||moonKey>0
    sun.shadow.autoUpdate=sunlight||moonKey>0
    // Low-angle diffuse sky on the curved airframe before direct sunrise.
    // The source tracks the solar azimuth, independently of camera orbit.
    skyKey.target.position.copy(sun.target.position)
    skyKey.position.copy(skyKey.target.position).addScaledVector(horizonLight,80)
      .addScaledVector(subjectUp,23)
    skyKey.intensity=2.3*dusk*(1-cloud)
    if(skyKey.intensity<=.001)skyKey.intensity=0
    skyKey.visible=climb||skyKey.intensity>0&&!cabinView
    sun.intensity=sunlight?3.45*Math.exp(-3.2*cloud):0
    sun.color.set(0xfff4e4).lerp(new T.Color(0xffb470),air*(1-daylight)).multiply(beam)
    if(moonKey>0){
      sun.position.copy(sun.target.position).addScaledVector(moon.direction,90)
      sun.color.set(0xd6e5ff)
      sun.intensity=moonKey
    }
    flood.position.set(-52,47,47).applyQuaternion(frame.rail).add(pad)
    flood.target.position.copy(pad).y+=24
    const table=f.yard?.live?effects.bay.padFill(pad.length()):T.MathUtils.smoothstep(mobileRange,205,350)
    // A remote splashdown used to inherit the launch floodlight's
    // ambient reduction even though its 125 m spot could not reach it.
    const padInfluence=1-T.MathUtils.smoothstep(padDistance,2200,3600)
    flood.intensity=(2.6-daylight*1.55)*groundLight*table*padInfluence
    if(entry||cabinView){
      flood.intensity*=.23*(1-inside)
      ambient.intensity=T.MathUtils.lerp(ambient.intensity*.73,.38,inside)
      // The directional lamp has no aperture mask. Block it at the sealed
      // shell and let the two ports admit their own light instead.
      if(closed||(cabinView&&f.phase==='pad'&&inside===1))sun.visible=false
    }
    if(!cabinView)ambient.intensity*=1-.72*model.rescue.shelter(camera.position)
    // A finite bank illuminates the stack, leaving more distant masts
    // and trees in ambient light. Keep the hall and crew lights separate.
    padKey.visible=climb||exterior&&flood.intensity>0
    padKey.shadow.autoUpdate=flood.intensity>0
    if(padKey.visible){
      padKey.position.set(-40,35,40).applyQuaternion(frame.rail).add(pad)
      padKey.target.position.copy(flood.target.position)
      padKey.intensity=4200*flood.intensity
      ambient.intensity*=1-.59*groundLight*(1-daylight)*padInfluence
    }
    flood.visible=!padKey.visible&&flood.intensity>0
    // Only the infinite approximation needs an artificial spill mask.
    // The finite pad bank already falls off with range. Keep the sky return.
    const spill=flood.visible?groundLight*(1-daylight)*padInfluence:0
    model.site.light(spill,padDistance,f.railYaw,inside,localSun)
    if(near.environment){
      near.environmentIntensity=T.MathUtils.lerp(air*(.19+daylight*.40)*(1-cloud*.48),
        (closed||f.phase==='pad')?.095:.29,inside)
      ambient.intensity*=.88
    }
    // Replace the pad's warm ground response as air thins. Use the
    // vehicle's zenith, not the camera direction. A long lens at the
    // pad and an orbital window remain in their own lighting regimes.
    if(exterior&&!distantSite&&f.altitude>14000){
      const a=T.MathUtils.smoothstep(f.altitude,14000,95000)
      reflected=discLight(f,coverage,earth.drift.value.x,earth.drift.value.y)
      const gain=indirect ? .82 : 0
      nadir.setRGB(.021+gain*reflected.r,.029+gain*reflected.g,.046+gain*reflected.b)
      ambient.position.lerp(subjectUp,a).normalize()
      ambient.color.multiplyScalar(ambient.intensity).lerp(zenith,a)
      ambient.groundColor.multiplyScalar(ambient.intensity).lerp(nadir,a)
      ambient.intensity=1
    }
    if(moonKey>0){
      // Above the atmosphere preserve the dark side and give the
      // Earth-facing panels a very weak cool bounce. At sea the sky
      // hemisphere follows local vertical, even far from the launch pad.
      const thin=T.MathUtils.smoothstep(f.altitude,26000,85000)
      ambient.position.lerp(subjectUp,Math.min(1,moonKey*3)).normalize()
      ambient.color.add(lunarFill.setRGB(.14,.19,.27).multiplyScalar(thin*moonKey))
      ambient.groundColor.add(lunarBounce.setRGB(.11,.16,.24).multiplyScalar(thin*moonKey))
      const seaAir=1-T.MathUtils.smoothstep(f.altitude,400,2600)
      ambient.intensity*=1-.29*seaAir*Math.min(1,2.4*moonKey)
    }
    if(closed&&!covered&&indirect&&f.altitude>14000)
      reflected=discLight(f,coverage,earth.drift.value.x,earth.drift.value.y)
    model.cabin.windows.update(frame,cabinView,reflected,daylight,air,cloud)
    model.hull(frame,reflected,daylight)
    aerosol.update(camera,localSun,height,padDistance,daylight,cloud,beta)
    effects.update(frame,camera,exterior,closed)
    model.apron.illuminate(effects.ducts,frame.ground,frame.rail)
    effects.entry.update(frame,camera)
    effects.fabric.update(frame,camera,canvas.height)
    effects.water.update(frame,camera,shotAt?.subject==='boat',model.rescue.search.beam,moon)
    earth.sun.value.copy(localSun)
    sky.move(map,height,frame,moon)
    if(compile)return renderer.compileAsync(filmLights?.select()??near,camera)
    const drawScene=()=>{
      renderer.render(far,map)
      renderer.clear(false,true,false)
      renderLocal()
    }
    // Exposure follows the crossing, then the loss of the opening.
    // Use the pilot's progress so a paused tick or restored pose is stable.
    const adapted=f.phase==='pad'&&f.access.manual&&cabinView
      ?1+inside*(.054+.074*(1-f.access.travel)):1
    // Keyed lenses own exposure, including the deep-focus path where the
    // optional optical pass is bypassed. The boarding view keeps adaptation.
    // An unkeyed chase camera opens up in the thin air before sunrise.
    // Derive the response from this snapshot so a seek repeats the exposure.
    const duskRide=cameras.mode==='chase'&&f.phase==='ascent'&&exterior&&!distantSite
      ?T.MathUtils.smoothstep(f.altitude,30000,50000)*(1-T.MathUtils.smoothstep(beam.g,0,.89)):0
    const darkRide=cameras.mode==='chase'&&!distantSite&&f.home.entry!==null
      ?moonKey*(1-T.MathUtils.smoothstep(f.entry.heatWm2,2000,55000))*
        (.35+1.62*T.MathUtils.smoothstep(f.altitude,7000,85000)):0
    // Open the lens as the illuminated disc below the transfer orbit
    // recedes. Limit the gain in eclipse. No fill lamp or camera-facing Sun.
    const meter=cameras.mode==='chase'&&exterior&&!distantSite&&reflected&&f.role===1&&f.attached===48
      ?T.MathUtils.smoothstep(f.habitat.deployed,0,1)*(1-T.MathUtils.smoothstep(f.turns,.94,1))*
        (1-T.MathUtils.smoothstep(reflected.power,.05,.75)):0
    exposure=cameras.composition?renderer.toneMappingExposure:fixed?1:directed?1.055:
      adapted*(1+1.85*duskRide+.9*darkRide)*2**(1.12*meter)
    film=directed&&!!contact&&bloom
    if(contact){
      if(film)renderer.getDrawingBufferSize(contact.optics.size.value)
      contact.optics.place(frame,m,camera,film&&shutter&&!reduced.matches&&exterior&&!cabinView&&!onArm)
    }
    if(cameras.composition?.finish?.(drawScene,contact&&enclosed?'assembly':
        !!contact&&(cabinView||onArm||shotAt?.subject==='egress')))return
    // Limit the extra half-resolution depth pass to subjects close enough
    // to resolve panel gaps. A long shot across the ocean gains little from it.
    const contactScale=enclosed?'hall':cabinView||onArm||shotAt?.subject==='egress'?'cabin':
      cameras.mode==='walk'||flightView(cameras.mode)||shotAt&&shotAt.width<32||
      (camera.position.lengthSq()<54*54&&!distantSite)?'hull':'off'
    if(directed){
      // Confine the film response to this draw. The flight camera and the
      // mission-control tracker can render different views in one frame.
      renderer.toneMapping=T.ACESFilmicToneMapping
      renderer.toneMappingExposure=exposure
      try{
        if(contact&&bloom)contact(drawScene,true,contactScale)
        else drawScene()
      }finally{
        renderer.toneMapping=T.NeutralToneMapping
        renderer.toneMappingExposure=1
      }
    }else{
      renderer.toneMappingExposure=exposure
      try{
        if(contact&&contactScale!=='off')contact(drawScene,false,contactScale)
        else drawScene()
      }finally{renderer.toneMappingExposure=1}
    }
  }
  async function prepareGround(f:Snapshot){
    if(!model||cameras.review||cameras.composition)return
    if(cameras.mode==='walk'&&!f.field&&f.access.feet[2]===0){
      // Crossing the upper landing brings the vehicle and arm lamps into
      // view together. Prepare from the two model sockets without moving
      // the player, drawing a frame or advancing the lift.
      if(options.get('lightsets')!=='0')filmLights??=stageLighting(near)
      const [e,n]=model.m.parts.get('LIFT')!.sockets.floor
      const [x,y,height]=model.m.parts.get('ARM')!.sockets.crossing
      cameras.review=(frame,lens)=>{
        lens.position.copy(frame.padPoint(local([e,n,height+1.64])))
        lens.lookAt(frame.padPoint(local([x,y,height+.95])))
      }
      try{await draw(f,false,0,false,false,'landing')}
      finally{cameras.review=undefined}
    }
    await draw(f,false,0,false,false,'prepare')
  }
  // The open hatch has two light sets. Prime both from the same accepted
  // boarding state, without stepping an invisible version of the mission.
  async function prepareIngress(f:Snapshot,cross:boolean){
    if(options.get('lightsets')!=='0')filmLights??=stageLighting(near)
    const previous=cameras.mode
    try{
      set('seat')
      // The turn sees more of the rear cabin than either endpoint.
      // Set only the camera phase for this hidden pass. The flight,
      // pose and all telemetry remain at the real boarding tick.
      for(const offset of cross?[ingressTicks,shadeAt,0]:[ingressTicks]){
        cameras.ingress=Number(f.tick)-offset
        if(parallelShaders)await draw(f,false,0,false,false,'prepare')
        draw(f,false,0)
      }
    }finally{set(previous)}
  }
  // Use the real launch snapshot, after boarding and before the first
  // countdown presentation. The cockpit and the reverse angle see different
  // geometry. Warm their pipelines before the two final synchronous draws.
  // Neither the clock nor the sound and capture systems run in this pass.
  async function prepareCabin(f:Snapshot,progress?:(view:'seat'|'cabin'|'chase')=>void,
    exterior:'director'|'chase'|'handover'='chase'){
    if(seatsReady||!model||!f.boarded||!f.access.sealed||cameras.composition||cameras.review)return
    if(options.get('lightsets')!=='0')filmLights??=stageLighting(near)
    const previous=cameras.mode
    try{
      // Resolve the real visible geometry, light set and camera for each
      // launch view. Let Three yield between pipeline batches while the
      // mission clock is stopped. No preparatory view reaches the canvas.
      // Prepare both angles even for a restored desk. First switching
      // to the reverse view in flight can block the pilot for 300+ ms.
      if(progress){
        for(const mode of ['seat','cabin','chase'] as const){
          if(mode==='chase'&&exterior==='handover')break
          openingMark('prepare.'+mode)
          progress(mode)
          set(mode==='chase'&&exterior==='director'?'director':mode)
          await draw(f,false,0,false,false,'prepare')
        }
      }
      for(const mode of ['seat','cabin'] as const){
        openingMark('draw.'+mode)
        set(mode)
        draw(f,false,0)
      }
      openingMark('seats')
      seatsReady=true
    }finally{set(previous)}
  }
  const eye=new T.Vector3(),axis=new T.Vector3()
  function sound(f:Snapshot,rate=f.rate,crewRadio=false,ground=landscape.position){
    if(!model || cameras.mode==='map'&&!crewRadio)return
    const room=!!f.prep&&!f.prep.trip&&f.role===1&&!crewRadio
    eye.copy(camera.position)
    if(!room)eye.sub(ground)
    axis.set(1,0,0).applyQuaternion(camera.quaternion)
    const cabin=crewRadio||isCabin(cameras.mode)
    const follow=cameras.mode==='chase'||cameras.mode==='director'
    const params=model.effects.listen(f,[eye.x,-eye.z,eye.y],[axis.x,-axis.z,axis.y],
      cabin?(f.access.sealed?2:1):0,rate,room,follow?camera.position.length():undefined)
    if(!room&&!cabin&&f.sea.water&&camera.position.lengthSq()<1e8){
      const height=f.sea.water.clearance+camera.position.dot(new Frame(f).up)
      params[breeze]=Math.max(params[breeze],seaAmbience(f,height,camera.position.length()))
    }
    return params
  }
  function microphone(f:Snapshot,rate:number,source:'camera'|'range'|'cabin',offline=false){
    if(!model)return
    if(source==='camera'){
      if(!offline)return sound(f,rate)
      const pose=new Frame(f)
      if(f.role===1&&f.prep&&!f.prep.trip)model.fitting.place(f,cameras,pose)
      else if(!cameras.place(pose,false))throw Error('Missing microphone mount at tick '+f.tick+'.')
      return sound(f,rate,false,pose.ground)
    }
    const frame=new Frame(f),seat=source==='cabin'
    const pupil=seat?frame.shipPoint(cameras.sockets['eye'+f.crew]):frame.padPoint(local(f.range.optical.pier))
    const aim=frame.shipPoint(seat?cameras.sockets['panel'+f.crew]:[0,0,26.5])
    const up=new T.Vector3(0,1,0)
    if(seat)up.applyQuaternion(frame.ship)
    axis.crossVectors(aim.sub(pupil),up).normalize()
    if(axis.lengthSq()<.5)axis.set(1,0,0)
    eye.copy(pupil).sub(frame.ground)
    return model.effects.listen(f,[eye.x,-eye.z,eye.y],[axis.x,-axis.z,axis.y],
      seat?(f.access.sealed?2:1):0,rate)
  }
  function panelCorners(seat:number){
    const panel=model?.cabin.screen(seat)
    if(!panel||cameras.mode!=='seat')return
    const corners=panel.geometry.getAttribute('position')
    return Array.from({length:corners.count},(_,i)=>new T.Vector3().fromBufferAttribute(corners,i)
      .applyMatrix4(panel.matrixWorld).project(cameras.camera).toArray())
  }
  function position(id:string){return model?.m.objects.get(id)?.getWorldPosition(new T.Vector3()).toArray()}
  function connector(id:string,key:string){
    if(!model)return
    const part=model.m.parts.get(id)!
    return model.m.objects.get(id)!.localToWorld(local(part.sockets[key]).sub(local(part.pivot_enu))).toArray()
  }
  return {renderer,backend,opening,progress,art:()=>art?.report(),parallelShaders,resize,outputSize,enter,prepareTitle,prepareGround,prepareCabin,prepareIngress,draw,set,sound,microphone,cameras,position,connector,get dayImage(){return globe!.earth.day.image as HTMLImageElement},
    transport:()=>model?.transport.report(),headlights:()=>model?.transport.lamps(),
    fitting:()=>model?.fitting.report(camera),rescue:()=>model?.rescue.report(),lightAtSea:()=>model?.rescue.search.report(),hall:()=>model?.effects.bay.report(),
    wet:(n:number|null)=>model?.apron.set(n),
    fades:(a:boolean,b:boolean)=>model?.site.fades(a,b),
    setWorkLights:(v:boolean)=>model?.arm.power(v),
    setIndirect:(v:boolean)=>{indirect=v;model?.arm.set(v)},
    lighting:()=>({...model?.arm.report(),...model?.apron.report(),bloom:film,exposure,reflected,beam:beam.toArray(),
      jetLens:film?contact?.optics.report()??0:0,bay:bay?.report(),
      fixtures:lamps.map(l=>[...l.position.toArray(),l.visible?l.intensity:0,l.distance,l.color.getHex()]),
      moon:moon.report(),hemisphere:ambient.intensity,sky:near.environmentIntensity,flood:flood.intensity}),
    lightingCache:()=>filmLights?.report(),
    entryLight:()=>model?.effects.entry.report(),
    pages,panelCorners,screen:(seat:number)=>model?.cabin.screen(seat),
    sea:()=>model?.effects.water.report(),fabric:()=>model?.effects.fabric.report(),wings:()=>model?.wings.report(cameras.camera),grids:()=>model?.grids.report(cameras.camera),plume:()=>model?.effects.report(),blueprint:()=>model!.blueprint,cabin:()=>model?.cabin.report()}
}
export type World=Awaited<ReturnType<typeof openWorld>>
