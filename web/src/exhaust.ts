import {boosterWake} from './wake'
import * as T from 'three/webgpu'
import {buildBay,type HallLibrary} from './hall'
import {abs,attribute,dot,float,length,mix,positionLocal,smoothstep,texture,uniform,uv,vec2,vec3} from 'three/tsl'
import {local,type Assembly} from './assembly'
import type {Frame} from './coordinates'
import type {V3} from './pilot'

import {listener,ventHistory,ventWords,type EarLibrary} from './acoustics'

import {suspension,type FabricLibrary} from './fabric'

import {ocean,type OceanLibrary} from './ocean'
import {entryLight,type EntryLibrary} from './entry-light'

interface Library extends EarLibrary,FabricLibrary,OceanLibrary,HallLibrary,EntryLibrary {
  HEAPF64:Float64Array
  HEAPF32:Float32Array
  _si_plume_input_size:()=>number
  _si_plume_new:()=>number
  _si_plume_free:(id:number)=>void
  _si_plume_input:(id:number)=>number
  _si_plume_vertices:(id:number)=>number
  _si_plume_render:(id:number,world:number,age:number,pressure:number,seed:number,firing:number,low:number)=>number
  _si_plume_count:(id:number,channel:number)=>number
  _si_plume_changed:(id:number)=>number
  _si_twilight:(sine:number)=>number
  _si_plume_sun:(id:number,radius:number,altitude:number,sine:number,distanceAU:number)=>number
  _si_plume_spill:(id:number)=>number
  _si_plume_lamp:(id:number)=>number
}

// The flight worker owns numerical state. This second, stateless C++ module
// evaluates the same camera-relative geometry as the Unreal game.
export async function exhaust(model:Assembly,low:boolean,air:T.Texture) {
  const path=new URL('/effects.mjs',location.origin).href
  const [lib,atlas,ripples]=await Promise.all([
    import(/* @vite-ignore */ path).then(m=>m.default() as Promise<Library>),
    new T.TextureLoader().loadAsync('/T_Mist.png'),
    new T.TextureLoader().loadAsync('/T_Ripples.png')
  ])
  const ventAge=248+83*15,rcs=ventAge+1+ventWords
  if(typeof lib._si_plume_sun!=='function'||lib._si_entry_light_stride?.()!==10||lib._si_plume_input_size?.()!==rcs+5+16*3||
     typeof lib._si_listen_motion!=='function'||
     typeof lib._si_listen_history!=='function'||typeof lib._si_listen_room!=='function'||typeof lib._si_ear_vent!=='function')
    throw Error('Rebuild the effects module and refresh the web data before launch.')
  const handle=lib._si_plume_new()
  if(!handle)throw Error('Could not start the plume renderer')
  const input=lib._si_plume_input(handle)>>3
  const output=lib._si_plume_vertices(handle)>>2
  const spill=lib._si_plume_spill(handle)>>3
  const geometry=new T.BufferGeometry()
  const count=1280*4
  const map=new T.BufferAttribute(new Float32Array(count*2),2).setUsage(T.DynamicDrawUsage)
  const vertex=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage)
  const ink=new T.BufferAttribute(new Float32Array(count*4),4).setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('position',vertex)
  geometry.setAttribute('uv',map)
  geometry.setAttribute('tintWeight',ink)
  const indices=[]
  for(let k=0;k<count;k+=4)indices.push(k,k+1,k+2,k+2,k+3,k)
  geometry.setIndex(indices)
  atlas.colorSpace=T.NoColorSpace
  atlas.flipY=false
  const wake=boosterWake(atlas,low)
  const material=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,
    forceSinglePass:true,fog:false})
  const mask=texture(atlas,uv())
  const weight=attribute<'vec4'>('tintWeight','vec4')
  // The camera-relative cards overlap. Shade them in the common plume
  // frame, so the centreline and moving shear layer survive sorting.
  const down=uniform(new T.Vector3()),mouth=uniform(new T.Vector3())
  const base=uniform(new T.Vector3()),phase=uniform(0),release=uniform(0)
  const along=dot(positionLocal.sub(mouth),down)
  const edge=abs(uv().x.mul(4).fract().mul(2).sub(1))
  const st=vec2(along.mul(.0026).sub(phase),uv().x.mul(.068).add(.26))
  const knots=texture(air,st).b
  const turbulent=low?knots:knots.mul(.68).add(texture(air,st.mul(2.37)).b.mul(.32))
  // Separate the bright throat from the flickering outer mixing layer.
  const eddy=along.mul(.94).sub(phase.mul(151)).add(turbulent.mul(7)).sin()
  const flutter=eddy.mul(.18).add(turbulent.sub(.35).mul(.53)).mul(smoothstep(2,22,along))
  const radial=edge.add(turbulent.sub(.35).mul(.29)).add(flutter.mul(edge))
  const core=smoothstep(.03,.70,radial).oneMinus()
  const heat=core.mul(smoothstep(1,32,along).mul(.84).oneMinus())
  const burn=smoothstep(.749,.751,uv().y).mul(smoothstep(.499,.501,uv().x).oneMinus())
  // Only the high radiance solid streaks use the amber rolloff. Leave
  // the liquid core, escape pulses and water on their own colours.
  const solid=burn.mul(smoothstep(4,7,weight.r)).mul(release)
  const ember=mix(vec3(.39,.059,.008),vec3(1,.83,.57),heat)
    .mul(weight.r).mul(turbulent.mul(.58).add(.355)).mul(flutter.mul(.43).add(1))
  const source=weight.rgb.mul(mask.g.mul(.98).add(.30))
  const colour=mix(source,ember,solid)
  const feather=mix(float(1),smoothstep(.28,.87,radial).oneMinus(),solid)

  // Steam rolls out of the ducts in shadow, catching the flash on the
  // inward faces. Fade locally to avoid colouring the vents or the wake.
  const drift=uniform(new T.Vector2()),spillLight=uniform(0)
  const offset=positionLocal.sub(base)
  const range=length(offset)
  const steam=smoothstep(.749,.751,uv().y).oneMinus().mul(release)
    .mul(smoothstep(45,90,range).oneMinus())
  // Roll dense material away from the hot duct walls. The coordinates
  // move with the pad wind, independently of the camera-relative cards.
  const field=offset.xz.add(offset.y.mul(vec2(.47,-.63))).sub(drift)
  const fold=texture(air,field.mul(.00145)).b
  const curls=low?fold:fold.mul(.68).add(texture(air,field.mul(.0058).add(fold.mul(.036))).b.mul(.32))
  const density=curls.sub(.36).mul(.76).add(1).clamp(.63,1.34)
  const thickness=mask.r.mul(mask.g.oneMinus()).mul(density)
  const skylight=smoothstep(.19,.91,mask.g).mul(.47).add(.067)
    .mul(smoothstep(-4,18,offset.y).mul(.78).add(.48))
    .mul(thickness.mul(-1.24).exp())
  const hotSide=smoothstep(4,27,range).oneMinus()
  // The source leaves the trench on clearance. Do not keep the duct
  // cloud incandescent once the shared lamp has moved up with the stack.
  const penetration=thickness.mul(-1.8).exp()
  const fringe=smoothstep(3,39,range).oneMinus().mul(penetration).mul(spillLight)
  const reflected=vec3(1,.39,.108).mul(hotSide.mul(hotSide).mul(spillLight).add(fringe.mul(.67)))
    .mul(smoothstep(.24,.83,mask.g).mul(1.78).add(.16))
  // Bring the hot exhaust down to the cooler trail's density and light.
  // Exclude live jets and the water cloud at the mouth of the ducts.
  const cooling=smoothstep(.749,.751,uv().y).oneMinus().mul(release)
    .mul(smoothstep(31,82,along)).mul(smoothstep(75,140,range))
  const haze=colour.mul(vec3(.45,.515,.63)).mul(smoothstep(.2,.9,mask.g).mul(.78).add(.48))
    .add(vec3(.96,.31,.046).mul(along.max(0).mul(-.036).exp()))
  const cooled=mix(colour,haze,cooling)
  const blend=cooling.mul(smoothstep(86,214,along)).mul(.9).oneMinus()
  material.colorNode=mix(cooled,source.mul(vec3(.76,.88,1)).mul(skylight).add(reflected),steam)
  const alpha=weight.a.mul(mask.r).mul(feather).mul(blend).clamp(0,1)
  // Thicken overlapping steam, retaining the soft edge and exclusions for
  // the solid core, thin tail, upper-stage plume and preflight vents.
  const plumeAlpha=alpha.mul(density).clamp(0,1)
  material.opacityNode=mix(alpha,plumeAlpha.mul(plumeAlpha.mul(.55).oneMinus().add(.55)),steam)
  // The CE20's high-altitude gas adds a faint radiance along the view.
  // Keep cloud and solid-particle alpha out of this path. Use the same
  // centres, widths and weights as the shared C++ renderer.
  const hydrogen=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,
    forceSinglePass:true,fog:false,blending:T.AdditiveBlending})
  hydrogen.colorNode=weight.rgb
  hydrogen.opacityNode=weight.a.mul(mask.r)
  const plume=new T.Mesh(geometry,material)
  plume.frustumCulled=false
  plume.renderOrder=4
  const light=new T.PointLight(0xffffff,0,96,2)
  light.color.setRGB(1,.322,.077)

  // Redistribute part of the existing deck power into the two mouths.
  // Keep the launch total identical to the C++ and Unreal channel.
  const ducts=[light.clone(),light.clone()]
  for(const duct of ducts)duct.distance=29
  let total=0
  const bounce=new T.PointLight(0xff9f57,0,24,2)
  const mount=model.parts.get('MOUNT')!.sockets
  const service=model.parts.get('SERVICE')!.sockets
  const fixed=[model.parts.get('CY')!.sockets.vent,service.spray0,service.spray1,
      mount.spray2,mount.spray3,service.ductW,service.ductE].map(local)
  const jets:V3[]=[]
  for(const [name,n] of [['HS.1',1],['HS.2',1],['LC',2],['CY',1],['SM',5]] as const){
    const part=model.parts.get(name)!
    for(let i=0;i<n;i++)jets.push(part.sockets[n===1?'nozzle':'nozzle'+(i+1)])
  }
  const serviceJets=Array.from({length:16},(_,i)=>model.parts.get('SM')!.sockets['jet'+(i+1)])
  if(serviceJets.some(p=>!p)||jets.some(p=>!p))throw Error('Missing jet outlets in vehicle assembly')
  const lights=Array.from({length:4},()=>{
    const flash=new T.PointLight(0xffffff,0,6.2,2)
    flash.color.setRGB(1,.391,.097)
    flash.visible=false
    return flash
  })
  // Keep the same four GPU light bindings across release. Three compiles
  // variants for every material when the list changes, which used to drop
  // the whole ejection in a cold live recording. Preserve the logical
  // sources for apron illumination and the plume report.
  const sources=[light,...ducts,bounce,...lights]
  const bank=sources.map(()=>new T.PointLight())
  function bindLights(reserve:boolean){
    let index=0
    for(const source of sources){
      if(!source.visible||source.intensity<=0)continue
      const lamp=bank[index++]
      lamp.visible=true
      lamp.intensity=source.intensity
      lamp.decay=source.decay
      lamp.distance=source.distance
      lamp.position.copy(source.position)
      lamp.color.copy(source.color)
    }
    for(;index<bank.length;index++){
      const lamp=bank[index]
      lamp.visible=reserve&&index<4
      lamp.intensity=0
    }
  }
  const ejectors=Array.from({length:12},(_,j)=>{
    const i=Math.floor(j/6),k=j%6
    const part=model.parts.get('HS.'+(i+1))!
    const exit=local(part.sockets['eject'+k])
    const direction=local(part.sockets['stream'+k]).sub(exit).normalize()
    exit.sub(local(part.pivot_enu))
    return {exit,direction,body:model.objects.get(part.id)!,i,k}
  })
  const tower=model.objects.get('ES')!
  const shroud=model.parts.get('ES')!
  const bells=Array.from({length:13},(_,i)=>{
    const name=i===12?'pitch':['hem','lem','cjm'][i>>2]+(i%4)
    const exit=local(shroud.sockets[name])
    const direction=local(shroud.sockets[name+'Axis']).sub(exit)
    if(Math.abs(direction.length()-1)>.0001)throw Error('Invalid motor axis '+name)
    return {exit:exit.sub(local(shroud.pivot_enu)),direction:direction.normalize()}
  })
  const loads=new Float64Array(4)
  let active=0,lit=0
  const tmp=new T.Vector3()
  const buf=lib.HEAPF64
  function enu(i:number,p:T.Vector3) {
    buf[input+i]=p.x;buf[input+i+1]=-p.z;buf[input+i+2]=p.y
  }
  function update(frame:Frame,camera:T.PerspectiveCamera,exterior:boolean,closed=false) {
    wake.update(frame,camera)
    const f=frame.s
    const eye=camera.position
    const power=(i:number)=>f.parts[i].attached&&(f.firing&(1<<i))?
      Math.sqrt(Math.max(0,f.parts[i].flow/1850)):0
    // Keep a stable shader layout across ignition. Switching point light
    // counts at the flash used to stall the picture while the worklet ran.
    // The reserved sources are dark until the pilot supplies power.
    // The pad escape drill uses four tower flash lamps in place of the
    // four launch lamps. Keep their bindings through the zero-force tick
    // between confirmation and motor light, including on a replay seek.
    const drill=exterior&&f.escape?.exercise===true&&
      (f.escape.fired===null||f.phase==='escape'||f.phase==='reorient')
    const armed=exterior&&f.met<12&&!f.escape?.fired&&!drill
    const left=power(0),right=power(1)
    release.value=(left+right)>0?1:0
    base.value.copy(frame.ground).sub(eye)
    down.value.set(0,-1,0).applyQuaternion(frame.ship)
    mouth.value.copy(frame.shipPoint([0,0,0]))
    // A short-range source just below the active bells. Keep the shared
    // C++ deck light and telemetry unchanged as the pad falls away.
    // The pilot reports centre-of-mass altitude above sea level.
    // Use actual mouth height over the table for both handoffs.
    const clearance=mouth.value.y-frame.ground.y
    bounce.intensity=125*(left+right)*T.MathUtils.smoothstep(clearance,18,88)
    bounce.visible=armed||bounce.intensity>0
    if(bounce.visible)bounce.position.copy(mouth.value).addScaledVector(down.value,3)
    mouth.value.sub(eye)
    phase.value=f.world*.098
    enu(0,tmp.set(1,0,0).applyQuaternion(camera.quaternion))
    enu(3,tmp.set(0,1,0).applyQuaternion(camera.quaternion))
    enu(6,tmp.copy(frame.ground).sub(eye))
    enu(9,tmp.set(0,-1,0).applyQuaternion(frame.ship))
    buf.set(f.padWind,input+12)
    for(let i=0;i<fixed.length;i++)enu(15+3*i,tmp.copy(fixed[i]).applyQuaternion(frame.rail).add(frame.ground).sub(eye))
    for(let i=0;i<jets.length;i++)enu(36+3*i,frame.shipPoint(jets[i]).sub(eye))
    for(let i=0;i<5;i++)buf[input+66+i]=f.parts[i].flow
    // The service tank flow includes steering. Pass only the attached
    // system's actual pulse, clearing the outlets on coast or separation.
    buf.fill(0,input+rcs,input+rcs+5+16*3)
    if(f.parts[4].attached&&f.steering.jets){
      buf.set(f.steering.torque,input+rcs)
      buf[input+rcs+3]=f.steering.jets
      buf[input+rcs+4]=f.steering.flow
      for(let j=0;j<serviceJets.length;j++)enu(rcs+5+3*j,frame.shipPoint(serviceJets[j]).sub(eye))
    }
    for(let j=0;j<ejectors.length;j++){
      const {exit,direction,body,i,k}=ejectors[j],part=f.parts[i]
      const at=71+j*7
      buf[input+at+6]=k<3?part.noseFlow:part.baseFlow
      if(k%3===1){
        const lamp=lights[Math.floor(j/3)]
        lamp.intensity=buf[input+at+6]*.51
        lamp.visible=drill||lamp.intensity>0
        if(lamp.intensity>0)lamp.distance=6.2
        if(lamp.intensity>0)lamp.position.copy(exit).addScaledVector(direction,.52)
          .applyQuaternion(body.quaternion).add(body.position)
      }
      if(part.jetFlow<=0)continue
      enu(at,tmp.copy(exit).applyQuaternion(body.quaternion).add(body.position).sub(eye))
      enu(at+3,tmp.copy(direction).applyQuaternion(body.quaternion))
    }
    buf[input+155]=f.parts[0].restrained?1:0
    loads[0]=f.escape?.highEachN??0
    loads[1]=f.escape?.lowN??0
    loads[2]=f.parts[6].jettisonN??0
    loads[3]=f.escape?.pitchN??0
    active=0
    for(let i=0;i<13;i++){
      const slot=156+i*7
      const force=loads[i>>2]
      buf[input+slot+6]=force
      if(force<=0)continue
      active++
      const {exit,direction}=bells[i]
      enu(slot,tmp.copy(exit).applyQuaternion(tower.quaternion).add(tower.position).sub(eye))
      enu(slot+3,tmp.copy(direction).applyQuaternion(tower.quaternion))
    }
    buf[input+247]=0
    buf[input+ventAge]=ventHistory(buf,input+ventAge+1,f.yard)
    if(f.parts[0].restrained&&f.escape){
      const path=f.escape.trail
      if(path.length%15||path.length>83*15)throw Error('Invalid shroud history')
      buf[input+247]=path.length/15
      buf.set(path,input+248)
    }
    const n=lib._si_plume_render(handle,f.world,f.releaseTick===null?-1:f.met,f.pressure,f.seed,f.firing,+low)
    if(n<0 || n*4>count)throw Error('Invalid plume frame at '+f.tick)
    lit=0
    for(let j=0;j<4;j++){
      const p=spill+j*4
      if(!(buf[p+3]>0))continue
      const lamp=lights[j]
      lamp.position.set(buf[p],buf[p+2],-buf[p+1]).add(eye)
      lamp.distance=21
      lamp.intensity=buf[p+3]
      lamp.visible=true
      lit++
    }
    total=lib._si_plume_lamp(handle)
    const travel=Math.max(0,Math.min(40,f.met))
    drift.value.set(f.padWind[0]*travel,-f.padWind[1]*travel)
    spillLight.value=total>0?(1-T.MathUtils.smoothstep(clearance,5,42))*Math.min(1,left+right):0
    const turn=T.MathUtils.smoothstep(f.met,.015,.36)
    const share=.245*turn*(1-T.MathUtils.smoothstep(clearance,2,22))
    light.intensity=total*(1-share)
    light.visible=armed||total>0
    if(light.visible)light.position.copy(frame.shipPoint([0,0,0])).addScaledVector(down.value,1.03)
    for(let j=0;j<2;j++){
      const lamp=ducts[j]
      lamp.intensity=total*share*.5
      lamp.visible=armed||lamp.intensity>0
      if(!lamp.visible)continue
      // Follow the rehearsal duct centreline from below the nozzle to
      // the stationary outlet. The wind and steam come from the solver.
      const exit=fixed[5+j]
      tmp.copy(exit)
      tmp.x+=(j?1:-1)*.72
      lamp.position.copy(fixed[5+j])
      lamp.position.x=jets[j][0]
      lamp.position.y=-2.34
      lamp.position.lerp(tmp,turn).applyQuaternion(frame.rail).add(frame.ground)
    }
    // These unshadowed fill lamps belong outside the pressure vessel.
    // Keep particle motion, release, emitted power and audio unchanged.
    if(closed){
      light.visible=bounce.visible=false
      for(const lamp of ducts)lamp.visible=false
      for(const lamp of lights)lamp.visible=false
    }
    bindLights(!closed&&(armed||drill||exterior&&f.phase==='ascent'))
    plume.material=f.firing===8&&n>0&&lib._si_plume_count(handle,4)===n?hydrogen:material
    plume.visible=n>0
    if(!n)return
    plume.position.copy(eye)
    if(!lib._si_plume_changed(handle))return
    const src=lib.HEAPF32
    for(let i=0,p=output;i<4*n;i++,p+=9) {
      vertex.setXYZ(i,src[p],src[p+2],-src[p+1])
      map.setXY(i,src[p+3],src[p+4])
      ink.setXYZW(i,src[p+5],src[p+6],src[p+7],src[p+8])
    }
    geometry.setDrawRange(0,6*n)
    for(const a of [vertex,map,ink]) {
      a.clearUpdateRanges()
      a.addUpdateRange(0,4*n*a.itemSize)
      a.needsUpdate=true
    }
  }
  function report(){
    return {bank:bank.filter(l=>l.visible).map(l=>l.intensity),wake:wake.report(),counts:Array.from({length:7},(_,i)=>lib._si_plume_count(handle,i)),attitude:lib._si_plume_count(handle,7),lamp:total,deck:light.intensity,ducts:ducts.map(l=>l.intensity),active,lit}
  }
  function sunBeam(radius:number,altitude:number,sine:number,distanceAU:number,beam:T.Color){
    const at=lib._si_plume_sun(handle,radius,altitude,sine,distanceAU)>>3
    return beam.fromArray(lib.HEAPF64,at)
  }
  return {sunBeam,plume,wake:wake.mesh,bank,ducts,entry:entryLight(lib,model.objects.get('CM')!,low,ripples),bay:buildBay(lib,low),update,report,twilight:lib._si_twilight,listen:listener(lib),fabric:suspension(lib,low),water:ocean(lib,ripples,low,air)}
}
