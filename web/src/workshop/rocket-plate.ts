import * as T from 'three/webgpu'
import type {Assembly} from '../assembly'
import {draft,modular,type Catalogue} from './airframe'
import {vehicleModel} from './vehicle-model'
import type {Design,State} from './vehicle'

export type Plate=(ship:Design,state:State,direction:number)=>Promise<ImageData>

// One image, only when the selection changes. Use the current device and
// clone the actual builder meshes, without replacing the hangar's model.
export async function rocketPlate(renderer:T.WebGPURenderer,assets:Pick<Assembly,'objects'>,catalogue:Catalogue,
  low:boolean,ship:Design,state:State,direction:number){
  const width=low?288:512,height=low?352:640
  const hardware=modular(ship)?{catalogue,draft:draft(ship)}:undefined
  const model=vehicleModel(assets,ship,state,low,hardware)
  const world=new T.Scene()
  const key=new T.DirectionalLight(0xfff2dc,2.15)
  key.position.set(-3.8,3.3,5.2)
  const edge=new T.DirectionalLight(0x9fc7ff,2.8)
  edge.position.set(3,1,-2)
  const fill=new T.HemisphereLight(0xe8f4ff,0x8399b8,1.24)
  world.add(model.collection,key,edge,fill)
  const camera=new T.OrthographicCamera(-1,1,1,-1,.1,2000)
  const aim=new T.Vector3(0,model.top*.5,0)
  const theta=.35+direction*Math.PI/2
  camera.position.set(Math.sin(theta),direction===3?-.49:.10,Math.cos(theta)).multiplyScalar(600).add(aim)
  camera.lookAt(aim)
  camera.rotateZ(.26)
  camera.updateMatrixWorld()
  // Fit the complete silhouette in camera coordinates, including tanks
  // protruding below another stage and booster noses above the payload.
  const bounds=new T.Box3()
  const matrix=new T.Matrix4(),instance=new T.Matrix4()
  model.collection.updateMatrixWorld(true)
  model.collection.traverseVisible(object=>{
    if(!(object instanceof T.Mesh))return
    if(!object.geometry.boundingBox)object.geometry.computeBoundingBox()
    const box=object.geometry.boundingBox!
    matrix.multiplyMatrices(camera.matrixWorldInverse,object.matrixWorld)
    if(object instanceof T.InstancedMesh){
      for(let i=0;i<object.count;i++){
        object.getMatrixAt(i,instance)
        bounds.union(box.clone().applyMatrix4(instance.premultiply(matrix)))
      }
    }else bounds.union(box.clone().applyMatrix4(matrix))
  })
  const half=.54*Math.max(bounds.max.y-bounds.min.y,(bounds.max.x-bounds.min.x)*height/width)
  const centre=bounds.getCenter(new T.Vector3())
  camera.left=centre.x-half*width/height
  camera.right=centre.x+half*width/height
  camera.bottom=centre.y-half
  camera.top=centre.y+half
  camera.updateProjectionMatrix()
  const target=new T.RenderTarget(width,height,{samples:low?0:4})
  const previous=renderer.getRenderTarget()
  const oldColour=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha()
  try{
    try{
      renderer.setRenderTarget(target)
      renderer.setClearColor(0,0)
      renderer.clear()
      renderer.render(world,camera)
    }finally{
      renderer.setRenderTarget(previous)
      renderer.setClearColor(oldColour,alpha)
    }
    const source=await renderer.readRenderTargetPixelsAsync(target,0,0,width,height)
    const image=new ImageData(width,height)
    const data=image.data
    const gl=!(renderer.backend instanceof T.WebGPUBackend)
    const encoded=Uint8ClampedArray.from({length:256},(_,i)=>255*(i<=.8?12.92*i/255:1.055*(i/255)**(1/2.4)-.055))
    for(let y=0;y<height;y++){
      let from=(gl?height-1-y:y)*width*4
      let to=y*width*4
      for(let x=0;x<width;x++,from+=4,to+=4){
        if(!source[from+3])continue
        data[to]=encoded[source[from]]
        data[to+1]=encoded[source[from+1]]
        data[to+2]=encoded[source[from+2]]
        data[to+3]=source[from+3]
      }
    }
    return image
  }finally{
    model.dispose()
    target.dispose()
  }
}
