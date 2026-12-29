import * as T from 'three/webgpu'
import {Fn,Loop,abs,cos,float,max,mix,select,sin,smoothstep,sqrt,texture,uniform,uv,vec2,vec3,vec4,renderGroup} from 'three/tsl'
import {ao} from 'three/addons/tsl/display/GTAONode.js'
import {graded,luma,whiteGain} from './grade'
import type {Lens} from './project'

// The disk radius on the sensor for a point at infinity. For axial depth z,
// multiply by abs(1 - focus / z). Focal length and film width are millimetres.
export function infinityRadius(focal:number,stop:number,focus:number,sensor:number,width:number){
  if(stop<=0)return 0
  return focal*focal*width/(2*stop*sensor*Math.max(.01,focus*1000-focal))
}

function defocus(renderer:T.WebGPURenderer,camera:T.PerspectiveCamera,low:boolean){
  const high=!low&&renderer.backend instanceof T.WebGPUBackend
  const target=new T.RenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1),samples:high?4:0,
    type:T.HalfFloatType})
  const tex=texture(target.texture),depth=texture(target.depthTexture!)
  const size=new T.Vector2(),pixel=uniform(new T.Vector2(1,1))
  const near=uniform(1),far=uniform(1),radius=uniform(1)
  const limit=low?16:32,samples=low?18:40
  const passes=new Map<string,T.QuadMesh>()
  function make(contact:boolean|'assembly',blur:boolean){
    const ambient=contact?ao(depth,null as unknown as T.Node,camera):null
    if(ambient){
      ambient.resolutionScale=.5
      ambient.radius.value=contact==='assembly'?.71:.145
      ambient.thickness.value=contact==='assembly'?.28:.095
      ambient.samples.value=16
      ambient.updateBeforeType=T.NodeUpdateType.RENDER
    }
    const aoTexture=ambient?.getTextureNode()
    const material=new T.NodeMaterial()
    material.depthTest=material.depthWrite=false
    material.fragmentNode=Fn(()=>{
      const centre=uv()
      const colour=(st:T.Node<'vec2'>)=>{
        const rgb=tex.sample(st).rgb
        return aoTexture?rgb.mul(aoTexture.sample(st).r.mul(.72).add(.28)):rgb
      }
      if(!blur)return vec4(colour(centre),1)
      // Inverse view-space depth is linear in the hardware depth sample.
      // Positive radii lie in front of the plane, negative behind it.
      const disk=(st:T.Node<'vec2'>)=>mix(near,far,depth.sample(st).r)
        .sub(1).mul(radius).clamp(-limit,limit)
      const here=disk(centre).toVar()
      const support=abs(here).toVar()
      // A defocused foreground edge spreads onto the sharper background.
      // Search the surrounding depth field before choosing the gather disk.
      const corner=pixel.mul(limit*.25)
      for(const [x,y] of [[1,0],[-1,0],[0,1],[0,-1]])
        support.assign(max(support,disk(centre.add(corner.mul(vec2(x,y))))))
      const sum=vec4(colour(centre),1).toVar()
      Loop(samples,({i})=>{
        const index=float(i),angle=index.mul(2.39996323)
        const distance=sqrt(index.add(.5).div(samples)).mul(support)
        const st=centre.add(vec2(cos(angle),sin(angle)).mul(pixel).mul(distance))
        const tap=disk(st)
        // Reject sharp foreground pixels when gathering a blurred background.
        // A close, out-of-focus surface can instead cover a distant detail.
        const coverage=select(tap.greaterThan(here),abs(tap),abs(here))
        const weight=smoothstep(-.75,.75,coverage.sub(distance))
        sum.addAssign(vec4(colour(st),1).mul(weight))
      })
      return vec4(mix(colour(centre),sum.rgb.div(sum.a),smoothstep(.32,1.15,support)),1)
    })()
    return new T.QuadMesh(material)
  }
  return (draw:()=>void,lens:Lens,sensor:number,focus:number,contact:boolean|'assembly')=>{
    renderer.getDrawingBufferSize(size)
    target.setSize(size.x,size.y)
    pixel.value.set(1/size.x,1/size.y)
    near.value=focus/camera.near
    far.value=focus/camera.far
    radius.value=infinityRadius(lens.focal,lens.iris,focus,sensor,size.x)
    const previous=renderer.getRenderTarget()
    renderer.setRenderTarget(target)
    try{renderer.clear();draw()}finally{renderer.setRenderTarget(previous)}
    const blur=lens.iris>0,key=(blur?'soft':'sharp')+contact
    if(!passes.has(key))passes.set(key,make(contact,blur))
    passes.get(key)!.render(renderer)
  }
}

export function opticalPass(renderer:T.WebGPURenderer,camera:T.PerspectiveCamera,low:boolean){
  // Fold the grade into the output transform already used by Three.
  // Keep the same depth, shadow and MSAA targets throughout a keyed grade.
  // This renderer belongs to the film editor. Live flight has its own.
  const neutral=renderer.library.getToneMappingFunction(T.NeutralToneMapping)
  if(!neutral)throw Error('The renderer does not support neutral tone mapping.')
  const gain=uniform(new T.Vector3(1,1,1)).setGroup(renderGroup)
  const tone=uniform(new T.Vector3(1,1,0)).setGroup(renderGroup)
  renderer.library.addToneMapping((input,exposure)=>{
    const rgb=input as T.Node<'vec3'>
    const corrected=Fn(()=>{
      const white=max(rgb.mul(gain),vec3(0)).toVar()
      const y=white.dot(vec3(...luma)).toVar()
      const factor=max(y.div(.18),.0001).pow(tone.x.sub(1))
      const colour=max(mix(vec3(y),white,tone.y).mul(factor),vec3(0))
      return mix(rgb,colour,tone.z)
    })()
    return neutral(corrected,exposure)
  },T.CustomToneMapping)
  renderer.toneMapping=T.CustomToneMapping
  let filter:ReturnType<typeof defocus>|undefined
  function grade(lens:Lens){
    gain.value.set(...whiteGain(lens.warmth))
    tone.value.set((lens.contrast??100)/100,(lens.saturation??100)/100,graded(lens)?(lens.gradeMix??100)/100:0)
  }
  function finish(draw:()=>void,lens:Lens,sensor:number,focus:number,contact:boolean|'assembly'){
    grade(lens)
    // The regular contact pass leaves offscreen targets alone. When
    // exposing into the integrator, resolve the same depth-based AO here.
    if(!lens.iris&&!(contact&&renderer.getRenderTarget()))return false
    filter??=defocus(renderer,camera,low)
    filter(draw,lens,sensor,focus,contact)
    return true
  }
  return Object.assign(finish,{grade})
}
