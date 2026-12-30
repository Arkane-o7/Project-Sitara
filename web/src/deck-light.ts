import * as T from 'three/webgpu'
import {abs,cameraPosition,dot,exp,float,materialColor,materialRoughness,mix,normalLocal,
  normalWorld,normalize,positionLocal,positionWorld,reflect,renderGroup,smoothstep,texture,uniform,vec2,vec3,vec4} from 'three/tsl'
import type {Snapshot} from './pilot'

// Well and handover lighting in the installed frames from well_deck.py
// and recovery_platform.py. Apply after the independent transfer and arm
// clones have been made. The visor has its own reflection model.
export function deckLight(parts:Map<string,T.Object3D>,grain:T.Texture){
  const depth=uniform(1.65).setGroup(renderGroup)
  const inverse=uniform(new T.Matrix4()).setGroup(renderGroup)
  const arrived=uniform(0).setGroup(renderGroup)
  const bounced=uniform(0).setGroup(renderGroup)
  const landing=parts.get('REC.Landing')!
  const chairs=[1,2,3].map(id=>({
    part:parts.get('REC.Chair'+id)!,socket:uniform(new T.Vector3()).setGroup(renderGroup)
  }))
  const view=normalize(cameraPosition.sub(positionWorld))
  const face=normalWorld
  const p=positionLocal
  const station=inverse.mul(vec4(positionWorld,1)).xyz
  const normal=inverse.mul(vec4(face,0)).xyz
  const above=station.y.sub(1.596)
  const rail=abs(abs(station.x).sub(1.83))
  const bay=smoothstep(1.7,2.38,abs(station.x)).oneMinus()
    .mul(smoothstep(.94,1.83,abs(station.z.add(3.99))).oneMinus()).mul(arrived)
  const amber=vec3(.14,.071,.018).mul(exp(rail.mul(-1.42))).mul(smoothstep(-.6,.9,normal.x.mul(station.x)))
  const floor=vec3(.065,.081,.094).mul(smoothstep(-.32,.93,normal.y.negate()))
    .mul(exp(above.max(0).mul(-.82)))
  const side=smoothstep(.22,1,normal.x.abs())
  const grazing=dot(face,view).abs().clamp(0,1).oneMinus().pow(4)
  const key=normalize(vec3(-1.24,4.04,-2.86).sub(station))
  const reflected=inverse.mul(vec4(reflect(view.negate(),face),0)).xyz
  const highlight=dot(reflected,key).clamp(0,1).pow(19)
  // The caster locations are measured in the chair frame in
  // recovery_platform.py. The three origins move independently along
  // and across the rails. Keep the occlusion on the upper tread only.
  const openFloor=chairs.map(({socket})=>{
    const delta=station.xz.sub(socket.xz)
    const wheel=vec2(abs(delta.x).sub(.179),abs(delta.y.sub(.032)).sub(.135))
    const contact=exp(dot(wheel,wheel).mul(-338)).mul(.81)
    const under=delta.mul(vec2(3.56,3.18))
    const frame=exp(dot(under,under).negate()).mul(.56)
    const lift=smoothstep(.005,.14,abs(above).add(abs(socket.y.sub(2.027)))).oneMinus()
    return frame.oneMinus().mul(contact.oneMinus()).oneMinus().mul(lift).oneMinus()
  }).reduce((a,b)=>a.mul(b))
  const cache=new Map<string,T.MeshStandardNodeMaterial>()
  function decorate(o:T.Object3D,kind:string){
    if(!(o instanceof T.Mesh)||!(o.material instanceof T.MeshStandardMaterial))return
    const src=o.material
    if(src.transparent||src.emissive.getHex())return
    const key=kind+'/'+src.uuid
    let n=cache.get(key)
    if(n){o.material=n;return}
    n=new T.MeshStandardNodeMaterial()
    T.MeshStandardMaterial.prototype.copy.call(n,src)
    n.name=src.name
    if(kind==='suit'){
      // Cloth sheen is strongest across folds seen edge on. The moving
      // camera and deck light both matter. No glow inside the capsule.
      n.lightMapNode=amber.add(floor).mul(bay).mul(bounced)
      const sheen=vec3(.16,.22,.29).mul(grazing).mul(side.mul(.66).add(.34))
        .add(vec3(.165,.124,.075).mul(highlight))
      n.emissiveNode=materialColor.rgb.mul(sheen).mul(bay)
    }else if(kind==='track'){
      n.aoNode=openFloor
    }else if(kind==='wall'){
      const y=p.z.negate()
      const st=vec2(y.add(p.x),p.y)
      const runs=texture(grain,st.mul(vec2(.21,.041)))
      const grit=texture(grain,st.mul(.57))
      const dark=smoothstep(-.07,.42,p.y.add(runs.r.sub(.5).mul(.61))).oneMinus()
      const damp=smoothstep(-.05,.16,p.y.sub(depth).add(1.65).sub(runs.b.mul(.12))).oneMinus()
      const shadow=smoothstep(0,.68,abs(p.y.add(1.65))).mul(.49).add(.51)
      const stain=dark.mul(.34).add(damp.mul(.31)).add(runs.b.mul(.09))
      const tone=mix(vec3(1),vec3(.24,.325,.29),stain)
      n.colorNode=materialColor.rgb.mul(tone).mul(grit.g.mul(.22).add(.89)).mul(shadow)
      n.roughnessNode=mix(materialRoughness,grit.r.mul(.11).add(.16),damp)
      // Twelve ceiling rows, spaced in the same bay as the fittings.
      const row=abs(y.div(51.2064/12).fract().sub(.5))
      const beam=exp(row.mul(row).mul(-16)).mul(smoothstep(-1.33,3.62,p.y))
      n.lightMapNode=vec3(.19,.17,.138).mul(beam).mul(bounced)
    }else{
      const panel=texture(grain,p.xz.mul(.51)),chip=texture(grain,p.xz.mul(2.78))
      const grit=chip.g.mul(.33).add(panel.r.mul(.29)).add(.69)
      const rough=materialRoughness.add(chip.g.sub(.5).mul(.21))
      // The receiving platform stays above the water. Only the hull
      // basin retains water after the sea mesh drains out.
      if(kind==='basin'){
        const up=smoothstep(.84,.98,normalLocal.y)
        const wet=smoothstep(.29,.67,panel.r.add(panel.b.mul(.15))).mul(up)
        n.colorNode=materialColor.rgb.mul(grit).mul(wet.mul(.46).oneMinus())
        n.roughnessNode=mix(rough,chip.g.mul(.06).add(.135),wet)
        const ray=reflect(view.negate(),face)
        const q=inverseShip.mul(vec4(ray,0)).xyz
        const hit=p.add(q.mul(float(4.49).sub(p.y).div(q.y.max(.02))))
        const width=smoothstep(.12,.74,abs(abs(hit.x).sub(6.192))).oneMinus()
        const row=smoothstep(.16,.33,abs(hit.z.negate().div(51.2064/12).fract().sub(.5))).oneMinus()
        const stops=smoothstep(-.18,.15,hit.z.negate()).mul(smoothstep(51,51.3,hit.z.negate()).oneMinus())
        n.emissiveNode=vec3(.84,.86,.93).mul(width).mul(row).mul(stops).mul(wet)
          .mul(grazing.mul(.8).add(.068)).mul(smoothstep(.05,.18,q.y))
      }else{
        const lip=exp(abs(abs(p.x).sub(1.65)).mul(-5)).mul(.28)
        n.colorNode=materialColor.rgb.mul(grit).mul(lip.oneMinus())
        n.roughnessNode=rough
        n.aoNode=openFloor
        n.lightMapNode=amber.add(floor).mul(bay).mul(bounced)
      }
    }
    cache.set(key,n)
    o.material=n
  }
  const ship=parts.get('REC.Ship')!
  const inverseShip=uniform(new T.Matrix4()).setGroup(renderGroup)
  ship.traverse(o=>{
    const surface=o.userData.surface
    if(surface==='basin')decorate(o,'basin')
    if(['walls','fenders','bulkhead'].includes(surface))decorate(o,'wall')
  })
  landing.traverse(o=>{
    if(!(o instanceof T.Mesh))return
    if(['finish.tread','finish.antiskid','finish.coaming'].includes(o.material.name))decorate(o,'platform')
    if(o.userData.surface==='platform'&&['finish.steel','finish.rib'].includes(o.material.name))decorate(o,'track')
  })
  for(const [name,obj] of parts)if(/^REC\.(Suit|Upper|Fore|Thigh|Boot)/.test(name)){
    obj.traverse(o=>{
      if(o instanceof T.Mesh&&['finish.pressure','finish.welting','finish.gusset','finish.tape'].includes(o.material.name))
        decorate(o,'suit')
    })
  }
  return (s:Snapshot,indirect:boolean)=>{
    arrived.value=+landing.visible
    bounced.value=+indirect
    if(landing.visible){
      landing.updateMatrix()
      inverse.value.copy(landing.matrix).invert()
      for(const {part,socket} of chairs){
        if(part.visible)socket.value.copy(part.position).applyMatrix4(inverse.value)
        else socket.value.set(0,0,0)
      }
    }
    if(ship.visible){
      ship.updateMatrix()
      inverseShip.value.copy(ship.matrix).invert()
      depth.value=s.recovery?.well.depth??1.65
    }
  }
}
