import * as T from 'three/webgpu'
import {texture,vec4} from 'three/tsl'
import {ao} from 'three/addons/tsl/display/GTAONode.js'

// Only close physical views need the extra pass. Never intercept the tracking
// camera's render target, map, manual inspection labels or the HTML HUD.
export function contactLight(renderer:T.WebGPURenderer,camera:T.PerspectiveCamera,low:boolean){
  if(low||!(renderer.backend instanceof T.WebGPUBackend))return
  const size=new T.Vector2()
  const target=new T.RenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1),
    samples:4,type:T.HalfFloatType})
  const depth=texture(target.depthTexture!)
  // r188 supports normal reconstruction from depth when the optional normal
  // texture is null. The matching DefinitelyTyped signature omits null.
  const ambient=ao(depth,null as unknown as T.Node,camera)
  ambient.resolutionScale=.5
  ambient.radius.value=.145
  ambient.thickness.value=.095
  ambient.samples.value=16
  const material=new T.NodeMaterial()
  material.depthTest=false;material.depthWrite=false
  const colour=texture(target.texture)
  material.fragmentNode=vec4(colour.rgb.mul(ambient.getTextureNode().r.mul(.72).add(.28)),1)
  const quad=new T.QuadMesh(material)
  return (draw:()=>void)=>{
    if(renderer.getRenderTarget()){draw();return}
    renderer.getDrawingBufferSize(size)
    target.setSize(size.x,size.y)
    renderer.setRenderTarget(target)
    try{renderer.clear();draw()}finally{renderer.setRenderTarget(null)}
    quad.render(renderer)
  }
}
