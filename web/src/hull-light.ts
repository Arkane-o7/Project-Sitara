import * as T from 'three/webgpu'
import {cameraPosition,dot,materialColor,materialRoughness,mix,normalWorld,normalize,positionLocal,
  positionWorld,reflect,renderGroup,smoothstep,texture,uniform,vec2,vec3} from 'three/tsl'
import type {Assembly} from './assembly'
import type {Frame} from './coordinates'
import type {discLight} from './earthshine'

// Analytic specular environment for exposed hardware only. At altitude
// there is no ground environment map. Blur the edge of the planet with
// the original finish's roughness, preserving its normal and metal maps.
export function hullLight(m:Assembly,grain:T.Texture){
  const cm=m.objects.get('CM')!
  const down=uniform(new T.Vector3()).setGroup(renderGroup)
  const planet=uniform(new T.Vector3()).setGroup(renderGroup)
  const edge=uniform(1).setGroup(renderGroup)
  const axis=uniform(new T.Vector3()).setGroup(renderGroup)
  const base=uniform(new T.Vector3()).setGroup(renderGroup)
  const hot=uniform(0).setGroup(renderGroup)
  const gradient=uniform(new T.Vector3()).setGroup(renderGroup)
  const clearance=uniform(0).setGroup(renderGroup)
  const daylight=uniform(0).setGroup(renderGroup)
  const soaked=uniform(0).setGroup(renderGroup)
  const splash=uniform(0).setGroup(renderGroup)
  const eye=normalize(cameraPosition.sub(positionWorld))
  const ray=reflect(eye.negate(),normalWorld)
  const rough=materialRoughness
  const spread=rough.mul(rough).mul(.84).add(.018)
  const amount=smoothstep(edge.sub(spread),edge.add(spread),dot(ray,down))
  const rim=dot(normalWorld,eye).abs().clamp(0,1).oneMinus().pow(5)
  const height=dot(positionWorld.sub(base),axis)
  const heat=smoothstep(.22,1.18,height).oneMinus().pow(2).mul(hot)
  // Mesh-local rivulets remain registered as the pilot rolls the module.
  // The instantaneous sea tangent is expressed relative to the centre
  // of mass, the origin of the flight frame, as in hullContact().
  const runs=texture(grain,positionLocal.xz.mul(vec2(.88,.71)).add(positionLocal.y.mul(.035)))
  const level=dot(positionWorld,gradient).add(clearance)
  const wetLine=level.sub(runs.r.sub(.5).mul(.41)).sub(runs.b.mul(.08))
  const wash=smoothstep(.03,.58,wetLine).oneMinus()
  const drops=smoothstep(.34,.84,runs.r.add(runs.b.mul(.53))).mul(splash)
  const wet=wash.max(drops).mul(soaked)
  const glaze=vec3(.052,.115,.178).mul(rim.mul(.82).add(.18)).mul(wet).mul(daylight)
  const surfaces=new Set(['shell','rim','crown','straps','base','anchors'])
  function finish(part:T.Object3D,returning:boolean){
    const cache=new Map<T.Material,T.MeshStandardNodeMaterial>()
    part.traverse(obj=>{
      if(!(obj instanceof T.Mesh)||!(obj.material instanceof T.MeshStandardMaterial))return
      if(returning&&!surfaces.has(obj.userData.surface))return
      const src=obj.material
      if(src.transparent||src.emissive.getHex())return
      let n=cache.get(src)
      if(!n){
        n=new T.MeshStandardNodeMaterial()
        T.MeshStandardMaterial.prototype.copy.call(n,src)
        n.name=src.name
        const f0=mix(vec3(src.name==='finish.silicon' ? .094 : .04),materialColor.rgb,src.metalness)
        const fresnel=mix(f0,vec3(1),rim)
        const reflection=planet.mul(fresnel).mul(amount).mul(rough.mul(.71).oneMinus())
        if(returning){
          n.colorNode=materialColor.rgb.mul(wet.mul(.38).oneMinus())
          n.roughnessNode=mix(rough,rough.mul(.19).add(.085),wet)
          n.emissiveNode=reflection.add(materialColor.rgb.mul(vec3(1,.225,.049)).mul(heat)).add(glaze)
        }else n.emissiveNode=reflection
        cache.set(src,n)
      }
      obj.material=n
    })
  }
  finish(m.objects.get('SM')!,false)
  finish(cm,true)
  function update(frame:Frame,disc:ReturnType<typeof discLight>|null,day:number){
    const s=frame.s
    down.value.copy(frame.up).negate()
    edge.value=Math.sqrt(Math.max(0,1-(s.radius/frame.centre.length())**2))
    const scale=T.MathUtils.smoothstep(s.altitude,14000,95000)/Math.PI
    if(disc)planet.value.set(disc.r,disc.g,disc.b).multiplyScalar(scale)
    else planet.value.set(0,0,0)
    base.value.copy(cm.position)
    axis.value.set(0,1,0).applyQuaternion(cm.quaternion)
    const {heatWm2,skinK}=s.entry
    hot.value=T.MathUtils.smoothstep(heatWm2,30000,450000)*.54+
              T.MathUtils.smoothstep(skinK,930,1690)*.19
    const {water,touch}=s.sea
    daylight.value=.05+.95*day
    soaked.value=0
    if(touch!==null&&water&&s.terrain?.surface==='ocean'){
      gradient.value.copy(frame.vector(water.gradient))
      clearance.value=water.clearance
      soaked.value=T.MathUtils.smoothstep(water.elapsed,0,.18)
      splash.value=Math.exp(-water.elapsed/32)
    }
  }
  return update
}
