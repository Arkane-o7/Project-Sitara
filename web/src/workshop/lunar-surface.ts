import * as T from 'three/webgpu'
import {Fn,If,abs,cross,dot,float,fract,length,max,mix,normalize,positionLocal,smoothstep,texture,
  uniform,uv,vec2,vec3} from 'three/tsl'
import {file} from '../platform'
import type {State} from './vehicle'

// X10 NASA SVS / LROC / LOLA. The surface is displaced at full scale.
// Keep both bytes of the source elevations, including on WebGL 2.
export async function terrain(path:string,width:number,magic=0x4c4f4c41){
  const raw=await (await file(path)).arrayBuffer()
  const header=new DataView(raw)
  if(header.getUint32(0)!==magic||header.getUint16(4,true)!==width||header.getUint16(6,true)!==width/2)
    throw Error('Unexpected grid scale in '+path)
  const decoded=new Blob([new Uint8Array(raw,8)]).stream().pipeThrough(new DecompressionStream('deflate'))
  const data=new Uint8Array(await new Response(decoded).arrayBuffer())
  if(data.length!==width*width)throw Error('Incomplete grid in '+path)
  return data
}

// The image is north first. SphereGeometry has +Y north, +X at (0,0)
// and -Z at 90 degrees east, matching the core's surface quaternion.
export function relief(data:Uint8Array,width:number,segments:number,radius=1737400,step=.5,offset=10000,
  datum?:(u:number,v:number)=>number){
  const shape=new T.SphereGeometry(1,segments,segments/2)
  const p=shape.getAttribute('position')
  const sample=(i:number,j:number)=>{
    const k=2*(Math.max(0,Math.min(width/2-1,j))*width+(i+width)%width)
    return (data[k]+data[k+1]*256)*step-offset
  }
  for(let y=0,i=0;y<=segments/2;y++){
    const b=y*width/segments-.5,v=Math.floor(b)
    for(let x=0;x<=segments;x++,i++){
      const a=(y===0||y===segments/2?0:x*width/segments)-.5,u=Math.floor(a)
      const h=(row:number)=>T.MathUtils.lerp(sample(u,row),sample(u+1,row),a-u)
      const level=datum?.(y===0||y===segments/2?0:x/segments,2*y/segments)??0
      const f=1+(T.MathUtils.lerp(h(v),h(v+1),b-v)+level)/radius
      p.setXYZ(i,p.getX(i)*f,p.getY(i)*f,p.getZ(i)*f)
    }
  }
  shape.computeBoundingSphere()
  return shape
}

export async function lunarSurface(low:boolean){
  const root=low?'/moon-low':'/moon',w=low?2048:4096
  const [photo,samples,strip]=await Promise.all([new T.TextureLoader().loadAsync(root+'.jpg'),
    terrain(root+'.bin',w),terrain(root+'-approach.bin',w)])
  if(photo.image.width!==w||photo.image.height!==w/2)throw Error('Unexpected lunar colour grid')
  photo.colorSpace=T.SRGBColorSpace
  photo.wrapS=T.RepeatWrapping
  photo.anisotropy=low?2:8
  const heights=new T.DataTexture(samples,w,w/2,T.RGFormat)
  heights.wrapS=T.RepeatWrapping
  heights.minFilter=heights.magFilter=T.LinearFilter
  heights.needsUpdate=true
  const finer=new T.DataTexture(strip,w,w/2,T.RGFormat)
  finer.minFilter=finer.magFilter=T.LinearFilter
  finer.needsUpdate=true
  const detail=uniform(0)

  const scene=new T.Scene(),eye=new T.PerspectiveCamera()
  const material=new T.MeshBasicNodeMaterial({toneMapped:false})
  const sun=uniform(new T.Vector3()),viewer=uniform(new T.Vector3()),earth=uniform(new T.Vector3())
  const illumination=uniform(1),chart=uniform(0)
  const shade=Fn(()=>{
    const p=positionLocal
    const up=normalize(p).toVar()
    const polar=vec3(0,1,0)
    const east=normalize(cross(polar,up))
    const north=cross(up,east)
    const toward=normalize(viewer.sub(p))
    const albedo=texture(photo,uv()).rgb
    const base=mix(vec3(dot(albedo,vec3(.213,.715,.072))),albedo,.58)
    const addr=vec2(uv().x,uv().y.oneMinus())
    // The denser field wraps 180 degrees. Fade to the global grid at
    // the edges, and as a pixel projects to many kilometres of surface.
    const tile=vec2(fract(addr.x.add(6/360)).mul(360/64),addr.y.sub(79/180).mul(180/32))
    const edge=abs(tile.sub(.5))
    const weight=detail.mul(smoothstep(.444,.5,max(edge.x,edge.y)).oneMinus()).toVar()
    const stride=mix(float(1),float(64/360),weight).div(w)
    // RG8 little endian. Interpolate linearly *before* decoding.
    const sample=(xy:T.Node<'vec2'>)=>{
      const enc=vec2(0,0).toVar()
      If(weight.lessThan(1),()=>{enc.assign(texture(heights,xy).level(float(0)).rg)})
      If(weight.greaterThan(0),()=>{
        const local=tile.add(xy.sub(addr).mul(360/64))
        enc.assign(mix(enc,texture(finer,local).level(float(0)).rg,weight))
      })
      return dot(enc,vec2(127.5,32640)).sub(10000)
    }
    const longitudeScale=max(.08,length(up.xz))
    const metres=stride.mul(2*Math.PI*1737400)
    const dx=vec2(stride,0),dy=vec2(0,stride.mul(2))
    const slopeE=sample(addr.add(dx)).sub(sample(addr.sub(dx))).div(longitudeScale.mul(metres).mul(2))
    const slopeN=sample(addr.sub(dy)).sub(sample(addr.add(dy))).div(metres.mul(2))
    const normal=normalize(up.sub(east.mul(slopeE)).sub(north.mul(slopeN))).toVar()
    const horizon=dot(up,sun)
    const incidence=dot(normal,sun).max(0)
    const emission=dot(normal,toward).max(.001)
    // X12 lunar-Lambert disk function. Blend weight, phase curve and
    // exposure are visual estimates, not a photometric calibration.
    const scatter=mix(incidence,incidence.mul(2).div(incidence.add(emission)),.68)
    const phase=dot(sun,toward).mul(.24).add(.78)
    const visible=smoothstep(-.066,.012,horizon)
    const lit=visible.toVar()
    // Sample relief toward the Sun, including the drop below the tangent.
    const delta=vec2(dot(east,sun).div(longitudeScale),dot(north,sun).negate().mul(2)).mul(stride)
    const here=sample(addr)
    for(const step of low?[1.25,2.9,5.2,9.5,17]:[1.1,2.2,3.9,6.5,10,15,23,34]){
      const d=metres.mul(step)
      const rise=sample(addr.add(delta.mul(step))).sub(here).sub(d.mul(d).div(2*1737400))
      const separation=horizon.mul(d).sub(rise)
      lit.mulAssign(smoothstep(d.mul(-.009),d.mul(.006),separation))
    }
    // Earthshine is a separate low-light exposure. Weight it by the
    // apparent sunlit fraction of Earth and keep the far side dark.
    const earthPhase=dot(sun,earth).oneMinus().mul(.5)
    const bounce=dot(normal,earth).max(0).sqrt().mul(earthPhase)
      .mul(vec3(.09,.096,.110))
    const daylight=scatter.mul(phase).mul(lit).mul(illumination)
    const direct=vec3(1.327,1.315,1.225).mul(daylight)
    // In map view only, lift the dark hemisphere for navigation.
    return base.mul(direct.add(bounce).add(chart.mul(.13)))
  })
  material.colorNode=shade()
  const globe=new T.Mesh(relief(samples,w,low?224:576),material)
  const occluder=new T.Mesh(new T.SphereGeometry(1,120,72),new T.MeshBasicMaterial({colorWrite:false}))
  occluder.renderOrder=-1
  scene.add(globe,occluder)
  const centre=new T.Vector3(),source=new T.Vector3()
  let report:object|undefined
  function render(renderer:T.WebGPURenderer,outer:T.PerspectiveCamera,s:State,frame:T.Quaternion,map:boolean){
    const j=s.journey
    if(!j)return
    const [a,b,c,d]=j.attitude
    globe.quaternion.copy(frame).multiply(new T.Quaternion(b,c,d,a))
    const local=globe.quaternion.clone().invert()
    const r=s.radius/j.radius
    centre.set(...j.moon).applyQuaternion(frame).divideScalar(j.radius)
    eye.copy(outer)
    eye.position.copy(outer.position).multiplyScalar(r).sub(centre)
    const range=eye.position.length()
    detail.value=map?0:1-T.MathUtils.smoothstep(range,1.65,3.2)
    eye.near=Math.max(.00004,(range-1.015)*.25)
    eye.far=range+2
    eye.updateProjectionMatrix()
    eye.updateMatrixWorld()
    viewer.value.copy(eye.position).applyQuaternion(local)
    sun.value.set(...s.sun).applyQuaternion(frame).applyQuaternion(local).normalize()
    earth.value.copy(centre).negate().normalize().applyQuaternion(local)
    chart.value=map?1:0
    occluder.position.copy(centre).negate()
    occluder.scale.setScalar(r)
    // Allow Earth to occlude a distant Moon without clipping the mask.
    occluder.visible=outer.position.length()*r<range+r+1
    if(occluder.visible){
      eye.near=Math.min(eye.near,Math.max(.0001,(outer.position.length()-1)*r*.25))
      eye.updateProjectionMatrix()
    }
    source.set(...s.sun).applyQuaternion(frame)
    const angularRadius=Math.asin(Math.min(1,r/centre.length()))
    const separation=source.angleTo(occluder.position)
    illumination.value=T.MathUtils.smoothstep(separation-angularRadius,-.0047,.0047)
    renderer.render(scene,eye)
    const sub=viewer.value.clone().normalize()
    report={width:w,range,detail:detail.value,longitude:Math.atan2(-sub.z,sub.x)*180/Math.PI,
      latitude:Math.asin(sub.y)*180/Math.PI,phase:(1+sub.dot(sun.value))*.5,
      sunElevation:Math.asin(sub.dot(sun.value))*180/Math.PI,
      centre:new T.Vector3().project(eye).toArray(),orientation:globe.quaternion.toArray()}
  }
  return {render,stats:()=>report}
}
