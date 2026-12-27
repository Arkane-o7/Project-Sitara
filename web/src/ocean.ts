import * as T from 'three/webgpu'
import {Fn,abs,attribute,dot,exp,length,max,min,mix,normalize,pow,reflect,screenCoordinate,sin,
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

// Local ENU. Match Ocean.ush in the desktop game, including the signed
// gradient, slope variance and Fresnel reflection of the horizon.
function lighting(field:T.Texture) {
  field.colorSpace=T.NoColorSpace
  field.wrapS=field.wrapT=T.RepeatWrapping
  field.flipY=false
  const [eye,sun,first,last,breaker,hullAt,craft,boatAxis,sill,bay]=Array.from({length:10},()=>uniform(new T.Vector3()))
  const material=new T.MeshBasicNodeMaterial({side:T.DoubleSide,fog:false})
  const p=attribute<'vec3'>('seaCoord','vec3')
  const altitude=eye.z.sub(p.z).sub(dot(p.xy,p.xy).div(12756273))
  const vanish=smoothstep(1100,2610,altitude)
  const fade=smoothstep(1400,8300,length(eye.sub(p)))
  const blend=mix(1,vanish.oneMinus().mul(fade.oneMinus()),smoothstep(150,800,altitude))
  const grain=dot(screenCoordinate.xy.floor(),vec2(.06711056,.00583715)).fract().mul(52.982).fract()
  const dock=sill.xy.sub(p.xy)
  const inside=step(0,sill.z).mul(step(abs(dock.x),bay.x.add(.14)))
    .mul(step(-.06,dock.y)).mul(step(dock.y,bay.y.add(.23)))
  const dry=inside.mul(step(sill.z,0))
  material.maskNode=blend.greaterThan(grain.add(.00001).add(dry))
  material.colorNode=Fn(()=>{
    const slope=attribute<'vec3'>('slope','vec3')
    const v=normalize(eye.sub(p)).toVar(),range=length(eye.sub(p)).toVar()
    const waves=texture(field,p.xy.div(48).add(first.xy)).rgb.sub(.5).toVar()
    const chop=texture(field,p.xy.div(11).add(vec2(first.z,last.x))).rgb.sub(.5).toVar()
    const fine=texture(field,p.xy.div(2.3).add(last.yz)).rgb.sub(.5).toVar()
    const shelter=inside.mul(smoothstep(0,6.2,dock.y))
    const strength=breaker.x.mul(max(slope.z.clamp(0,1),shelter.mul(.23)))
    const gradients=slope.xy.add(waves.xy.mul(.52).add(chop.xy.mul(.39)).add(fine.xy.mul(.31)).mul(strength)).toVar()
    const age=max(0,breaker.y)
    const splash=breaker.z.div(8.5).clamp(0,1).mul(step(0,breaker.y)).mul(exp(age.mul(-.63)))
    const cm=p.sub(hullAt).toVar()
    const d=length(cm.xy)
    const front=d.sub(1.54).sub(age.mul(3.35))
    const pulse=exp(abs(front).mul(-.52)).mul(splash)
    gradients.addAssign(cm.xy.div(max(d,.1)).mul(pulse.mul(.33)).mul(sin(front.mul(5.7))))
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
    const normal=normalize(vec3(gradients,1)).toVar()
    const ray=reflect(v.negate(),normal).toVar()
    const facing=dot(normal,v).clamp(0,1)
    const fresnel=pow(facing.oneMinus(),5).mul(.9791).add(.0209)
    const day=smoothstep(-.155,.18,sun.z)
    const direct=smoothstep(-.025,.085,sun.z)
    const horizon=mix(vec3(.008,.016,.039),vec3(.46,.653,.77),day)
    const dome=mix(vec3(.002,.0055,.016),vec3(.048,.205,.448),day)
    const beam=mix(vec3(1,.41,.14),vec3(1,.96,.85),smoothstep(-.02,.28,sun.z))
    const sky=mix(horizon,dome,pow(ray.z.clamp(0,1),.56)).toVar()
    sky.addAssign(beam.mul(direct.mul(.32)).mul(pow(dot(ray,sun).clamp(0,1),12)))
    const water=mix(vec3(.0019,.0056,.012),vec3(.0035,.048,.077),day)
      .mul(dot(normal,sun).clamp(0,1).mul(.6).add(.74).add(waves.z.mul(.24)))
    const half=normalize(sun.add(v).add(vec3(0,0,.00001)))
    const cos2=max(.0001,pow(dot(normal,half).clamp(0,1),2))
    const variance=smoothstep(30,450,range).mul(.008).add(.0016).add(strength.mul(strength).mul(.0026))
    const distribution=exp(cos2.sub(1).div(variance.mul(cos2))).div(variance.mul(Math.PI).mul(cos2).mul(cos2))
    const spec=pow(dot(half,v).clamp(0,1).oneMinus(),5).mul(.9791).add(.0209)
    const glint=min(20,spec.mul(distribution).div(max(.2,facing.mul(4)))).mul(direct)
    const surface=mix(water,sky,fresnel).add(beam.mul(glint.mul(3.25))).toVar()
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
    const shadowRay=from.add(sun.mul(max(0,dot(from,sun).negate())))
    const shadow=smoothstep(1.28,abs(cm.z).mul(.012).add(1.95),length(shadowRay)).oneMinus()
    surface.mulAssign(shadow.mul(direct).mul(.67).oneMinus())
    const hit=max(0,dot(from,ray).negate())
    const mirrored=from.add(ray.mul(hit))
    const extent=mirrored.z.negate().clamp(-.7,.7).mul(.19).add(1.48)
    const hull=smoothstep(extent.sub(.23),extent.add(.1),length(mirrored)).oneMinus().mul(step(.005,hit))
    surface.assign(mix(surface,mix(vec3(.017,.021,.027),vec3(.32,.315,.28),
      day.mul(smoothstep(-.65,.42,mirrored.z))),hull.mul(fresnel).mul(.84)))
    const contact=smoothstep(.05,.5,abs(d.sub(1.66))).oneMinus().mul(smoothstep(1,1.67,abs(cm.z)).oneMinus())
    const boatShade=step(0,craft.z).mul(smoothstep(.58,1.27,length(vec2(across.div(1.44),aft.div(3.75)))).oneMinus())
    surface.mulAssign(boatShade.mul(direct.mul(.36).add(.3)).oneMinus())
    surface.assign(mix(surface,mix(vec3(.005,.012,.018),vec3(.05,.26,.3),day),trail.mul(.84).clamp(0,1)))
    const foam=contact.mul(.44).add(pulse.mul(1.48)).add(splash.mul(.4).mul(step(front,0))).add(trail.mul(1.57))
      .mul(smoothstep(-.32,.32,suds.add(.02))).clamp(0,1)
    surface.assign(mix(surface,mix(vec3(.026,.036,.052),vec3(.68,.79,.78),day),foam))
    const mist=mix(horizon,water.mul(1.8),smoothstep(.008,.215,v.z))
    return max(vec3(0),mix(surface,mist,exp(range.mul(-.000136)).oneMinus()))
  })()
  return {material,inputs:[eye,sun,first,last,breaker,hullAt,craft,boatAxis,sill,bay]}
}

export function ocean(lib:OceanLibrary,field:T.Texture,low:boolean) {
  const {material,inputs}=lighting(field)
  const geo=new T.BufferGeometry()
  const mesh=new T.Mesh(geo,material)
  mesh.visible=false
  mesh.frustumCulled=false
  let handle=0,vertices=0,origin=0,revision=0
  const dynamic=(size:number)=>new T.BufferAttribute(new Float32Array(size*3),3).setUsage(T.DynamicDrawUsage)
  const axes=new T.Matrix4(),east=new T.Vector3(),north=new T.Vector3(),up=new T.Vector3()
  const report=()=>({visible:mesh.visible,origin,vertices,revision,shift:mesh.position.toArray(),craft:inputs[6].value.toArray()})
  function update({s}:Frame,c:T.Camera,follow=false) {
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
    mesh.position.set(params[p+24],params[p+26],-params[p+25])
    for(let i=0;i<inputs.length;i++)inputs[i].value.fromArray(params,p+9+3*i+(i>=5?3:0))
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
  return {mesh,update,report}
}
