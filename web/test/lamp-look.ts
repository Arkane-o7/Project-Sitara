// Neutral-light orthographic survey of the original mesh. There is no
// simulation state or mission UI in this geometry-only comparison.
import * as T from 'three/webgpu'
import {createRenderer,low} from '../src/platform'
import {recoveryAssets} from '../src/recovery'

export async function inspect(canvas:HTMLCanvasElement,diver=false){
  const {renderer,backend}=await createRenderer(canvas)
  const {parts}=await recoveryAssets(low)
  const scene=new T.Scene()
  for(const [id,mesh] of parts){
    if(diver?!id.startsWith('REC.Swim'):id!=='REC.Boat')continue
    mesh.visible=true
    scene.add(mesh)
  }
  scene.background=new T.Color(0x293742)
  renderer.toneMapping=T.NeutralToneMapping
  const main=new T.DirectionalLight(0xfff3ee,2.35)
  const fill=new T.DirectionalLight(0xcadcf5,1.8)
  main.position.set(-.4,1,-.5)
  fill.position.set(1,.35,.65)
  scene.add(main,fill,new T.HemisphereLight(0xf6fcff,0xc6daf0,2))
  const anchor=new T.Vector3(.32,1.885,2.13)
  const c=new T.OrthographicCamera(-.12,.12,.075,-.075,.001,8)
  function view(dx:number,dy:number,dz:number,span:number,y=.202,z=-.182){
    if(diver)anchor.set(0,y,z)
    c.zoom=.24/span
    c.updateProjectionMatrix()
    c.position.set(dx,dy,dz).normalize().multiplyScalar(diver?3:.55).add(anchor)
    c.lookAt(anchor)
    renderer.render(scene,c)
  }
  return {backend,view}
}
