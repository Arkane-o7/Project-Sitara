import * as T from 'three/webgpu'
import {createRenderer,low} from '../src/platform'
import {marsSurface} from '../src/workshop/mars-surface'
import {Simulator,designs} from '../src/workshop/vehicle'

// Verify the renderer using the Earth-centre Mars observer check from X30.
// The camera is external. Never edit the simulated spacecraft state.
export async function inspect(){
  const sim=new Simulator()
  await sim.build(designs.find(d=>d.name==='Lohit 01')!)
  await sim.request('go')
  await sim.request('step 16000')
  const path=(await sim.request('red 268 400 0 0')).planetRoute
  if(!path)throw Error('No Mars encounter')
  await sim.request(path.command)
  const release=(await sim.request('burn')).state
  const reception=(Date.UTC(2027,8,21,18,58)-Date.UTC(2026,11,27,0,25))/1000
  const emission=reception-16.95121514*60
  const s=(await sim.request('cruise '+Math.round((emission-release.world)*20))).state
  const now=(await sim.request('cruise '+Math.round((reception-s.world)*20))).state
  if(!s.planet||!now.planet||Math.abs(now.world-reception)>.001)throw Error('Missed the observer time')
  const canvas=document.createElement('canvas')
  document.body.style.margin='0'
  document.body.append(canvas)
  const {renderer,backend,outputSize}=await createRenderer(canvas)
  outputSize(780,780)
  renderer.toneMapping=T.NeutralToneMapping
  const prepare=performance.now()
  const surface=await marsSurface(low)
  const loadMs=performance.now()-prepare
  const camera=new T.PerspectiveCamera()
  const centre=new T.Vector3(...s.planet.mars).divideScalar(s.radius)
  const [w,x,y,z]=s.planet.attitude
  camera.up.set(0,1,0).applyQuaternion(new T.Quaternion(x,y,z,w))
  camera.position.set(...now.planet.earth).sub(new T.Vector3(...s.planet.earth)).divideScalar(s.radius)
  const range=camera.position.distanceTo(centre)*s.radius
  const size=Math.asin(s.planet.radius/range)
  camera.fov=2*Math.atan(Math.tan(size)*780/700)*180/Math.PI
  camera.lookAt(centre)
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
  const frame=new T.Quaternion()
  const submit:number[]=[],interval:number[]=[]
  let previous=0
  for(let i=0;i<52;i++){
    const began=await new Promise<number>(done=>requestAnimationFrame(done))
    const t=performance.now()
    surface.render(renderer,camera,s,frame,false)
    if(i>=12){
      submit.push(performance.now()-t)
      interval.push(began-previous)
    }
    previous=began
  }
  function percentiles(a:number[]){
    a.sort((x,y)=>x-y)
    return {median:a[19],p95:a[37]}
  }
  return {...surface.stats(),backend,emission,range,loadMs,submit:percentiles(submit),interval:percentiles(interval)}
}
