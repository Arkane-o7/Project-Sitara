// Offline contact sheet for the builder. Runs under the development server.
// Load the public, unmarked GLBs. One tile per entry in the live catalogue.
import * as T from 'three/webgpu'
import {loadAssembly} from '../src/assembly'
import {vehicleModel} from '../src/workshop/vehicle-model'
import {blank} from '../src/workshop/airframe'
import {Simulator,starter} from '../src/workshop/vehicle'
import {bounce} from '../src/bounce'
import {manifest} from '../src/workshop/shelf'

export async function render(){
  const sim=new Simulator()
  const [assets,{catalogue,state}]=await Promise.all([loadAssembly(false),sim.request('parts')])
  const inventory=manifest(catalogue)
  const tile=160,sheet=document.createElement('canvas')
  sheet.width=tile*8
  sheet.height=tile*6
  const pen=sheet.getContext('2d',{willReadFrequently:true})
  const renderer=new T.WebGPURenderer({alpha:true,antialias:true,forceWebGL:true})
  await renderer.init()
  renderer.setSize(tile*2,tile*2)
  renderer.toneMapping=T.NeutralToneMapping
  renderer.setClearColor(0x000000,0)
  const scene=new T.Scene()
  const key=new T.DirectionalLight(0xfff6e5,3.4),rim=new T.DirectionalLight(0xb8dbff,3.8)
  key.position.set(-3,5,4)
  rim.position.set(3,1,-2)
  scene.add(key,rim,new T.HemisphereLight(0xd9edff,0xc9c0af,1.4))
  scene.environment=bounce(true)
  scene.environmentIntensity=.9
  const camera=new T.OrthographicCamera(-1,1,1,-1,.1,300)
  camera.position.z=100
  const tiles=[]
  for(const [index,{type,id,name}] of inventory.entries()){
    const draft=blank('Catalogue')
    const tier=draft.stages[0]
    if(type==='tank')tier.tanks=[{id,fill:100}]
    if(type==='engine')tier.motor=id
    if(type==='joint')tier.joint=id
    if(type==='booster'){draft.strap=id;draft.boosters=2}
    if(type==='fin')tier.fins=id
    if(type==='payload')draft.payload=id
    const model=vehicleModel(assets,starter(),state,false,{catalogue,draft})
    const item=model.collection
    if(type==='booster'){
      for(const [key,u] of model.units)u.visible=key===-1
    }
    item.rotation.set(type==='engine'?-.46:type==='joint'?.55:.24,-.55,-.24,'ZXY')
    const box=new T.Box3()
    item.updateMatrixWorld(true)
    item.traverseVisible(node=>{
      if(!(node instanceof T.Mesh))return
      node.geometry.computeBoundingBox()
      box.union(node.geometry.boundingBox.clone().applyMatrix4(node.matrixWorld))
    })
    if(box.isEmpty())throw Error(name+' is empty')
    const size=box.getSize(new T.Vector3())
    item.position.sub(box.getCenter(new T.Vector3()))
    const zoom=1.84/Math.max(size.x,size.y)
    camera.zoom=zoom
    camera.updateProjectionMatrix()
    scene.add(item)
    renderer.render(scene,camera)
    const x=tile*(index%8),y=tile*Math.floor(index/8)
    pen.drawImage(renderer.domElement,x,y,tile,tile)
    const data=pen.getImageData(x,y,tile,tile).data
    let pixels=0,edge=0
    for(let k=0;k<data.length;k+=4){
      if(data[k+3]>70){
        const u=(k/4)%tile,v=Math.floor(k/4/tile)
        pixels++
        if(!u||!v||u===tile-1||v===tile-1)edge++
      }
    }
    tiles.push({index,type,id,name,pixels,edge})
    item.removeFromParent()
    model.dispose()
  }
  renderer.dispose()
  return {tiles,image:sheet.toDataURL('image/webp',.96)}
}
