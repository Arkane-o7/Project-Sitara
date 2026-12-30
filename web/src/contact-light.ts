import * as T from 'three/webgpu'
import {dot,mix,texture,uv,vec3,vec4} from 'three/tsl'
import {jetLens} from './jet-lens'
import {bloom} from 'three/addons/tsl/display/BloomNode.js'
import {ao} from 'three/addons/tsl/display/GTAONode.js'

// The foreground and the room are rendered serially by the same renderer.
// Reuse their largest allocation. AO uniforms belong to each camera.
const targets=new WeakMap<T.WebGPURenderer,T.RenderTarget>()

// Never intercept the tracking camera's target, map, labels or HTML HUD.
export function contactLight(renderer:T.WebGPURenderer,camera:T.PerspectiveCamera,low:boolean){
  if(low||!(renderer.backend instanceof T.WebGPUBackend))return
  const size=new T.Vector2()
  const optics=jetLens()
  // This pass and the renderer's normal HDR buffer both hold linear
  // radiance. Use the same colour space so a change of target alone
  // doesn't generate a second set of material pipelines.
  const target=targets.get(renderer)??new T.RenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1),
    samples:4,type:T.HalfFloatType,colorSpace:T.LinearSRGBColorSpace})
  targets.set(renderer,target)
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
  let film:T.QuadMesh|undefined
  function highlights(){
    if(film)return film
    // Operate on linear radiance above diffuse white. Ordinary instruments
    // and the HTML overlay never feed the glow. Keep half resolution.
    const glow=bloom(colour,.074,.23,1.65)
    // A seek or camera change can submit two different scenes inside
    // one animation frame. Recompute from this draw, never the last cut.
    glow.updateBeforeType=T.NodeUpdateType.RENDER
    glow.setResolutionScale(.5)
    const finish=new T.NodeMaterial()
    finish.depthTest=false;finish.depthWrite=false
    // Preserve neutral midtones. Let only very bright speculars and
    // fire approach white. Falloff at the corner is under 1/6 stop.
    const hdr=optics.resolve(target.texture).add(glow.rgb)
    const luma=dot(hdr,vec3(.2126,.7152,.0722))
    const shoulder=luma.sub(1.35).max(0)
    const roll=mix(hdr,vec3(luma),shoulder.div(shoulder.add(4)).mul(.205))
    const field=uv().sub(.5)
    finish.fragmentNode=vec4(roll.mul(dot(field,field).mul(.192).oneMinus()),1)
    film=new T.QuadMesh(finish)
    return film
  }
  const render=(draw:()=>void,cinematic=false,assembly=false)=>{
    ambient.radius.value=assembly?.71:.145
    ambient.thickness.value=assembly?.28:.095
    if(renderer.getRenderTarget()){draw();return}
    renderer.getDrawingBufferSize(size)
    target.setSize(size.x,size.y)
    renderer.setRenderTarget(target)
    try{renderer.clear();draw()}finally{renderer.setRenderTarget(null)}
    const pass=cinematic?highlights():quad
    pass.render(renderer)
  }
  return Object.assign(render,{optics})
}
