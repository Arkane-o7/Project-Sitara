import * as T from 'three/webgpu'
import {Fn,abs,asin,atan,cross,dot,exp,float,length,max,mix,normalize,positionLocal,smoothstep,
  texture,uniform,uv,vec2,vec3} from 'three/tsl'
import {relief,terrain} from './lunar-surface'
import type {State} from './vehicle'

const radius=3389500

// North-up Viking colours and metre samples at full relief. Render at a
// separate origin so a 200 million kilometre baseline costs no local detail.
export async function marsSurface(low:boolean){
  const w=low?1440:5760
  const [photo,samples,areoid]=await Promise.all([new T.TextureLoader().loadAsync(low?'/mars.jpg':'/mars-high.jpg'),
    terrain(low?'/mars-low.bin':'/mars.bin',w,0x4d4f4c41),terrain('/mars-datum.bin',360,0x4152454f)])
  if(photo.image.width!==w||photo.image.height!==w/2)throw Error('Unexpected Mars colour grid')
  photo.colorSpace=T.SRGBColorSpace
  photo.wrapS=T.RepeatWrapping
  photo.anisotropy=low?2:8
  const heights=new T.DataTexture(samples,w,w/2,T.RGFormat)
  heights.wrapS=T.RepeatWrapping
  heights.minFilter=heights.magFilter=T.LinearFilter
  heights.needsUpdate=true
  const datum=new T.DataTexture(areoid,360,180,T.RGFormat)
  datum.wrapS=T.RepeatWrapping
  datum.minFilter=datum.magFilter=T.LinearFilter
  datum.needsUpdate=true
  function reference(u:number,v:number){
    const a=u*360-.5,b=v*180-.5,col=Math.floor(a),row=Math.floor(b)
    const cell=(x:number,y:number)=>{
      const k=2*(360*Math.max(0,Math.min(y,179))+(x+360)%360)
      return areoid[k]+areoid[k+1]*256-20000
    }
    const line=(y:number)=>T.MathUtils.lerp(cell(col,y),cell(col+1,y),a-col)
    return T.MathUtils.lerp(line(row),line(row+1),b-row)
  }
  const scene=new T.Scene(),eye=new T.PerspectiveCamera()
  const material=new T.MeshBasicNodeMaterial({toneMapped:false})
  const sun=uniform(new T.Vector3()),viewer=uniform(new T.Vector3())
  const chart=uniform(0),spread=uniform(1)
  const shade=Fn(()=>{
    const p=positionLocal
    const up=normalize(p).toVar()
    const east=normalize(cross(vec3(0,1,0),up))
    const north=cross(up,east)
    const toward=normalize(viewer.sub(p))
    const albedo=texture(photo,uv()).rgb
    const base=mix(vec3(dot(albedo,vec3(.213,.715,.072))),albedo,.78).mul(vec3(1.19,1.03,.94))
    const addr=vec2(uv().x,uv().y.oneMinus())
    const stride=spread.div(w)
    const sample=(xy:T.Node<'vec2'>)=>dot(texture(heights,xy).level(float(0)).rg,vec2(255,65280)).sub(10000)
    const metres=stride.mul(Math.PI*2*radius)
    const dx=vec2(stride,0),dy=vec2(0,stride.mul(2))
    const parallel=max(.09,length(up.xz))
    const slopeE=sample(addr.add(dx)).sub(sample(addr.sub(dx))).div(parallel.mul(metres).mul(2))
    const slopeN=sample(addr.sub(dy)).sub(sample(addr.add(dy))).div(metres.mul(2))
    const normal=normalize(up.sub(east.mul(slopeE)).sub(north.mul(slopeN))).toVar()
    const horizon=dot(up,sun)
    const incidence=dot(normal,sun).max(0)
    const emission=dot(up,toward).clamp(.001,1)
    const disk=mix(incidence,incidence.mul(2).div(incidence.add(emission)),.47)
    const lit=smoothstep(-.047,.016,horizon).toVar()
    const dir=vec2(dot(east,sun).div(parallel),dot(north,sun).negate().mul(2)).mul(stride)
    const here=sample(addr)
    for(const k of low?[1.1,2.7,5.8,12]:[1,1.8,3,4.8,8,13,21,34,55]){
      const d=metres.mul(k)
      const obstacle=sample(addr.add(dir.mul(k))).sub(here).sub(d.mul(d).div(2*radius))
      lit.mulAssign(smoothstep(d.mul(-.009),d.mul(.008),horizon.mul(d).sub(obstacle)))
    }
    const diffuse=smoothstep(-.14,.36,horizon).mul(.12)
    // Estimate sky obstruction in small hollows with the four measured
    // neighbours. Only reduce the diffuse fill where ridges block light.
    const rim=sample(addr.add(dx)).add(sample(addr.sub(dx))).add(sample(addr.add(dy)))
      .add(sample(addr.sub(dy))).mul(.25).sub(here).div(metres)
    const openSky=rim.max(0).mul(3).min(.75).oneMinus()
    const surface=base.mul(disk.mul(lit).mul(1.24).add(diffuse.mul(openSky)).add(chart.mul(.16)))
    // Estimated optical depth. The slant column rises at the limb and
    // thins above highlands. Blue-white condensate haze at high latitudes.
    const air=max(.055,emission)
    const pole=smoothstep(.59,.94,abs(up.y))
    const optical=exp(here.div(-11000)).mul(pole.mul(.15).add(.063)).div(air)
    const tint=mix(vec3(.50,.305,.155),vec3(.455,.649,.78),pole)
    const sunlight=smoothstep(-.176,.24,horizon).mul(horizon.max(0).mul(.54).add(.465))
    const dust=optical.negate().exp().oneMinus().mul(.88)
    return mix(surface,tint.mul(sunlight),dust)
  })
  material.colorNode=shade()
  const globe=new T.Mesh(relief(samples,w,low?240:640,radius,1,10000,reference),material)
  const positions=globe.geometry.getAttribute('position')
  const north=positions.getY(0)*radius,south=-positions.getY(positions.count-1)*radius
  const mist=new T.MeshBasicNodeMaterial({toneMapped:false,side:T.BackSide,transparent:true,
    blending:T.AdditiveBlending,depthWrite:false})
  const haze=Fn(()=>{
    const toward=normalize(viewer.sub(positionLocal))
    const tangent=positionLocal.sub(toward.mul(dot(positionLocal,toward)))
    const n=normalize(tangent)
    const address=vec2(atan(n.z.negate(),n.x).div(2*Math.PI).add(.5),asin(n.y.clamp(-1,1)).div(-Math.PI).add(.5))
    const level=dot(texture(datum,address).level(float(0)).rg,vec2(255,65280)).sub(20000)
    const height=length(tangent).sub(1).mul(radius).sub(level)
    const opacity=exp(max(-1,height.div(11000)).negate()).mul(.55).min(.91)
    const daylight=smoothstep(-.135,.30,dot(n,sun))
    const ice=smoothstep(.62,.94,abs(n.y))
    const colour=mix(vec3(.43,.256,.173),vec3(.338,.474,.622),ice)
    return colour.mul(daylight).mul(opacity).mul(smoothstep(96000,112000,height).oneMinus())
  })
  mist.colorNode=haze()
  const shell=new T.Mesh(new T.SphereGeometry(1.034,low?128:288,low?64:144),mist)
  scene.add(globe,shell)
  let report:object|undefined
  function render(renderer:T.WebGPURenderer,outer:T.PerspectiveCamera,s:State,frame:T.Quaternion,map:boolean){
    const m=s.planet
    if(!m)return
    const [a,b,c,d]=m.attitude
    globe.quaternion.copy(frame).multiply(new T.Quaternion(b,c,d,a))
    shell.quaternion.copy(globe.quaternion)
    const local=globe.quaternion.clone().invert()
    eye.copy(outer)
    if(!map)eye.position.multiplyScalar(s.radius).sub(new T.Vector3(...m.mars).applyQuaternion(frame)).divideScalar(radius)
    const range=eye.position.length()
    eye.near=Math.max(.00004,(range-1.04)*.5)
    eye.far=range+2
    eye.updateProjectionMatrix()
    eye.updateMatrixWorld()
    viewer.value.copy(eye.position).applyQuaternion(local)
    sun.value.set(...s.sun).applyQuaternion(frame).applyQuaternion(local).normalize()
    spread.value=T.MathUtils.clamp(w*(range-1)*Math.tan(eye.fov*Math.PI/360)/4600,1,6)
    chart.value=map?1:0
    renderer.render(scene,eye)
    const sub=viewer.value.clone().normalize()
    report={width:w,colourWidth:photo.image.width,north,south,range,longitude:Math.atan2(-sub.z,sub.x)*180/Math.PI,latitude:Math.asin(sub.y)*180/Math.PI,
      phase:(1+sub.dot(sun.value))*.5,sunElevation:Math.asin(sub.dot(sun.value))*180/Math.PI,
      centre:new T.Vector3().project(eye).toArray(),orientation:globe.quaternion.toArray()}
  }
  return {render,stats:()=>report}
}
