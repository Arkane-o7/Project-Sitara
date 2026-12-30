import * as T from 'three/webgpu'
import {cameraPosition,dot,max,mix,normalWorld,normalize,positionWorld,pow,
  smoothstep,texture,uniform,uv,vec2,vec3} from 'three/tsl'
import {low} from './platform'
import {geographic} from './earth'

// Title art only. Three north-up derivatives of the game's NASA inputs let the
// menu run before the regional night grids, terrain and flight shaders arrive.
// The Dawn camera and all flown views continue to use the full atmosphere.
export async function openingEarth(){
  const loader=new T.TextureLoader()
  const [map,weather,lights]=await Promise.all([
    loader.loadAsync('/title-day.jpg'),loader.loadAsync('/title-clouds.jpg'),loader.loadAsync('/title-night.jpg')
  ])
  for(const t of [map,weather,lights]){
    if(t.image.width!==2048||t.image.height!==1024)throw Error('Invalid opening map')
    t.wrapS=T.RepeatWrapping
    t.anisotropy=low?1:4
  }
  map.colorSpace=T.SRGBColorSpace
  const sun=uniform(new T.Vector3())
  const drift=uniform(new T.Vector2())
  const field=new T.Scene()
  const shell=new T.SphereGeometry(1,low?160:320,low?96:192)
  const eye=normalize(cameraPosition.sub(positionWorld))
  const n=normalize(normalWorld)
  const mu=dot(n,eye).clamp(0,1)
  const noon=dot(n,sun)
  const lit=smoothstep(-.1,.28,noon)
  const ground=texture(map).rgb
  const coords=uv().add(drift)
  const base=texture(weather,coords).r
  const cloudShadow=texture(weather,coords.add(vec2(.0016,-.0008))).r
  const ocean=smoothstep(.001,.025,ground.b.sub(ground.r))
  const cloud=pow(base,1.18).mul(.82)
  const tilt=pow(mu.oneMinus(),2.9)
  const flare=pow(max(dot(n,normalize(sun.add(eye))),0),170).mul(ocean)
  const warm=mix(vec3(1,.5,.24),vec3(1.07,1.09,1.16),smoothstep(.01,.48,noon))
  const haze=vec3(.034,.19,.57).mul(tilt.mul(.86).add(.125))
  const albedo=ground.mul(vec3(.97,1.06,1.17)).add(ocean.mul(vec3(.002,.018,.047)))
  const land=albedo.mul(cloudShadow.mul(.72).oneMinus()).mul(1.92)
  const sky=mix(land.add(flare.mul(1.52)),vec3(.98,1.07,1.21),cloud)
  const diffuse=sky.mul(noon.max(0).mul(.94).add(.21)).mul(warm)
  const nearRim=pow(mu.oneMinus(),7).mul(vec3(.48,.93,1.7))
  const city=texture(lights).r
  const visible=pow(city,1.68).mul(cloud.mul(.85).oneMinus()).mul(smoothstep(-.14,.08,noon).oneMinus())
  const material=new T.MeshBasicNodeMaterial()
  material.colorNode=diffuse.add(haze).add(nearRim).mul(lit)
    .add(vec3(.002,.007,.021).mul(lit.oneMinus()))
    .add(vec3(2.18,.99,.32).mul(visible))
  field.add(new T.Mesh(shell,material))

  // The back of the outer sphere is visible only beyond the solid limb.
  const air=new T.MeshBasicNodeMaterial({side:T.BackSide,transparent:true,
    depthWrite:false,blending:T.AdditiveBlending})
  const band=pow(dot(n,eye).abs().div(.217).clamp(0,1),7)
  air.colorNode=vec3(.078,.388,1.19).mul(band).mul(smoothstep(-.15,.25,noon.negate()))
  const rim=new T.Mesh(shell,air)
  rim.scale.setScalar(1.024)
  field.add(rim)
  const lens=new T.PerspectiveCamera(35,1,.05,12)
  function frame(t:number,lighting:number,card:number){
    const asia=lighting===3||card===5||card===9
    const lon=(asia?1.36:1.64)+.12*Math.sin(t*.018)
    lens.position.copy(geographic(asia?.18:-.35,lon)).multiplyScalar(1.76)
    lens.up.set(0,1,0)
    lens.lookAt(0,0,0)
    lens.rotateZ(.27)
    // Independent editorial sun for the quartet of studio lighting setups.
    sun.value.fromArray(card===6?[-.73,-.62,.26]:card===5?[-.5,.83,.18]:[[-.42,.89,-.16],[.86,.17,.37],[-.2,.76,.52],[-.65,.72,-.52]][lighting])
      .normalize().applyQuaternion(lens.quaternion)
    drift.value.x=-t*.000045
    return lens
  }
  return {field,frame,map,weather}
}
export type OpeningEarth=Awaited<ReturnType<typeof openingEarth>>
