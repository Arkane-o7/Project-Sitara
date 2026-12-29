// Reflected work light on the moving short waves. The ocean has its own
// unlit shader, so it cannot pick up the mesh spotlight automatically.
import * as T from 'three/webgpu'
import {If,dot,exp,max,min,normalize,pow,smoothstep,uniform,vec3} from 'three/tsl'
import type {WorkBeam} from './boat-light'
import {spreadX,spreadY,aperture,rim} from './boat-beam'

type V=T.Node<'vec3'>
type S=T.Node<'float'>

export function waterLight(){
  const position=uniform(new T.Vector3()),direction=uniform(new T.Vector3())
  const right=uniform(new T.Vector3()),top=uniform(new T.Vector3())
  const strength=uniform(0),tint=uniform(new T.Color())
  function update(light:WorkBeam|undefined,east:T.Vector3,south:T.Vector3,up:T.Vector3){
    strength.value=light?.intensity??0
    if(!(light&&light.intensity>0))return
    // The sampled surface is expressed in metres east, north and up
    // from the camera-dependent grid. cm in shade() removes that shift.
    const enu=(out:T.Vector3,v:T.Vector3)=>out.set(v.dot(east),-v.dot(south),v.dot(up))
    enu(position.value,light.source)
    enu(direction.value,light.forward)
    enu(top.value,light.up)
    right.value.crossVectors(direction.value,top.value).normalize()
    tint.value.copy(light.colour)
  }
  function shade(surface:V,cm:V,normal:V,v:V,facing:S,foam:S,boatShade:S,shelter:S){
    If(strength.greaterThan(0),()=>{
      const offset=position.sub(cm).toVar()
      const d2=max(.04,dot(offset,offset)).toVar()
      const toward=normalize(offset).toVar()
      const axis=dot(toward,direction).negate().toVar()
      If(axis.greaterThan(Math.cos(aperture)).and(d2.lessThan(4900)),()=>{
        const x=dot(toward,right).div(axis.mul(spreadX))
        const y=dot(toward,top).div(axis.mul(spreadY))
        const profile=exp(x.mul(x).add(y.mul(y)).mul(-Math.LN2))
          .mul(smoothstep(Math.cos(aperture),Math.cos(rim),axis))
        // Closest point on the incident segment to the capsule centre.
        // Mask the lee side and soften the contact band around the shield.
        const t=dot(cm,offset).negate().div(d2).clamp(0,1)
        const closest=cm.add(offset.mul(t))
        const open=smoothstep(1.53,1.94,dot(closest,closest).sqrt())
          .mul(boatShade.mul(.82).oneMinus()).mul(shelter.oneMinus())
        const intensity=profile.mul(strength).mul(open).div(d2).toVar()
        const cosine=dot(normal,toward).clamp(0,1)
        const scatter=vec3(.009,.037,.048).add(foam.mul(.42)).mul(cosine)
        // A rough dielectric lobe breaks up the specular return by ripple
        // slope. Clamp the grazing term so a low camera stays legible.
        const h=normalize(toward.add(v).add(vec3(0,0,.00001)))
        const c=dot(normal,h).clamp(0,1)
        const spec=pow(dot(h,v).clamp(0,1).oneMinus(),5).mul(.9791).add(.0209)
        const a2=.009
        const base=c.mul(c).mul(a2-1).add(1)
        const lobe=spec.mul(a2/Math.PI).div(base.mul(base).mul(max(.28,facing.mul(4))))
        const glint=min(9,lobe).mul(smoothstep(0,.085,cosine)).mul(foam.mul(.87).oneMinus())
        surface.addAssign(scatter.add(glint).mul(intensity).mul(tint))
      })
    })
  }
  return {shade,update}
}
