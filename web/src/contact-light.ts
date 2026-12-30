import * as T from 'three/webgpu'
import {dot,mix,smoothstep,texture,uv,vec3,vec4} from 'three/tsl'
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
  // Two camera cuts can be submitted inside the same animation frame.
  ambient.updateBeforeType=T.NodeUpdateType.RENDER
  ambient.resolutionScale=.5
  ambient.radius.value=.145
  ambient.thickness.value=.095
  ambient.samples.value=16
  const material=new T.NodeMaterial()
  material.depthTest=false;material.depthWrite=false
  const colour=texture(target.texture)
  const rgb=colour.rgb
  const response=dot(rgb,vec3(.2126,.7152,.0722))
  // Occlusion attenuates low-frequency fill. Protect backlit instruments,
  // engine cores and the specular image of a window on polished hardware.
  const occlusion=ambient.getTextureNode().r.oneMinus().mul(.72)
    .mul(smoothstep(.34,1.25,response).oneMinus())
  const shaded=rgb.mul(occlusion.oneMinus())
  material.fragmentNode=vec4(shaded,1)
  const quad=new T.QuadMesh(material)
  const films=new Map<boolean,T.QuadMesh>()
  function highlights(contact:boolean){
    const known=films.get(contact)
    if(known)return known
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
    const source=optics.resolve(target.texture)
    const hdr=(contact?source.mul(occlusion.oneMinus()):source).add(glow.rgb)
    const luma=dot(hdr,vec3(.2126,.7152,.0722))
    const shoulder=luma.sub(1.35).max(0)
    const roll=mix(hdr,vec3(luma),shoulder.div(shoulder.add(4)).mul(.205))
    const field=uv().sub(.5)
    finish.fragmentNode=vec4(roll.mul(dot(field,field).mul(.192).oneMinus()),1)
    const film=new T.QuadMesh(finish)
    films.set(contact,film)
    return film
  }
  const render=(draw:()=>void,cinematic=false,scale:'cabin'|'hall'|'hull'|'off'='cabin')=>{
    ambient.radius.value=scale==='hall'?.71:scale==='hull'?.38:.145
    ambient.thickness.value=scale==='hall'?.28:scale==='hull'?.16:.095
    if(renderer.getRenderTarget()){draw();return}
    renderer.getDrawingBufferSize(size)
    // Supersample hull details that flicker along thin panel edges.
    // One linear tap resolves a 2 x 2 colour footprint, and each depth
    // texel represents a single surface. Keep AO at half output size.
    // Above the UHD pixel budget keep the existing four-sample MSAA.
    const factor=scale==='hull'&&size.x*size.y<=1920*1080&&
      Math.max(size.x,size.y)<=4096?2:1
    const samples=factor===2?0:4
    if(target.samples!==samples){
      if(target.width===size.x*factor&&target.height===size.y*factor)target.dispose()
      target.samples=samples
    }
    ambient.resolutionScale=.5/factor
    target.setSize(size.x*factor,size.y*factor)
    renderer.setRenderTarget(target)
    try{renderer.clear();draw()}finally{renderer.setRenderTarget(null)}
    const pass=cinematic?highlights(scale!=='off'):quad
    pass.render(renderer)
  }
  return Object.assign(render,{optics})
}
