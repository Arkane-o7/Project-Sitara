import * as T from 'three/webgpu'
import {If,Loop,dot,exp,float,length,max,min,mix,smoothstep,sqrt,texture,uniform,vec2,vec3} from 'three/tsl'
import type {Frame} from './coordinates'

type Scalar=T.Node<'float'>
type Triple=T.Node<'vec3'>

// The training cell lives in the SHAR tangent plane. Distances here are km.
// Reuse only the original (blue) procedural density channel for turbulence.
// The red night lights and green historical coverage have no storm semantics.
export function localStorm(low:boolean,field:T.Texture){
  const centre=uniform(new T.Vector3())
  const strength=uniform(0)
  const steps=low?8:18
  const move=(frame:{s:Pick<Frame['s'],'storm'|'radius'|'world'>})=>{
    const f=frame.s,s=f.storm
    strength.value=0
    if(!s||s.distance>=13000)return
    centre.value.set(s.east*.001,f.radius*.001,-s.north*.001)
    strength.value=T.MathUtils.smoothstep(f.world-Number(s.onset)/20,0,6)*
      (1-T.MathUtils.smoothstep(s.distance,8500,13000))
  }
  const grain=(uv:T.Node<'vec2'>,level:number)=>{
    const q=uv.fract()
    return texture(field,vec2(q.x,q.y.mul(2).sub(1).abs().oneMinus())).level(float(level)).b
  }
  function shade(background:Triple,eye:Triple,ray:Triple,sun:Triple,stop:Scalar){
    const result=background.toVar()
    // Inactive for all ordinary missions and after passage. March inside a
    // finite bound, retaining the nearer ground when looking below the limb.
    If(strength.greaterThan(0).and(eye.y.sub(centre.y).abs().lessThan(24)),()=>{
      const origin=eye.sub(centre).toVar()
      const a=origin.sub(vec3(0,4.6,0))
      const b=dot(a,ray)
      const root=sqrt(max(0,b.mul(b).sub(dot(a,a)).add(9*9)))
      const near=max(0,b.negate().sub(root))
      const far=min(stop,b.negate().add(root))
      const ds=far.sub(near).div(steps).toVar()
      const sunUp=smoothstep(-.19,.22,sun.y)
      const light=mix(vec3(.013,.025,.051),vec3(.43,.49,.61),sunUp)
      const dusk=smoothstep(-.14,-.03,sun.y).mul(smoothstep(-.02,.15,sun.y).oneMinus())
      const rim=dot(sun,ray).max(0).pow(4).mul(dusk).mul(vec3(.49,.14,.04))
      const transmission=float(1).toVar(),scatter=vec3(0).toVar()
      If(ds.greaterThan(0),()=>{
        Loop(steps,({i})=>{
          const u=float(i).add(.5).div(steps)
          // Quadratic spacing concentrates samples at the low base overhead.
          const t=near.add(far.sub(near).mul(u).mul(u)).toVar()
          const width=ds.mul(u).mul(2)
          const p=origin.add(ray.mul(t)).toVar()
          const radiusAt=length(p.xz).toVar()
          // Fold in a vertical section through the gust front to keep
          // hanging cloud shreds distinct from the falling rain below.
          const uv=p.xz.add(p.y.mul(vec2(.94,-1.63)))
          const broad=grain(uv.mul(.024).add(vec2(.207,.318)),1.6).toVar()
          const sheetUv=vec2(p.x.sub(p.z).mul(.67),p.y.mul(1.93).add(radiusAt.mul(.62)))
          const fine=grain(sheetUv.mul(.065).add(vec2(.56,.42)),1.1).toVar()
          const n=broad.mul(.73).add(fine.mul(.27))
          const r=radiusAt.add(p.y.mul(.082)).sub(n.mul(.62)).toVar()
          const shelf=smoothstep(2.35,3.76,r).mul(smoothstep(3.76,4.9,r).oneMinus()).toVar()
          const base=float(1.48).sub(shelf.mul(.57)).sub(n.mul(.64))
          const above=smoothstep(-.38,.4,p.y.sub(base))
          const crown=smoothstep(8.2,11.7,p.y)
          const radius=mix(float(4.85),float(7.9),crown)
          const envelope=smoothstep(radius.sub(1.1),radius,r).oneMinus()
            .mul(smoothstep(10.6,12.85,p.y).oneMinus())
          const density=envelope.mul(above).mul(n.mul(1.7).add(.88)).toVar()
          const shafts=grain(p.xz.mul(.074).add(vec2(.1,.93)),1.7)
          const shaft=smoothstep(1.15,3.28,r).oneMinus().mul(above.oneMinus())
            .mul(smoothstep(-.08,.12,p.y)).mul(.38).mul(shafts.add(.65))
          const extinction=density.add(shaft).mul(width).mul(strength)
          const absorb=exp(extinction.negate()).oneMinus().toVar()
          const edge=envelope.mul(above).oneMinus()
          const skirt=shelf.mul(smoothstep(.78,1.49,p.y).oneMinus()).mul(above)
          const source=light.mul(n.mul(.58).add(.11).add(edge.mul(.34)))
            .add(rim.mul(edge.add(.14))).add(light.mul(crown).mul(.48))
            .add(light.mul(skirt).mul(fine.add(.82)).mul(vec3(1.65,1.37,1.12)))
          const haze=exp(t.mul(-.054))
          scatter.addAssign(mix(light.mul(.67),source,haze).mul(transmission).mul(absorb))
          transmission.mulAssign(absorb.oneMinus())
        })
        result.assign(scatter.add(background.mul(transmission)))
      })
    })
    return result
  }
  return {move,shade}
}
