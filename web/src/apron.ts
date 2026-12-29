import * as T from 'three/webgpu'
import {abs,cameraPosition,exp,float,fwidth,length,materialColor,materialRoughness,max,min,mix,modelWorldMatrixInverse,normalLocal,normalize,
  positionLocal,reflect,smoothstep,texture,uniform,vec2,vec3,vec4} from 'three/tsl'
import {apronLight,hallLight} from './ground-detail'

type Finish='slab'|'tar'|'lawn'|'wall'|'paint'|'deck'|'rail'|'hall'
type V2=T.Node<'vec2'>

// Only the pad meshes listed below share these local metres. A separate
// material instance protects shared paint, signage, the crew and the rig.
export function weatherPad(pad:T.Group,mount:T.Object3D,grain:T.Texture,hallSun:T.Node<'vec3'>){
  const wetness=uniform(0)
  const west=uniform(new T.Vector4()),east=uniform(new T.Vector4())
  const inverse=uniform(new T.Matrix4())
  let override:number|null=null
  // Project the four feet into the current MOUNT frame after groundMotion.
  // No fixed trail under the mobile structure during step-off or rollout.
  const table=inverse.mul(vec4(positionLocal,1)).xyz
  const corner=abs(abs(table.xz).sub(9))
  const edge=length(max(corner.sub(.748),vec2(0)))
  const seated=smoothstep(.015,.61,abs(table.y.add(7))).oneMinus()
  const feet=exp(edge.mul(-5.6)).mul(.76).add(exp(edge.mul(-1.45)).mul(.18))
  const shade=exp(length(max(abs(table.xz).sub(7),vec2(0))).mul(-.59)).mul(.32)
  const tableLight=feet.mul(seated).add(shade.mul(smoothstep(0,8,abs(table.y.add(7))).oneMinus()))
    .min(.93).oneMinus()
  const eye=modelWorldMatrixInverse.mul(vec4(cameraPosition,1)).xyz
  // Ray against a bounded local reflection proxy, evaluated in pad metres.
  // Keep the real sky in the PBR lobe. Only include the service face,
  // tower and the low opposing banks of fixed luminaires in this term.
  function reflection(grain:T.Node<'vec4'>,water:T.Node<'float'>){
    const pos=positionLocal
    const incident=normalize(pos.sub(eye))
    const ray=reflect(incident,vec3(0,1,0)).add(grain.xyz.sub(.5).mul(vec3(.041,.023,.041)))
    const t=ray.z.negate().max(.02)
    const front=smoothstep(.015,.10,ray.z.negate())
    const face=pos.add(ray.mul(pos.z.sub(16.41).div(t)))
    const sign=smoothstep(5.6,7.2,abs(face.x)).oneMinus().mul(smoothstep(-.8,.17,face.y).oneMinus())
      .mul(smoothstep(16.4,16.7,pos.z)).mul(front)
    const tower=pos.add(ray.mul(pos.z.add(10.43).div(t)))
    const shaft=smoothstep(3.8,5.6,abs(tower.x)).oneMinus().mul(smoothstep(59,63,tower.y).oneMinus())
      .mul(smoothstep(-10.4,-10,pos.z)).mul(front).mul(sign.oneMinus())
    const bank=pos.add(ray.mul(float(6.71).sub(pos.y).div(ray.y.max(.012))))
    const dx=abs(abs(bank.x).sub(42.32))
    const dz=abs(abs(bank.z.add(10)).sub(52.34))
    const lamps=smoothstep(1.14,3.35,dx).oneMinus().mul(smoothstep(.45,3.4,dz).oneMinus())
      .mul(smoothstep(.01,.06,ray.y))
    const fresnel=incident.y.abs().oneMinus().pow(5).mul(.84).add(.027)
    const shapes=vec3(.085,.11,.14).mul(sign.add(shaft.mul(.65)))
      .add(vec3(1.63,1.82,2.10).mul(lamps).mul(sign.oneMinus()))
    // The wet film also sees the hot gases at the two actual outlet
    // lamps. Keep their analytic image separate from the PBR point
    // light. A broad source breaks up with the sampled surface slope.
    function jet(source:T.Node<'vec4'>){
      const delta=source.xyz.sub(pos)
      const t=delta.dot(ray).max(0)
      const miss=length(delta.sub(ray.mul(t)))
      const lobe=miss.div(t.mul(.046).add(1.86))
      return exp(lobe.mul(lobe).mul(-1.3)).mul(source.w).mul(smoothstep(1,6,t))
    }
    const flame=vec3(1,.29,.067).mul(jet(west).add(jet(east)))
    return shapes.add(flame).mul(fresnel).mul(water).mul(tableLight)
  }
  const materials=new Map<string,T.MeshStandardNodeMaterial>()
  function weather(m:T.MeshStandardMaterial,style:Finish){
    const key=m.uuid+style
    const cached=materials.get(key)
    if(cached)return cached
    const surface=new T.MeshStandardNodeMaterial({
      color:m.color,roughness:m.roughness,metalness:m.metalness,side:m.side,
      normalMap:m.normalMap,normalScale:m.normalScale,map:m.map,
      aoMap:m.aoMap,roughnessMap:m.roughnessMap
    })
    surface.name=m.name
    const p=positionLocal.xz
    const sample=(st:V2,period:number)=>texture(grain,st.div(period))
    const flat=abs(normalLocal.y)
    const source=materialColor.rgb
    const wide=sample(p,49),mid=sample(p,13),fine=sample(p,2.47)
    // Filter the expansion joints in metres, including at glancing angles.
    function joints(p:V2,w:number,d:number){
      const scale=vec2(w,d)
      const seam=p.div(scale).add(.5).fract().sub(.5).abs().mul(scale)
      const delta=min(seam.x,seam.y)
      const pixel=length(fwidth(p)).max(.006)
      return smoothstep(0,pixel.mul(.62).add(.026),delta).oneMinus()
        .mul(float(.095).div(pixel).min(1))
    }
    if(style==='lawn'){
      const patches=smoothstep(.21,.82,wide.r.mul(.48).add(mid.r.mul(.34)).add(fine.r.mul(.18)))
      const blade=fine.g.mul(.64).add(mid.g.mul(.38)).add(.44)
      const verge=min(abs(abs(p.x).sub(23)),abs(p.x).sub(1.56).abs())
      const worn=smoothstep(.01,.58,verge).oneMinus().mul(.37)
      const turf=mix(vec3(.54,.74,.53),vec3(1.36,1.15,.88),patches.add(worn).min(1))
      surface.colorNode=source.mul(turf).mul(blade)
      surface.roughnessNode=float(.98)
    }else if(style==='tar'){
      const dust=wide.r.mul(.24).add(mid.r.mul(.31)).add(fine.g.mul(.25)).add(.59)
      // The two straight lanes and the southern turn share a centreline.
      const lateral=abs(p.x).sub(26.1)
      const bend=length(p.sub(vec2(0,84.5)).div(vec2(26.1,21.6))).sub(1).mul(24)
      const lane=mix(lateral,bend,smoothstep(84.4,84.6,p.y)).abs()
      const tyre=smoothstep(.05,.43,abs(lane.sub(.87)).add(mid.r.mul(.15))).oneMinus()
      const gravel=smoothstep(1.85,2.69,lane.add(fine.r.mul(.15)))
      const track=tyre.mul(wide.g.mul(.32).add(.12))
      surface.colorNode=source.mul(dust.sub(track)).add(vec3(.033,.026,.017).mul(gravel))
      surface.roughnessNode=mid.g.mul(.21).add(.8).sub(track.mul(.59))
    }else if(style==='rail'){
      // Keep the authored joints, paired steel rails and painted stripes
      // independent. Stain the paving and surrounding shoulder only.
      const grit=mid.g.mul(.41).add(fine.g.mul(.26)).add(.64)
      const wet=smoothstep(.42,.78,wide.r.mul(.58).add(mid.r.mul(.42)))
      const stone=mix(vec3(1.06,1.04,1.01),vec3(.53,.48,.41),wet)
      surface.colorNode=source.mul(stone).mul(grit).mul(hallLight(p,hallSun))
      surface.roughnessNode=materialRoughness.sub(wet.mul(.21))
    }else if(style==='hall'){
      const h=positionLocal.y
      const field=vec2(mix(positionLocal.z,positionLocal.x,abs(normalLocal.z)),h)
      const stain=sample(field.mul(vec2(1.3,.17)),19).r
      const dust=sample(field,9).g
      const foot=exp(h.add(stain.mul(2)).max(0).mul(-.31))
      const oxide=smoothstep(.46,.75,stain).mul(.18).add(foot.mul(.78))
      surface.colorNode=source.mul(dust.mul(.24).add(.84))
        .mul(mix(vec3(1),vec3(.32,.265,.22),oxide))
      surface.roughnessNode=materialRoughness.add(stain.mul(.13))
    }else if(style==='slab'||style==='deck'){
      const fixed=style==='slab'
      const line=joints(p,3.63,4.82)
      const panel=p.div(vec2(3.63,4.82)).floor()
      const batch=sample(panel.add(.5),81).r
      const stain=wide.r.mul(.40).add(mid.r.mul(.47)).add(fine.g.mul(.13))
      const worn=smoothstep(.46,.81,stain.add(mid.b.mul(.08)))
      const edge=line.mul(mid.g.mul(.38).add(.38))
      const aggregate=fine.g.mul(.37).add(mid.g.mul(.25)).add(batch.mul(.29)).add(.53)
      const soot=exp(length(p.div(vec2(13,17))).mul(-1.42)).mul(.68)
      const tone=mix(vec3(.98,1,1.03),vec3(.73,.60,.46),worn)
      const contact=fixed?apronLight(p).mul(tableLight):float(1)
      const value=aggregate.mul(edge.oneMinus()).mul(soot.oneMinus()).mul(contact)
      const albedo=source.mul(mix(vec3(.78),tone.mul(value),flat))
      const dry=materialRoughness.mul(.93).add(fine.g.sub(.5).mul(.21)).sub(worn.mul(.19))
      if(fixed){
        // Shallow pools along joints and the two edges of the drainage slot.
        const slot=abs(abs(p.y).sub(3.14))
        const drain=exp(slot.mul(-.82)).mul(smoothstep(9,12,abs(p.x)).oneMinus())
        const depression=stain.add(mid.b.mul(.094)).add(line.mul(.14)).add(drain.mul(.16))
        const pool=smoothstep(.48,.606,depression).mul(wetness).mul(smoothstep(.8,.98,normalLocal.y))
        const damp=wetness.mul(.28).add(pool.mul(.72))
        surface.colorNode=albedo.mul(damp.mul(.48).oneMinus())
        surface.roughnessNode=mix(dry.max(.58),fine.g.mul(.089).add(.096),damp)
        surface.emissiveNode=reflection(fine,pool)
      }else{
        surface.colorNode=albedo
        surface.roughnessNode=dry
      }
    }else{
      // Gravity-aligned runoff from the parapet and a splash zone above
      // grade. Use the solid wall only. Letter strokes keep their own ink.
      const h=positionLocal.y.add(7)
      const uv=vec2(mix(positionLocal.z,positionLocal.x,abs(normalLocal.z)),h)
      const rain=sample(uv.mul(vec2(2.8,.16)),9)
      const plaster=sample(uv,5)
      const cap=smoothstep(3.5,7.1,h.add(plaster.r.mul(1.4)))
      const drip=smoothstep(.41,.78,rain.r.add(rain.b.mul(.10))).mul(cap)
      const foot=exp(h.add(plaster.r.mul(.45)).max(0).mul(-1.7))
      const patina=plaster.r.mul(.23).add(plaster.g.mul(.13)).add(.81)
      const dirt=foot.mul(.84).add(drip.mul(style==='paint'?.3:.48)).clamp(0,.85)
      surface.colorNode=source.mul(patina).mul(mix(vec3(1),vec3(.46,.36,.27),dirt))
      surface.roughnessNode=materialRoughness.add(dirt.mul(.14))
    }
    materials.set(key,surface)
    return surface
  }
  pad.traverse(o=>{
    if(!(o instanceof T.Mesh)||!(o.material instanceof T.MeshStandardMaterial))return
    const {part,surface}=o.userData,m=o.material
    const name=m.name.replace(/^finish\./,'')
    let style:Finish|undefined
    if(part==='YARD'){
      if(name==='grass')style='lawn'
      else if(name==='asphalt')style='tar'
      else if(['concrete','sandstone','wall'].includes(name)&&surface!=='plinth')style='slab'
    }else if(part==='RAIL'&&['tarmac','sleeper','kerb','concrete'].includes(name))style='rail'
    else if((part==='VAB'||part==='SVAB')&&['leaf','salmon','dustpink','limewash'].includes(name))style='hall'
    else if(part==='SERVICE'&&surface==='apron'&&(name==='chalk'||name==='wall')){
      style=name==='chalk'?'paint':'wall'
    }else if(part==='MOUNT'&&name==='paving')style='deck'
    else if(part==='LPS'&&surface==='apron'&&name==='concrete')style='slab'
    else if(part==='SLP'&&surface==='shaft'&&name==='wall')style='wall'
    if(style)o.material=weather(m,style)
  })
  return {
    set:(wet:number|null)=>{override=wet},
    illuminate:(ducts:T.PointLight[],ground:T.Vector3,rail:T.Quaternion)=>{
      const local=rail.clone().invert()
      for(const [i,lamp] of ducts.entries()){
        const outlet=i?east:west
        if(!lamp.visible||!lamp.intensity){outlet.value.w=0;continue}
        const pos=lamp.position.clone().sub(ground).applyQuaternion(local)
        outlet.value.set(pos.x,pos.y,pos.z,lamp.intensity/165)
      }
    },
    update:(extinction:number)=>{
      wetness.value=override??T.MathUtils.smoothstep(extinction,0,.00093)
      mount.updateMatrix()
      inverse.value.copy(mount.matrix).invert()
    },
    report:()=>({wet:wetness.value,table:mount.position.toArray()})
  }
}
