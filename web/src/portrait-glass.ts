import * as T from 'three/webgpu'
import {abs,atan,asin,cameraPosition,dot,float,max,min,mix,normalWorld,normalize,
  positionWorld,pow,reflect,smoothstep,texture,uniform,vec2,vec3,vec4} from 'three/tsl'
import type {OpeningEarth} from './opening-earth'

// A curved, gold-coated sunshade for the menu suits. No environment camera.
// Follow a reflected ray through the animated spacecraft's local coordinate
// system, then to the planet. The tiny optical image uses the box envelope
// and two array spans from Saathi, not its individual hinges and fasteners.
export function portraitGlass(planet:OpeningEarth){
  const sun=uniform(new T.Vector3())
  const inverse=uniform(new T.Matrix4())
  const centre=uniform(new T.Vector3())
  const eye=normalize(cameraPosition.sub(positionWorld))
  const normal=normalize(normalWorld)
  const ray=reflect(eye.negate(),normal)
  const facing=dot(eye,normal).clamp(0,1)
  const fresnel=pow(facing.oneMinus(),3)
  const angle=dot(centre,ray)
  const impact=angle.mul(angle).sub(.246)
  const distance=angle.sub(max(0,impact).sqrt())
  const ground=normalize(ray.mul(distance).sub(centre))
  const geo=vec2(atan(ground.z.negate(),ground.x).mul(.5/Math.PI).add(.5),
    asin(ground.y.clamp(-1,1)).div(Math.PI).add(.5))
  const clouds=texture(planet.weather,geo).level(float(1.85)).r
  const soil=texture(planet.map,geo).level(float(2.15)).rgb
  const gleam=pow(max(0,dot(ray,sun)),22)
  const horizon=pow(float(1).sub(abs(angle.sub(.496)).mul(23)).max(0),3)
  const sunward=dot(ground,sun).mul(.48).add(.27).clamp(.13,.78)
  const blue=mix(vec3(.085,.17,.48).add(soil.mul(.95)),vec3(1.22,1.53,1.9),clouds.pow(1.45))
    .mul(sunward.mul(.94).add(.21))
  const backdrop=mix(vec3(.016,.019,.043),blue,smoothstep(.482,.514,angle))
    .add(horizon.mul(vec3(.82,1.2,1.82)))
  // Analytic slab intersections avoid a second full scene render per face.
  const start=inverse.mul(vec4(positionWorld,1)).xyz
  const step=inverse.mul(vec4(ray,0)).xyz
  const inv=step.div(step.mul(step).max(.0000001))
  const edge0=vec3(-.2715,-.389,-.331).sub(start).mul(inv)
  const edge1=vec3(.2715,.512,.331).sub(start).mul(inv)
  const begin=min(edge0,edge1),end=max(edge0,edge1)
  const reach=max(begin.x,max(begin.y,begin.z))
  const extra=min(end.x,min(end.y,end.z)).sub(reach)
  const hull=smoothstep(-.045,.045,extra).mul(smoothstep(.001,.05,reach))
  const span=float(-.454).sub(start.y).mul(inv.y)
  const across=start.add(step.mul(span)).abs()
  const panel=smoothstep(.34,.39,across.x).mul(smoothstep(1.76,1.835,across.x).oneMinus())
    .mul(smoothstep(.335,.39,across.z).oneMinus()).mul(smoothstep(.02,.09,span))
  const cell=smoothstep(.025,.095,across.x.sub(.357).div(.726).fract())
  const wing=mix(vec3(1.22,1.25,1.45),vec3(.055,.079,.15),cell)
  const target=mix(backdrop,wing,panel)
  const mirror=mix(target,vec3(1.8,1.45,1.03).mul(step.z.abs().mul(.8).add(.22)),hull)
  const gold=mix(vec3(1.05,.54,.19),vec3(.8,.71,.62),fresnel)
  const sunDot=dot(ray,sun).clamp(0,1)
  const disc=sunDot.pow(610).mul(15).add(sunDot.pow(89).mul(1.2))
  const mat=new T.MeshBasicNodeMaterial()
  mat.colorNode=mirror.mul(gold).mul(.76).add(vec3(.012,.005,.003))
    .add(vec3(.69,.32,.094).mul(gleam)).add(vec3(1,.83,.63).mul(disc))
  function fit(group:T.Group,original:T.Material){
    group.traverse(node=>{if(node instanceof T.Mesh&&node.material===original)node.material=mat})
  }
  function update(sat:T.Group,light:T.DirectionalLight){
    sat.updateWorldMatrix(true,false)
    inverse.value.copy(sat.matrixWorld).invert()
    sun.value.subVectors(light.position,light.target.position).normalize()
    centre.value.set(-.31,-.829,-.065).normalize()
  }
  return {fit,update}
}
