import * as T from 'three/webgpu'
import { cameraPosition, dot, exp, float, max, mix, normalize, positionWorld, pow,
  smoothstep, uniform, vec3 } from 'three/tsl'

// Continuous optical-depth approximation for the camera's current local sky.
// Air at the viewer fades with altitude, a tangent ray traverses more of it.
export function createSky() {
  const up=uniform(new T.Vector3(0,1,0))
  const sun=uniform(new T.Vector3(1,0,0))
  const altitude=uniform(0), exposure=uniform(1)
  const view=normalize(positionWorld.sub(cameraPosition))
  const vertical=dot(view,up), cosine=dot(view,sun).clamp(-1,1)
  const elevation=dot(sun,up)
  const day=smoothstep(-.14,.19,elevation)
  const twilight=smoothstep(-.32,-.065,elevation).mul(float(1).sub(smoothstep(.05,.31,elevation)))
  const blueHour=smoothstep(-.36,-.095,elevation)
  const horizon=exp(vertical.abs().mul(-8))
  const air=exp(altitude.mul(-1/8200))
  const aerosol=exp(altitude.mul(-1/1800))
  const forward=max(cosine,0)
  const rd=cosine.mul(cosine).add(1)
  const aureole=pow(forward,85).mul(.25).add(pow(forward,450).mul(.62))
  const ring=pow(forward,3).mul(.94).add(.06).mul(twilight)
  const lowSun=smoothstep(-.045,.14,elevation)
  const solar=mix(vec3(1,.38,.08),vec3(1,.95,.84),lowSun)
  const disc=smoothstep(.999984,.999994,cosine).mul(7)
  const blue=vec3(.045,.248,.62).mul(rd.mul(.69)).mul(day)
  const dusk=vec3(.017,.061,.154).mul(blueHour.mul(float(1).sub(day)))
  const night=vec3(.00055,.0014,.0043)
  const horizonBase=mix(vec3(.12,.22,.39).mul(blueHour),vec3(.47,.66,.79),day)
  const zenith=blue.add(dusk).add(night)
  const colour=mix(zenith,horizonBase,horizon.mul(.91))
    .add(vec3(.8,.21,.036).mul(ring).mul(exp(vertical.abs().mul(-14))))
    .add(solar.mul(aureole).mul(smoothstep(-.12,.12,elevation)).mul(aerosol))
    .add(vec3(.027,.045,.072).mul(horizon).mul(aerosol))
    .mul(air.pow(.5).mul(.97).add(.03))
  const material=new T.MeshBasicNodeMaterial({
    side:T.BackSide,transparent:true,depthWrite:false,depthTest:false
  })
  const optical=float(1).sub(exp(air.mul(float(-1.2).sub(horizon.mul(14)))))
  const rayPastHorizon=vertical.add(altitude.max(0).mul(2/6378136).sqrt())
  const lightVisible=smoothstep(-.003,.003,rayPastHorizon)
  material.colorNode=colour.mul(exposure).add(solar.mul(disc).mul(lightVisible))
  material.opacityNode=optical.max(air.mul(2.5).min(1)).max(disc.mul(lightVisible)).clamp(0,1)
  const dome=new T.Mesh(new T.SphereGeometry(.35,32,16),material)
  dome.frustumCulled=false
  dome.renderOrder=3
  const move=(camera:T.Camera,viewHeight:number,light:T.Vector3,scale:number)=>{
    dome.position.copy(camera.position)
    up.value.copy(camera.position).normalize()
    sun.value.copy(light)
    altitude.value=Math.max(0,viewHeight)
    exposure.value=scale
  }
  return {dome,move}
}
