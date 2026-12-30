import * as T from 'three/webgpu'
import {createRenderer,low} from '../src/platform'
import {lunarSurface} from '../src/workshop/lunar-surface'
import {Simulator,starter} from '../src/workshop/vehicle'

// Aim down the Earth-Moon line. Celestial north stays up in this isolated
// optical comparison. The real pilot supplies position, libration and Sun.
export async function inspect(){
  const sim=new Simulator()
  await sim.build({...starter(),start:40800})
  await sim.request('go')
  await sim.request('step 14000')
  const course=(await sim.request('course 200 0 0')).course
  if(!course)throw Error('No transfer')
  await sim.request(course.command)
  const cut=(await sim.request('burn')).state
  // 31 December 2026 13:00 UT. NASA 2026 phase series, frame 8750.
  const epoch=4*86400+13*3600-25*60
  const flight=(await sim.request('sail '+Math.round((epoch-cut.world)*20))).state
  if(!flight.journey||Math.abs(flight.world-epoch)>.0001)throw Error('Wrong epoch')
  const canvas=document.createElement('canvas')
  document.body.style.margin='0'
  document.body.append(canvas)
  const {renderer,backend,outputSize}=await createRenderer(canvas)
  outputSize(730,730)
  renderer.toneMapping=T.NeutralToneMapping
  const moon=await lunarSurface(low)
  const camera=new T.PerspectiveCamera()
  const to=new T.Vector3(...flight.journey.moon).divideScalar(flight.radius)
  camera.up.set(0,0,1)
  camera.position.copy(to).setLength(1.01)
  const distance=camera.position.distanceTo(to)*flight.radius
  const size=Math.asin(flight.journey.radius/distance)
  // Scale only the image circle to the measured 644 px reference diameter.
  camera.fov=2*Math.atan(Math.tan(size)*730/644)*180/Math.PI
  camera.lookAt(to)
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
  moon.render(renderer,camera,flight,new T.Quaternion(),false)
  return {backend,epoch,distance:to.length()*flight.radius,...moon.stats()}
}
