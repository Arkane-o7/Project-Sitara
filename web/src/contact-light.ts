import * as T from 'three/webgpu'
import {dot,mix,smoothstep,texture,uv,vec3,vec4} from 'three/tsl'
import {jetLens} from './jet-lens'
import {bloom} from 'three/addons/tsl/display/BloomNode.js'
import {ao} from 'three/addons/tsl/display/GTAONode.js'

// The foreground and the room are rendered serially by the same renderer.
// Reuse their largest allocation. AO uniforms belong to each camera.
const targets=new WeakMap<T.WebGPURenderer,T.RenderTarget>()
type Scale='cabin'|'hall'|'hull'|'off'

// Never intercept the tracking camera's target, map, labels or HTML HUD.
export function contactLight(renderer:T.WebGPURenderer,camera:T.PerspectiveCamera,low:boolean){
  if(low||!(renderer.backend instanceof T.WebGPUBackend))return
  const size=new T.Vector2()
  const optics=jetLens()
  const standard=contactPass(renderer,camera,optics,1)
  let detail:ReturnType<typeof contactPass>|undefined
  const render=(draw:()=>void,cinematic=false,scale:Scale='cabin')=>{
    if(renderer.getRenderTarget()){draw();return}
    renderer.getDrawingBufferSize(size)
    // WebGPU depth bindings have a fixed sample count. Keep the
    // supersampled hull on a separate target and material pipeline.
    // Allocate lazily so cabin and room cameras pay no extra cost.
    const close=scale==='hull'&&size.x*size.y<=1920*1080&&Math.max(size.x,size.y)<=4096
    const pass=close?(detail??=contactPass(renderer,camera,optics,2)):standard
    pass(draw,cinematic,scale,size)
  }
  return Object.assign(render,{optics})
}

function contactPass(renderer:T.WebGPURenderer,camera:T.PerspectiveCamera,optics:ReturnType<typeof jetLens>,factor:1|2){
  const target=(factor===1?targets.get(renderer):undefined)??new T.RenderTarget(1,1,{
    depthTexture:new T.DepthTexture(1,1),samples:factor===1?4:0,
    type:T.HalfFloatType,colorSpace:T.LinearSRGBColorSpace})
  if(factor===1)targets.set(renderer,target)
  const depth=texture(target.depthTexture!)
  // r188 supports normal reconstruction from depth when the optional normal
  // texture is null. The matching DefinitelyTyped signature omits null.
  const ambient=ao(depth,null as unknown as T.Node,camera)
  // Two camera cuts can be submitted inside the same animation frame.
  ambient.updateBeforeType=T.NodeUpdateType.RENDER
  ambient.resolutionScale=.5/factor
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
    glow.setResolutionScale(.5/factor)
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
  return (draw:()=>void,cinematic:boolean,scale:Scale,size:T.Vector2)=>{
    ambient.radius.value=scale==='hall'?.71:scale==='hull'?.38:.145
    ambient.thickness.value=scale==='hall'?.28:scale==='hull'?.16:.095
    // Resolve a 2 x 2 colour footprint with one linear tap. Each
    // high-resolution depth texel belongs to just one surface.
    target.setSize(size.x*factor,size.y*factor)
    renderer.setRenderTarget(target)
    try{renderer.clear();draw()}finally{renderer.setRenderTarget(null)}
    const pass=cinematic?highlights(scale!=='off'):quad
    pass.render(renderer)
  }
}
