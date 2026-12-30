import * as T from 'three/webgpu'
import {dot,exp,fog,length,positionView,renderGroup,smoothstep,uniform,vec3} from 'three/tsl'

// A single optical column for the relief, vegetation and the underlying
// orbital raster. Distances to the terrain are in metres here. See G34,
// G194. This is a photographic estimate of local humidity, not weather data.
export function coastalAir(){
  const tint=uniform(new T.Color()).setGroup(renderGroup)
  const sunlight=uniform(new T.Vector3()).setGroup(renderGroup)
  const extinction=uniform(new T.Vector3()).setGroup(renderGroup)
  const forward=uniform(0).setGroup(renderGroup)
  const weight=uniform(0).setGroup(renderGroup)
  const day=new T.Color(0x9bc3e2),salt=new T.Color(0xa7b7bf)
  const inverse=new T.Quaternion()
  const skyLight=(mu:T.Node<'float'>)=>{
    const lobe=mu.max(0).pow(6).mul(forward)
    return tint.rgb.add(vec3(1,.79,.56).mul(lobe))
  }
  // A centred and an off-axis sight line of the same length have the same
  // optical depth. Keep the rain column from the simulation independent.
  const range=length(positionView)
  const distance=range.sub(60).max(0)
  const local=distance.mul(extinction.x)
  const tau=local.mul(local).add(distance.mul(extinction.y)).add(range.mul(extinction.z))
  const cosine=dot(positionView,sunlight).div(range.max(.001)).clamp(-1,1)
  const node=fog(skyLight(cosine),tau.negate().exp().oneMinus())

  function terrain(km:T.Node<'float'>,mu:T.Node<'float'>){
    // Planet.ush already supplies the molecular column. Only add the
    // missing low layer, handing it off to the integrated sky in the distance.
    const d=km.mul(1000).sub(60).max(0).min(16000)
    const coverage=exp(d.mul(extinction.y).negate()).oneMinus()
      .mul(smoothstep(9,42,km).oneMinus()).mul(weight)
    return {light:skyLight(mu),coverage}
  }

  function update(camera:T.Camera,sun:T.Vector3,metres:number,rangeToPad:number,
                  daylight:number,cloud:number,rain:number){
    const h=Math.max(0,metres)
    const site=1-T.MathUtils.smoothstep(rangeToPad,6400,19500)
    const shore=site*(1-T.MathUtils.smoothstep(h,2500,8800))
    // Mean density along a slanted path from the pupil to sea level,
    // divided by sea-level density. expm1 remains stable on the apron.
    const z=h/980
    const column=z>0?-Math.expm1(-z)/z:1
    const air=T.MathUtils.lerp(Math.exp(-z),column,shore)
    tint.value.set(0x334767).lerp(day,daylight).lerp(salt,.64*daylight*shore)
      .multiplyScalar(1-.61*cloud)
    sunlight.value.copy(sun).applyQuaternion(inverse.copy(camera.quaternion).invert())
    forward.value=shore*(.024+.29*daylight)*(1-cloud)
    weight.value=shore
    extinction.value.set(.000087*Math.exp(-h/2200),
      (.000060+.000095*daylight+.000118*(1-daylight)*shore)*air,rain)
  }
  return {node,terrain,update,clear:()=>{weight.value=0}}
}
