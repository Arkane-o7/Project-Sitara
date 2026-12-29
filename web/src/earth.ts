import * as T from 'three/webgpu'
import { cameraPosition, dot, float, max, mix, normalWorld, normalize, positionWorld, pow,
  smoothstep, texture, uniform, uv, vec2, vec3 } from 'three/tsl'
import {file} from './platform'
import {unpack} from './night'

// Keep C1 night samples in one channel. On Low, halve the added
// regional layers but retain all of the original high-detail coast.
async function lights(path:string,half=false){
  const data=new Uint8Array(await (await file(path)).arrayBuffer())
  if(data.length!==1920*1920)throw Error('Incomplete regional night layer')
  const n=half?960:1920
  const pixels=half?new Uint8Array(n*n):data
  if(half)for(let y=0,k=0;y<n;y++)for(let x=0;x<n;x++){
    const i=y*3840+x*2
    pixels[k++]=(data[i]+data[i+1]+data[i+1920]+data[i+1921]+2)>>2
  }
  return luminance(pixels,n,n)
}

async function globalLights(low:boolean){
  const source=await file(low?'/night-world-low.bin':'/night-world.bin')
  const bytes=new Uint8Array(await source.arrayBuffer())
  const width=low?3375:6750,height=low?1688:3375
  const map=luminance(unpack(bytes,width*height),width,height)
  map.wrapS=T.RepeatWrapping
  return map
}

function luminance(pixels:Uint8Array<ArrayBuffer>,width:number,height:number){
  const map=new T.DataTexture(pixels,width,height,T.RedFormat)
  map.generateMipmaps=true
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.needsUpdate=true
  return map
}

export async function peninsulaLayers(low:boolean){
  const [image,night,coast,world]=await Promise.all([
    new T.ImageLoader().loadAsync('/peninsula.jpg'),lights('/peninsula-night.bin',low),lights('/night.bin'),globalLights(low)
  ])
  if(image.width!==1920||image.height!==1920)throw Error('Incomplete regional daylight layer')
  const day=new T.Texture()
  if(low){
    const surface=document.createElement('canvas')
    surface.width=surface.height=960
    const ctx=surface.getContext('2d')
    if(!ctx)throw Error('Could not scale the daylight layer')
    ctx.drawImage(image,0,0,960,960)
    day.image=surface
  }else day.image=image
  day.colorSpace=T.SRGBColorSpace
  day.needsUpdate=true
  return {day,night,coast,world}
}

export const geographic = (lat: number, lon: number) => new T.Vector3(
  Math.cos(lat)*Math.cos(lon), Math.sin(lat), -Math.cos(lat)*Math.sin(lon)
)

export async function earthLayers() {
  const load = new T.TextureLoader()
  const [day,air]=await Promise.all([
    load.loadAsync('/world.200412.3x5400x2700.jpg'),
    load.loadAsync('/T_Weather.png')
  ])
  if(air.image.width!==2048 || air.image.height!==1024)throw Error('Weather pack missing or damaged')
  day.colorSpace = T.SRGBColorSpace
  for (const t of [day,air]) t.wrapS = T.RepeatWrapping

  return {sun:uniform(geographic(-.31,2.68)),drift:uniform(new T.Vector2()),day,air}
}

// Only the separate engineering lab uses a mesh globe.
export async function buildEarth(low:boolean){
  const {sun,drift,day,air}=await earthLayers()
  const root = new T.Group()
  const globe = new T.SphereGeometry(1,low?128:256,low?72:144)
  const view = normalize(cameraPosition.sub(positionWorld))
  const n = normalize(normalWorld)
  const facing = dot(view,n).clamp(0,1)
  const light = dot(n,sun)
  const scatter = smoothstep(-.17,.23,light)
  const twilight=smoothstep(-.32,-.035,light).mul(float(1).sub(smoothstep(-.06,.16,light)))
  const twilightFill=vec3(.017,.026,.065).mul(twilight).mul(facing.mul(.32).add(.68))
  const dayMix = smoothstep(-.06,.18,light)
  const terminator = smoothstep(-.065,.04,light)
  const shadowUv = uv().add(drift).add(vec2(.0015,.00065).mul(float(1).sub(dayMix.mul(.75))))
  const shadow = texture(air,shadowUv).g.pow(1.45).mul(.72)
  const surface = texture(day).rgb
  const city = texture(air).r
  const oceans = smoothstep(.006,.034,surface.b.sub(surface.r))
  const glint = pow(max(dot(n,normalize(sun.add(view))),0),135).mul(oceans).mul(terminator)
  const daylight = max(light,0).mul(2.85).add(.15).mul(terminator)
  const twilit = mix(vec3(1,.37,.13),vec3(1,.99,.96),dayMix)
  const diffuse = surface.mul(daylight.mul(twilit)).mul(float(1).sub(shadow.mul(.65)))
  const emissive = pow(city,2.2).mul(float(1).sub(dayMix)).mul(vec3(1.8,.82,.31))
  const slant = pow(float(1).sub(facing),2.65)
  const haze = vec3(.087,.293,.69).mul(slant.mul(.73).add(.075)).mul(scatter)
  const airglow = vec3(.019,.07,.17).mul(pow(float(1).sub(facing),6)).mul(scatter)
  const rock = new T.MeshBasicNodeMaterial()
  const indirect=vec3(.035,.058,.135).mul(smoothstep(-.32,-.035,light)).add(.008)
  rock.colorNode = diffuse.add(emissive).add(surface.mul(indirect)).add(haze).add(twilightFill)
    .add(glint.mul(vec3(.72,.53,.3))).add(airglow)
  root.add(new T.Mesh(globe,rock))

  const weather = new T.MeshBasicNodeMaterial({ transparent:true, depthWrite:false })
  const flow=uv().add(drift)
  const sheet=texture(air,flow).g
  function grain(a:number,b:number){
    const st=flow.mul(vec2(a,b)).fract()
    return texture(air,vec2(st.x,st.y.mul(2).sub(1).abs().oneMinus())).b
  }
  const detail=grain(13,7),fine=grain(107,54)
  const cover=sheet.mul(detail.sub(.345).mul(.72).add(fine.sub(.345).mul(.45)).add(1.18)).clamp(0,1)
  const cloudDay=smoothstep(-.096,.23,light)
  const overcast=mix(vec3(.023,.033,.094),vec3(.25,.38,.63),cloudDay)
  const solar=mix(vec3(1,.32,.12),vec3(1,.98,.94),cloudDay)
    .mul(smoothstep(-.065,.06,light)).mul(max(light,0).mul(1.3).add(.22))
  weather.colorNode=overcast.add(solar).mul(detail.mul(.48).add(fine.mul(.24)).add(.59)).add(haze).add(twilightFill)
  weather.opacityNode=cover.mul(.95).mul(smoothstep(.03,.12,facing))
  const clouds = new T.Mesh(globe,weather)
  clouds.scale.setScalar(1+6000/6378136.6)
  clouds.renderOrder=1
  root.add(clouds)

  // Scaled analytic falloff outside the solid limb. This is a visual model.
  const outer = new T.MeshBasicNodeMaterial({
    transparent:true, blending:T.AdditiveBlending, side:T.BackSide, depthWrite:false
  })
  const tangent = float(1).sub(dot(view,n).abs().mul(5.29)).clamp(0,1)
  outer.colorNode = mix(vec3(.40,.15,.035),vec3(.087,.38,.97),smoothstep(-.2,.02,light.negate()))
  outer.opacityNode = pow(float(1).sub(tangent),5).mul(smoothstep(-.19,.05,light.negate())).mul(.84)
  const limb = new T.Mesh(globe,outer)
  limb.scale.setScalar(1.018)
  limb.renderOrder=2
  root.add(limb)
  return { root, sun, drift, clouds, day, air }
}
