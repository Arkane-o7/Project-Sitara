import * as T from 'three/webgpu'
import {waterLight} from './water-light'
import type {MoonLight} from './moon'
import type {WorkBeam} from './boat-light'
import {impactFan,type ImpactView} from './impact'
import {Fn,If,abs,attribute,dot,exp,float,length,max,min,mix,normalize,pow,reflect,sin,
  smoothstep,step,texture,uniform,vec2,vec3} from 'three/tsl'
import type {Frame} from './coordinates'

export interface OceanLibrary {
  HEAPF64:Float64Array
  HEAPF32:Float32Array
  HEAPU32:Uint32Array
  _si_ocean_new:()=>number
  _si_ocean_input:(s:number)=>number
  _si_ocean_render:(s:number,low:number)=>number
  _si_ocean_revision:(s:number)=>number
  _si_ocean_vertices:(s:number)=>number
  _si_ocean_count:(s:number)=>number
  _si_ocean_triangles:(s:number)=>number
  _si_ocean_parameters:(s:number)=>number
}

// Local ENU. Share the signed gradient and Fresnel base with Ocean.ush.
// Near-field reflections, foam breakup and spray below are browser additions.
function lighting(field:T.Texture,weather:T.Texture,low:boolean) {
  field.colorSpace=T.NoColorSpace
  field.wrapS=field.wrapT=T.RepeatWrapping
  field.flipY=false
  const [eye,sun,first,last,breaker,hullAt,craft,boatAxis,sill,bay]=Array.from({length:10},()=>uniform(new T.Vector3()))
  const lamp=waterLight()
  const moon=uniform(new T.Vector3(0,0,1)),moonKey=uniform(0)
  const floats=Array.from({length:6},()=>uniform(new T.Vector4()))
  const impact=uniform(new T.Vector3())
  const seaOffset=uniform(new T.Vector2())
  const cloudUV=uniform(new T.Vector2()),cloudScale=uniform(new T.Vector3())
  const material=new T.MeshBasicNodeMaterial({side:T.DoubleSide,fog:false,
    transparent:true,forceSinglePass:true,depthWrite:true})
  const p=attribute<'vec3'>('seaCoord','vec3')
  const altitude=eye.z.sub(p.z).sub(dot(p.xy,p.xy).div(12756273))
  const vanish=smoothstep(1100,2610,altitude)
  const fade=smoothstep(1400,8300,length(eye.sub(p)))
  const blend=mix(1,vanish.oneMinus().mul(fade.oneMinus()),smoothstep(150,800,altitude))

  const dock=sill.xy.sub(p.xy)
  const inside=step(0,sill.z).mul(step(abs(dock.x),bay.x.add(.14)))
    .mul(step(-.06,dock.y)).mul(step(dock.y,bay.y.add(.23)))
  const dry=inside.mul(smoothstep(.002,.032,sill.z).oneMinus())
  // At parachute altitude the old screen-door mask left a fixed
  // stipple on the ocean. Composite the continuous coverage against
  // the curved planet instead. Keep full depth at the capsule.
  const coverage=blend.mul(dry.oneMinus())
  material.maskNode=coverage.greaterThan(.00001)
  material.opacityNode=coverage
  material.colorNode=Fn(()=>{
    const slope=attribute<'vec3'>('slope','vec3')
    const v=normalize(eye.sub(p)).toVar(),range=length(eye.sub(p)).toVar()
    const waves=texture(field,p.xy.div(48).add(first.xy)).rgb.sub(.5).toVar()
    // Advect the shorter scales in the longer waves. Rotating the
    // sampling frames also requires rotating their gradients back.
    const u=vec2(.8,.6),w=vec2(-.6,.8)
    const rot=vec2(dot(p.xy,u),dot(p.xy,w))
    const short=texture(field,rot.div(11).add(vec2(first.z,last.x)).add(waves.xy.mul(.126))).rgb.sub(.5)
    const chop=vec3(u.mul(short.x).add(w.mul(short.y)),short.z).toVar()
    const fine=texture(field,p.xy.div(2.3).add(last.yz).add(chop.xy.mul(.215))).rgb.sub(.5).toVar()
    // Broader bands of short-wave roughness remain visible when the
    // capillary map filters down to its mean from the parachute camera.
    const st=p.xy.add(seaOffset)
    const drift=texture(field,st.div(vec2(3280,1760))).rgb.sub(.5)
    const slick=texture(field,st.div(vec2(626,369)).add(drift.xy.mul(.14))).rgb.sub(.5)
    const gust=drift.z.mul(.59).add(slick.z.mul(.41))
    const shelter=inside.mul(smoothstep(0,6.2,dock.y))
    const strength=breaker.x.mul(max(slope.z.clamp(0,1),shelter.mul(.23)))
    const gradients=slope.xy.add(waves.xy.mul(.52).add(chop.xy.mul(.39)).add(fine.xy.mul(.31)).mul(strength)).toVar()
    const age=max(0,breaker.y)
    const splash=breaker.z.div(8.5).clamp(0,1).mul(step(0,breaker.y)).mul(exp(age.mul(-.63)))
    const cm=p.sub(hullAt).toVar()
    const d=length(cm.xy)
    const radial=cm.xy.sub(impact.xy)
    // Keep aerated water at the rotating strike site as the capsule
    // drifts. Warp the outgoing crest by the moving wave field. Wash
    // out the last bubbles before the impact frame retires at 15 s.
    const radius=length(radial).toVar()
    const reach=radius.add(waves.z.mul(1.54)).add(chop.z.mul(.57)).toVar()
    const front=reach.sub(1.54).sub(age.mul(3.35))
    const pulse=exp(abs(front).mul(-.52)).mul(splash)
    const energy=breaker.z.div(8.5).clamp(0,1).mul(step(0,breaker.y)).mul(shelter.oneMinus())
    const wake=energy.mul(smoothstep(8.5,14.8,age).oneMinus()).mul(exp(age.mul(-.142)))
      .mul(smoothstep(-1.5,.15,front.negate())).toVar()
    const spread=age.min(8).mul(.76).add(1.76)
    const edgeWash=exp(abs(reach.sub(spread)).mul(-.69)).mul(wake)
    const roll=pulse.mul(.33).mul(sin(front.mul(5.7)))
      .add(edgeWash.mul(.16).mul(sin(reach.sub(spread).mul(4.1))))
    gradients.addAssign(radial.div(max(radius,.1)).mul(roll))
    const offset=p.xy.sub(craft.xy),heading=normalize(boatAxis.xy)
    const aft=dot(offset,heading).negate().toVar(),astern=max(0,aft)
    const across=abs(dot(offset,vec2(heading.y.negate(),heading.x))).toVar()
    const suds=waves.z.mul(.55).add(chop.z.mul(.81)).add(fine.z.mul(.65)).toVar()
    const run=smoothstep(.22,7.4,craft.z)
    const limb=across.sub(1.08).sub(aft.add(1.8).mul(boatAxis.z)).add(suds.mul(.78)).toVar()
    const edge=exp(abs(limb).mul(-2.4)).mul(smoothstep(-3.3,-.8,aft)).mul(exp(astern.mul(-.056)))
    const prop=smoothstep(2.45,3.8,aft).mul(exp(astern.mul(-.042)))
      .mul(smoothstep(.19,astern.mul(.104).add(1.33),abs(across.add(suds.mul(.77)))).oneMinus())
    const trail=run.mul(edge.add(prop)).toVar()
    gradients.addAssign(fine.xy.mul(1.3).add(chop.xy.mul(.72))
      .add(heading.mul(.11).mul(sin(limb.mul(5.1)))).mul(trail))
    // Short capillary ripples disturb silhouettes at grazing angles. Sample
    // with continuous coordinates before the reflected-ray branch.
    const lace=texture(field,p.xy.mul(.97).add(last.zy).add(chop.xy.mul(.046))).rgb.sub(.5)
    const near=smoothstep(14,115,range).oneMinus()
    gradients.addAssign(lace.xy.mul(.24).mul(near).mul(strength))
    const open=smoothstep(100,630,range).mul(shelter.oneMinus()).mul(strength)
    gradients.addAssign(drift.xy.mul(.078).add(slick.xy.mul(.044)).mul(open))
    const normal=normalize(vec3(gradients,1)).toVar()
    const ray=reflect(v.negate(),normal).toVar()
    const facing=dot(normal,v).clamp(0,1)
    const fresnel=pow(facing.oneMinus(),5).mul(.9791).add(.0209)
    const day=smoothstep(-.155,.18,sun.z)
    const direct=smoothstep(-.025,.085,sun.z)
    // A single slope distribution serves sunlight and moon glint. Use
    // the same local ENU vector as the hull, including lunar parallax.
    const source=mix(sun,moon,step(.00005,moonKey))
    const lunar=moonKey.mul(shelter.oneMinus())
    const moonBeam=vec3(.66,.806,1).mul(lunar)
    const horizon=mix(vec3(.008,.016,.039),vec3(.46,.653,.77),day).add(moonBeam.mul(.087))
    const dome=mix(vec3(.002,.0055,.016),vec3(.048,.205,.448),day).add(moonBeam.mul(.032))
    const beam=mix(vec3(1,.41,.14),vec3(1,.96,.85),smoothstep(-.02,.28,sun.z))
    const sky=mix(horizon,dome,pow(ray.z.clamp(0,1),.56)).toVar()
    sky.addAssign(beam.mul(direct.mul(.32)).mul(pow(dot(ray,sun).clamp(0,1),12)))
    // Intersect the reflected sightline with the same advecting cloud
    // sheet that shades the globe. Use an explicit footprint on the gusts
    // so their very steep UV gradients cannot erase the reflected sky.
    const travel=cloudScale.z.div(max(.045,ray.z))
    const reflectedUV=cloudUV.add(st.add(ray.xy.mul(travel)).mul(cloudScale.xy))
    const bank=texture(weather,reflectedUV).level(float(0)).g
    const footprint=reflectedUV.mul(vec2(107,54)).fract()
    const pile=low?float(.36):texture(weather,vec2(footprint.x,footprint.y.mul(2).sub(1).abs().oneMinus()))
      .level(smoothstep(0,41000,travel).mul(3).add(1.3)).b
    const vapour=smoothstep(.08,.78,bank.mul(.82).add(pile.mul(.49)))
      .mul(smoothstep(.016,.18,ray.z)).mul(shelter.oneMinus())
    const reflectedCloud=mix(horizon.mul(.66),horizon.mul(1.24),pile)
      .add(beam.mul(direct).mul(.18)).mul(day.mul(.81).add(.19))
    sky.assign(mix(sky,reflectedCloud,vapour.mul(.66)))
    const water=mix(vec3(.0019,.0056,.012),vec3(.0035,.048,.077),day)
      .mul(dot(normal,sun).clamp(0,1).mul(.6).add(.74).add(waves.z.mul(.24)))
      .add(moonBeam.mul(vec3(.006,.022,.033)).mul(dot(normal,moon).clamp(0,1)))
    const half=normalize(source.add(v).add(vec3(0,0,.00001)))
    const cos2=max(.0001,pow(dot(normal,half).clamp(0,1),2))
    const variance=smoothstep(30,450,range).mul(.008).add(.0016).add(strength.mul(strength).mul(.0026))
    const distribution=exp(cos2.sub(1).div(variance.mul(cos2))).div(variance.mul(Math.PI).mul(cos2).mul(cos2))
    const spec=pow(dot(half,v).clamp(0,1).oneMinus(),5).mul(.9791).add(.0209)
    const glint=min(20,spec.mul(distribution).div(max(.2,facing.mul(4))))
    const directBeam=beam.mul(direct.mul(3.25)).add(moonBeam)
    const surface=mix(water,sky,fresnel).add(directBeam.mul(glint)).toVar()
    const broken=gust.mul(.71).add(smoothstep(.15,.42,slick.z.add(drift.z.mul(.47))).mul(.25))
    surface.mulAssign(broken.mul(open).mul(day).add(1))
    // Intersect the reflected ray with an approximate ceiling. Only
    // lamp strips inside the well contribute. Stern rays still see sky.
    const roof=dock.sub(ray.xy.mul(bay.z.sub(sill.z).div(max(.055,ray.z))))
    const strip=exp(abs(abs(roof.x).sub(6.192)).mul(-2.3))
      .mul(smoothstep(-.12,.51,sin(roof.y.mul(75.398224).div(max(bay.y,1)).sub(Math.PI/2))))
    const roofLit=step(0,roof.y).mul(step(roof.y,bay.y))
    const gallery=vec3(.046,.064,.078).add(vec3(.46,.51,.54).mul(strip.mul(roofLit)))
    const caustic=vec3(.009,.061,.059).mul(suds.mul(.44).add(1))
    surface.assign(mix(surface,mix(caustic,gallery,fresnel),shelter.mul(.93)))
    const from=cm.sub(vec3(0,0,.14))
    const shadowRay=from.add(source.mul(max(0,dot(from,source).negate())))
    const shadow=smoothstep(1.28,abs(cm.z).mul(.012).add(1.95),length(shadowRay)).oneMinus()
    surface.mulAssign(shadow.mul(max(direct,lunar).min(1)).mul(.67).oneMinus())
    const hit=max(0,dot(from,ray).negate())
    const mirrored=from.add(ray.mul(hit))
    const extent=mirrored.z.negate().clamp(-.7,.7).mul(.19).add(1.48)
    const hull=smoothstep(extent.sub(.23),extent.add(.1),length(mirrored)).oneMinus().mul(step(.005,hit))
    // Change the reflected environment, retaining transmission through
    // the water. Occlude the reflected sky under the hull and each bag.
    const rim=smoothstep(-.74,.36,mirrored.z)
    const shell=mix(vec3(.013,.022,.034),vec3(.51,.53,.51),day.mul(rim)).add(moonBeam.mul(.12).mul(rim))
    surface.addAssign(shell.sub(sky).mul(hull).mul(fresnel).mul(.91))
    If(d.lessThan(45).and(ray.z.greaterThan(.02)).and(abs(cm.z).lessThan(4)),()=>{
      const orange=float(0).toVar()
      for(const ball of floats){
        const delta=ball.xyz.sub(cm)
        const along=dot(delta,ray)
        const miss=length(delta.sub(ray.mul(along))).sub(ball.w)
        const cover=smoothstep(-.055,.09,miss).oneMinus().mul(step(.02,ball.w)).mul(step(.02,along))
        orange.assign(max(orange,cover))
      }
      const nylon=mix(vec3(.032,.009,.004),vec3(.94,.125,.014),day).add(vec3(.22,.034,.006).mul(lunar))
      surface.addAssign(nylon.sub(sky).mul(fresnel).mul(orange).mul(hull.oneMinus()))
    })
    const wet=smoothstep(1,1.67,abs(cm.z)).oneMinus().mul(step(0,breaker.y))
    const ring=abs(d.sub(1.64).add(suds.mul(.24)))
    const contact=exp(ring.mul(-3.2)).mul(wet)
    surface.mulAssign(contact.mul(.51).oneMinus())
    const boatShade=step(0,craft.z).mul(smoothstep(.58,1.27,length(vec2(across.div(1.44),aft.div(3.75)))).oneMinus())
    surface.mulAssign(boatShade.mul(direct.mul(.36).add(.3)).oneMinus())
    surface.assign(mix(surface,mix(vec3(.005,.012,.018),vec3(.05,.26,.3),day),trail.mul(.84).clamp(0,1)))
    const bubbles=lace.z.mul(.62).add(fine.z.mul(.82)).add(chop.z.mul(.5))
    const streak=abs(suds.add(lace.z.mul(.24))).mul(5.5)
    const holes=smoothstep(.04,.77,streak).oneMinus()
    const patches=smoothstep(-.17,.22,chop.z.add(waves.z.mul(.72)).add(lace.z.mul(.38)))
    const churn=wake.mul(smoothstep(1.2,spread.add(2.4),reach).oneMinus()).mul(patches)
    const wash=edgeWash.mul(patches.add(.39)).add(churn.mul(.47))
    // Broken pockets of subsurface air outlast the bright surface foam.
    const aerated=vec3(.054,.245,.27).mul(day).add(moonBeam.mul(.08))
    surface.assign(mix(surface,aerated,wash.mul(.63).clamp(0,.58)))
    const disturbance=wash.add(contact.mul(.92)).add(pulse.mul(1.48)).add(splash.mul(.69).mul(step(front,0)))
      .add(trail.mul(1.32)).add(exp(age.mul(-.33)).mul(wet).mul(smoothstep(1.5,5.8,d).oneMinus()).mul(.69))
    const froth=smoothstep(.19,.91,disturbance.add(bubbles).add(holes.mul(.22)))
      .mul(disturbance.mul(2.9).clamp(0,1))
    const illumination=day.mul(shadow.mul(.59).oneMinus()).mul(shelter.mul(.62).oneMinus())
    const white=mix(vec3(.026,.036,.052),vec3(.74,.84,.86),illumination)
      .add(moonBeam.mul(.34).mul(shadow.mul(.56).oneMinus()))
      .mul(bubbles.mul(.59).add(holes.mul(.13)).add(.91))
    // Wavelets break on the steep parts of the solved ocean. The
    // sheltered well, calm-water setting and distant mip remain quiet.
    const steep=length(slope.xy).add(waves.z.mul(.23)).add(chop.z.mul(.22))
    const caps=smoothstep(.158,.354,steep).mul(smoothstep(.1,.46,bubbles.add(holes.mul(.18))))
      .mul(smoothstep(.08,.47,strength)).mul(shelter.oneMinus()).mul(smoothstep(90,520,range).oneMinus())
    // White aerated water on the crest trails into broken, cooler
    // bubbles. Leave the sheltered well and calm-water control unchanged.
    const veil=smoothstep(.028,.17,steep).mul(smoothstep(.14,.47,suds))
      .mul(smoothstep(.2,.54,strength)).mul(shelter.oneMinus()).mul(near)
    const foam=max(froth,caps.mul(.63).add(veil.mul(.065))).toVar()
    surface.assign(mix(surface,white,foam))
    lamp.shade(surface,cm,normal,v,facing,foam,boatShade,shelter)
    const horizonGlow=beam.mul(direct).mul(pow(dot(v.negate(),sun).max(0),9)).mul(.18)
    const mist=mix(horizon.add(horizonGlow),water.mul(1.8),smoothstep(.008,.215,v.z))
    return max(vec3(0),mix(surface,mist,exp(range.mul(-.000136)).oneMinus()))
  })()
  return {material,lamp,floats,impact,seaOffset,moon,moonKey,cloudUV,cloudScale,inputs:[eye,sun,first,last,breaker,hullAt,craft,boatAxis,sill,bay]}
}

type Snapshot=Frame['s']
type WaterView=Pick<Frame,'point'|'ship'>&{
  s:Pick<Snapshot,'r'|'origin'|'site'|'world'|'sun'|'wind'|'rotation'|'cloudDeck'|'radius'|'recovery'>&{
    terrain:Pick<NonNullable<Snapshot['terrain']>,'surface'>|null
    sea:Pick<Snapshot['sea'],'strike'|'solved'|'swell'>&{
      water:Pick<NonNullable<Snapshot['sea']['water']>,'origin'|'phase'|'floats'>|null
    }
  }
}

export function ocean(lib:OceanLibrary,field:T.Texture,low:boolean,weather:T.Texture) {
  const {material,lamp,inputs,floats,impact,seaOffset,moon,moonKey,cloudUV,cloudScale}=lighting(field,weather,low)
  const fan=impactFan(low)
  const point=new T.Vector3()
  const geo=new T.BufferGeometry()
  const mesh=new T.Mesh(geo,material)
  mesh.visible=false
  mesh.renderOrder=-1
  mesh.frustumCulled=false
  let handle=0,vertices=0,origin=0,revision=0
  const dynamic=(size:number)=>new T.BufferAttribute(new Float32Array(size*3),3).setUsage(T.DynamicDrawUsage)
  const axes=new T.Matrix4(),east=new T.Vector3(),north=new T.Vector3(),up=new T.Vector3()
  const report=()=>({visible:mesh.visible,origin,vertices,revision,spray:fan.mesh.count,shift:mesh.position.toArray(),craft:inputs[6].value.toArray()})
  function update(frame:WaterView&ImpactView,c:T.Camera,follow=false,light?:WorkBeam,lunar?:MoonLight) {
    fan.update(frame,c)
    updateSurface(frame,c,follow,light,lunar)
  }
  function updateSurface(frame:WaterView,c:T.Camera,follow=false,light?:WorkBeam,lunar?:MoonLight) {
    const {s}=frame
    const {water,strike,swell,solved}=s.sea
    mesh.visible=!!water&&s.terrain?.surface==='ocean'
    if(!mesh.visible||!water)return
    if(!handle)handle=lib._si_ocean_new()
    if(!handle)throw Error('Cannot allocate the local sea surface')
    const start=lib._si_ocean_input(handle)>>3
    const data=lib.HEAPF64.subarray(start,start+36)
    data.fill(0)
    data.set(s.r);data.set(s.site,3);data.set(water.origin,7)
    if(s.recovery&&s.recovery.well.start!==null){
      data.set(s.recovery.ship.up,10)
      data[25]=s.recovery.well.depth
    }
    const boat=s.recovery?.view?.poses.find(p=>p.id==='REC.Boat')
    if(boat&&s.recovery?.boat.motion){
      data.set(boat.r,28)
      const [w,x,y,z]=boat.q
      data.set([2*(x*y-w*z),1-2*(x*x+z*z),2*(y*z+w*x)],31)
      data[34]=Math.max(0,s.recovery.boat.motion.surge)
      data[35]=follow?1:0
    }
    data[13]=c.position.x;data[14]=-c.position.z;data[15]=c.position.y
    data.set(s.sun,16);data.set(s.wind,19)
    data[22]=strike&&!solved?strike.world:s.world
    data[23]=water.phase;data[24]=swell
    data[26]=strike?data[22]-strike.world:-1;data[27]=strike?.normal??0
    const n=lib._si_ocean_render(handle,low?1:0)
    if(n<=0)throw Error('Invalid local sea surface')
    const p=lib._si_ocean_parameters(handle)>>3,params=lib.HEAPF64
    east.set(params[p],params[p+2],-params[p+1])
    north.set(params[p+3],params[p+5],-params[p+4])
    up.set(params[p+6],params[p+8],-params[p+7])
    mesh.quaternion.setFromRotationMatrix(axes.makeBasis(east,up,north.negate()))
    lamp.update(light,east,north,up)
    moonKey.value=lunar?.key??0
    if(lunar){
      const dir=lunar.direction
      moon.value.set(dir.dot(east),-dir.dot(north),dir.dot(up))
    }
    mesh.position.set(params[p+24],params[p+26],-params[p+25])
    for(let i=0;i<inputs.length;i++)inputs[i].value.fromArray(params,p+9+3*i+(i>=5?3:0))
    // Measure from the rotating sea datum. A moving lens or a switch
    // between boat and capsule must not move the roughness field.
    const [x,y,z]=water.origin,cos=Math.cos(s.rotation),sin=Math.sin(s.rotation)
    const [de,dn,height]=s.cloudDeck
    const arc=Math.PI*(s.radius+height)
    const lat=Math.asin(T.MathUtils.clamp(z,-1,1))
    cloudUV.value.set(.5+Math.atan2(y,x)/(2*Math.PI)-de/(2*arc*Math.max(.12,Math.hypot(s.origin[0],s.origin[1])/Math.hypot(...s.origin))),
      .5+lat/Math.PI-dn/arc)
    cloudScale.value.set(1/(2*arc*Math.max(.12,Math.cos(lat))),1/arc,height)
    const reference=frame.point([(x*cos-y*sin)*s.radius,(x*sin+y*cos)*s.radius,z*s.radius])
    point.copy(mesh.position).sub(reference)
    seaOffset.value.set(point.dot(east),-point.dot(north))
    // Transform the current C++ bag centres and the fixed first-contact
    // point to the same ENU basis as the patch, including a following boat.
    for(const ball of floats)ball.value.set(0,0,0,0)
    for(const {index,centre,radius} of water.floats??[]){
      point.set(centre[0],centre[2],-centre[1]).applyQuaternion(frame.ship)
      floats[index].value.set(point.dot(east),-point.dot(north),point.dot(up),radius)
    }
    impact.value.set(0,0,0)
    if(fan.located)impact.value.set(fan.mesh.position.dot(east),-fan.mesh.position.dot(north),0)
    const next=lib._si_ocean_revision(handle)
    if(revision===next)return
    revision=next
    if(!vertices){
      for(const name of ['position','seaCoord','slope'])geo.setAttribute(name,dynamic(n))
      const at=lib._si_ocean_triangles(handle)>>2
      const index=lib.HEAPU32.subarray(at,at+lib._si_ocean_count(handle))
      geo.setIndex(new T.BufferAttribute(new Uint16Array(index),1))
      vertices=n
    }
    const pos=geo.getAttribute('position'),patch=geo.getAttribute('seaCoord'),slope=geo.getAttribute('slope')
    const src=lib.HEAPF32,ptr=lib._si_ocean_vertices(handle)>>2
    origin=src[ptr+2]
    for(let j=0,k=ptr;j<n;++j,k+=6){
      pos.setXYZ(j,src[k],src[k+2],-src[k+1])
      patch.setXYZ(j,src[k],src[k+1],src[k+2])
      slope.setXYZ(j,src[k+3],src[k+4],src[k+5])
    }
    pos.needsUpdate=patch.needsUpdate=slope.needsUpdate=true
  }
  return {mesh,impact:fan.mesh,update,updateSurface,report}
}
