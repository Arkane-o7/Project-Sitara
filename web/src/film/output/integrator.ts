import * as T from 'three/webgpu'
import {texture,vec4} from 'three/tsl'

// Offline box shutter. Subframes have their own depth and occlusion. The
// second target holds only the weighted linear RGB of the current picture.
// Render the first sample opaque so there is no dependence on the last cut.
export function integrator(renderer:T.WebGPURenderer,width:number,height:number,count:number){
  const input=new T.RenderTarget(width,height,{type:T.HalfFloatType,
    samples:renderer.samples,depthBuffer:true})
  const sum=new T.RenderTarget(width,height,{type:T.HalfFloatType,depthBuffer:false})
  const materials:T.NodeMaterial[]=[]
  function pass(image:T.Texture,weight:number,add=false){
    const material=new T.NodeMaterial()
    materials.push(material)
    material.depthTest=material.depthWrite=false
    material.fragmentNode=vec4(texture(image).rgb.mul(weight),1)
    if(add){
      material.transparent=true
      material.blending=T.CustomBlending
      material.blendSrc=material.blendDst=T.OneFactor
      material.blendEquation=T.AddEquation
    }else material.blending=T.NoBlending
    return new T.QuadMesh(material)
  }
  const begin=pass(input.texture,1/count)
  const add=pass(input.texture,1/count,true)
  const resolve=pass(sum.texture,1)
  function accumulate(i:number,paint:()=>void){
    const previous=renderer.getRenderTarget()
    try{
      renderer.setRenderTarget(input)
      paint()
      renderer.setRenderTarget(sum)
      const quad=i?add:begin
      quad.render(renderer)
    }finally{renderer.setRenderTarget(previous)}
  }
  return {accumulate,resolve:()=>resolve.render(renderer),dispose:()=>{
    for(const material of materials)material.dispose()
    input.dispose()
    sum.dispose()
  }}
}
