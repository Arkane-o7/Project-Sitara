import * as T from 'three/webgpu'
import {atan,cameraPosition,dot,materialColor,materialRoughness,mix,normalWorld,normalize,positionLocal,
  positionWorld,reflect,renderGroup,smoothstep,texture,uniform,vec2,vec3} from 'three/tsl'
import type {Assembly} from './assembly'
import type {Frame} from './coordinates'
import type {discLight} from './earthshine'

// Analytic specular environment for exposed hardware only. At altitude
// there is no ground environment map. Blur the edge of the planet with
// the original finish's roughness, preserving its normal and metal maps.
export function hullLight(m:Assembly,grain:T.Texture,skirt:T.MeshStandardNodeMaterial){
  const cm=m.objects.get('CM')!
  const down=uniform(new T.Vector3()).setGroup(renderGroup)
  const planet=uniform(new T.Vector3()).setGroup(renderGroup)
  const edge=uniform(1).setGroup(renderGroup)
  const axis=uniform(new T.Vector3()).setGroup(renderGroup)
  const base=uniform(new T.Vector3()).setGroup(renderGroup)
  const hot=uniform(0).setGroup(renderGroup)
  const char=uniform(0).setGroup(renderGroup)
  const gradient=uniform(new T.Vector3()).setGroup(renderGroup)
  const clearance=uniform(0).setGroup(renderGroup)
  const daylight=uniform(0).setGroup(renderGroup)
  const soaked=uniform(0).setGroup(renderGroup)
  const splash=uniform(0).setGroup(renderGroup)
  const eye=normalize(cameraPosition.sub(positionWorld))
  const ray=reflect(eye.negate(),normalWorld)
  const rough=materialRoughness
  const band=uniform(0).setGroup(renderGroup)
  const spread=rough.mul(rough).mul(.84).add(.018)
  const amount=smoothstep(edge.sub(spread),edge.add(spread),dot(ray,down))
  const rim=dot(normalWorld,eye).abs().clamp(0,1).oneMinus().pow(5)
  // The packed and separating cover occupies a range of the flight
  // fabric buffer. Use the silver band's finish without sending the
  // inflated envelopes or suspension lines through the metal shader.
  const metal=mix(vec3(.04),vec3(.55,.56,.58),skirt.metalness)
  skirt.emissiveNode=planet.mul(mix(metal,vec3(1),rim)).mul(amount).mul(rough.mul(.71).oneMinus())
  const height=dot(positionWorld.sub(base),axis)
  const heat=smoothstep(.22,1.18,height).oneMinus().pow(2).mul(hot)
  // Mesh-local rivulets remain registered as the pilot rolls the module.
  // The instantaneous sea tangent is expressed relative to the centre
  // of mass, the origin of the flight frame, as in hullContact().
  const runs=texture(grain,positionLocal.xz.mul(vec2(.88,.71)).add(positionLocal.y.mul(.035)))
  // The local CM datum is 0.275 m below the bottom of the conical wall.
  // Wrap integer periods around the shell. Break up the flow along the
  // meridian while keeping its scorched shoulder anchored through rolls.
  const turn=atan(positionLocal.x,positionLocal.z).mul(.5/Math.PI)
  const streak=texture(grain,vec2(turn.mul(8),positionLocal.y.mul(.096)).add(runs.r.mul(.038)))
  const uneven=runs.r.sub(.5).mul(.26).add(streak.r.sub(.5).mul(.46)).add(streak.b.mul(.15))
  const distance=positionLocal.y.sub(.275).sub(uneven.mul(.85))
  const soot=smoothstep(-.22,.69,distance).oneMinus()
  const film=smoothstep(-.61,2.24,distance).oneMinus().mul(.95).add(uneven).clamp(0,1)
  const deposit=mix(vec3(1),vec3(.43,.289,.184),film)
    .mul(mix(vec3(1),vec3(.168,.135,.122),soot))
  const level=dot(positionWorld,gradient).add(clearance)
  const wetLine=level.sub(runs.r.sub(.5).mul(.41)).sub(runs.b.mul(.08))
  const wash=smoothstep(.03,.58,wetLine).oneMinus()
  const drops=smoothstep(.34,.84,runs.r.add(runs.b.mul(.53))).mul(splash)
  const wet=wash.max(drops).mul(soaked)
  const glaze=vec3(.052,.115,.178).mul(rim.mul(.82).add(.18)).mul(wet).mul(daylight)
  const surfaces=new Set(['shell','rim','crown','straps','base','anchors','shield'])
  function finish(part:T.Object3D,returning:boolean){
    const cache=new Map<T.Material,T.MeshStandardNodeMaterial>()
    part.traverse(obj=>{
      if(!(obj instanceof T.Mesh))return
      const coated=obj.material instanceof T.MeshStandardNodeMaterial
      if(!coated&&!(obj.material instanceof T.MeshStandardMaterial))return
      if(returning&&!surfaces.has(obj.userData.surface))return
      const src=obj.material
      if(src.transparent||src.emissive.getHex())return
      let n=cache.get(src)
      if(!n){
        // The hatch spill already lives on a node material. Compose its
        // light rather than losing either the sill or the return finish.
        n=coated?src as T.MeshStandardNodeMaterial:new T.MeshStandardNodeMaterial()
        if(!coated)T.MeshStandardMaterial.prototype.copy.call(n,src)
        n.name=src.name
        const f0=mix(vec3(src.name==='finish.silicon' ? .094 : .04),materialColor.rgb,src.metalness)
        const fresnel=mix(f0,vec3(1),rim)
        // The bright atmospheric arc subtends only a small part of the
        // visible globe. Narrow reflections on metals widen on textured
        // white paint. A broad diffuse return also reaches the night side.
        const angle=dot(ray,down).sub(edge).abs()
        const ridge=smoothstep(0,spread.mul(1.4).add(.036),angle).oneMinus()
        const plane=dot(normalWorld,down).mul(.5).add(.5)
        const edgeLight=vec3(.085,.188,.44).mul(band).mul(
          fresnel.mul(ridge).mul(rough.mul(.7).oneMinus())
            .add(materialColor.rgb.mul(plane).mul(.19)))
        const reflection=planet.mul(fresnel).mul(amount).mul(rough.mul(.71).oneMinus()).add(edgeLight)
        if(returning){
          const paint=['finish.ceramic','finish.seam','finish.chalk'].includes(src.name)
          const dust=paint?char:char.mul(.22)
          const coat=materialColor.rgb.mul(mix(vec3(1),deposit,dust))
          n.colorNode=coat.mul(wet.mul(.38).oneMinus())
          const aged=mix(rough,rough.add(.22).min(.96),film.mul(dust))
          n.roughnessNode=mix(aged,rough.mul(.19).add(.085),wet)
          const sky=reflection.add(materialColor.rgb.mul(vec3(1,.225,.049)).mul(heat)).add(glaze)
          n.emissiveNode=n.emissiveNode?sky.add(n.emissiveNode as T.Node<'vec3'>):sky
        }else n.emissiveNode=reflection
        cache.set(src,n)
      }
      obj.material=n
    })
  }
  finish(m.objects.get('CY')!,false)
  finish(m.objects.get('SM')!,false)
  finish(cm,true)
  function update(frame:Frame,disc:ReturnType<typeof discLight>|null,day:number){
    const s=frame.s
    down.value.copy(frame.up).negate()
    edge.value=Math.sqrt(Math.max(0,1-(s.radius/frame.centre.length())**2))
    const scale=T.MathUtils.smoothstep(s.altitude,14000,95000)/Math.PI
    const elevation=frame.light.dot(frame.up)
    band.value=disc&&s.sunlit&&disc.flux>0?T.MathUtils.smoothstep(s.altitude,40000,165000)*
      T.MathUtils.smoothstep(elevation,-.28,-.035)*(1-T.MathUtils.smoothstep(elevation,.015,.28)):0
    if(disc)planet.value.set(disc.r,disc.g,disc.b).multiplyScalar(scale)
    else planet.value.set(0,0,0)
    base.value.copy(cm.position)
    axis.value.set(0,1,0).applyQuaternion(cm.quaternion)
    const {heatWm2,skinK,maxK,energyJm2}=s.entry
    // Art response, not a thermal protection prediction. Both inputs
    // are cumulative pilot fields, including at a restored water start.
    char.value=T.MathUtils.smoothstep(maxK,800,1500)*
      T.MathUtils.smoothstep(energyJm2,1e7,8e7)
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
