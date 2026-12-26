import * as T from 'three/webgpu'
import { cameraPosition, dot, float, max, mix, normalWorld, normalize, positionWorld, pow,
  smoothstep, texture, uniform, uv, vec2, vec3 } from 'three/tsl'

export const geographic = (lat: number, lon: number) => new T.Vector3(
  Math.cos(lat)*Math.cos(lon), Math.sin(lat), -Math.cos(lat)*Math.sin(lon)
)

export async function buildEarth(low: boolean) {
  const load = new T.TextureLoader()
  const [day,night,bytes] = await Promise.all([
    load.loadAsync('/world.200412.3x5400x2700.jpg'),
    load.loadAsync('/BlackMarble_2016_01deg_gray.jpg'),
    fetch('/clouds.bin').then(r => r.arrayBuffer())
  ])
  if (bytes.byteLength !== 2048*1024) throw Error('Cloud pack missing or damaged')
  day.colorSpace = T.SRGBColorSpace
  const density = new T.DataTexture(new Uint8Array(bytes),2048,1024,T.RedFormat)
  density.generateMipmaps = true
  density.magFilter = T.LinearFilter
  density.minFilter = T.LinearMipmapLinearFilter
  density.needsUpdate = true
  for (const t of [day,night,density]) t.wrapS = T.RepeatWrapping

  const root = new T.Group()
  const globe = new T.SphereGeometry(1,low?128:256,low?72:144)
  const sun = uniform(geographic(-.31,2.68))
  const drift = uniform(new T.Vector2())
  const view = normalize(cameraPosition.sub(positionWorld))
  const n = normalize(normalWorld)
  const facing = dot(view,n).clamp(0,1)
  const light = dot(n,sun)
  const scatter = smoothstep(-.17,.23,light)
  const dayMix = smoothstep(-.06,.18,light)
  const terminator = smoothstep(-.065,.04,light)
  const shadowUv = uv().add(drift).add(vec2(.0015,.00065).mul(float(1).sub(dayMix.mul(.75))))
  const shadow = texture(density,shadowUv).r.pow(1.45).mul(.72)
  const surface = texture(day).rgb
  const city = texture(night).r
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
  rock.colorNode = diffuse.add(emissive).add(surface.mul(.018)).add(haze)
    .add(glint.mul(vec3(.72,.53,.3))).add(airglow)
  root.add(new T.Mesh(globe,rock))

  const weather = new T.MeshBasicNodeMaterial({ transparent:true, depthWrite:false })
  const cover = texture(density,uv().add(drift)).r.pow(1.45).mul(.74)
  weather.colorNode = vec3(.73,.8,.87).mul(twilit).mul(daylight.mul(.75).add(.006)).add(haze)
  weather.opacityNode = cover.mul(.91)
  const clouds = new T.Mesh(globe,weather)
  clouds.scale.setScalar(1.0017)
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
  return { root, sun, drift, clouds }
}
