import * as T from 'three/webgpu'
import {Fn,If,dot,float,length,max,mix,renderGroup,sin,smoothstep,texture,uniform,uv,vec2} from 'three/tsl'
import type {Assembly} from './assembly'
import type {Frame} from './coordinates'

// Two trails in drawing-buffer pixels. UV on the render-target quad
// starts at top left. A lens cut can happen without advancing a tick.
export function jetLens(){
  const tracks=[0,1].map(()=>({
    line:uniform(new T.Vector4()).setGroup(renderGroup),
    width:uniform(new T.Vector2()).setGroup(renderGroup)
  }))
  const size=uniform(new T.Vector2(1,1)).setGroup(renderGroup)
  const clock=uniform(0).setGroup(renderGroup)
  const strength=uniform(0).setGroup(renderGroup)
  const a=new T.Vector3(),b=new T.Vector3()
  function place(f:Frame,m:Assembly,c:T.PerspectiveCamera,enabled:boolean){
    strength.value=0
    const s=f.s
    if(!enabled||!(s.firing&3)||s.pressure<5000)return
    const density=T.MathUtils.smoothstep(s.pressure,5000,77000)
    c.updateMatrixWorld()
    for(const [i,{line,width}] of tracks.entries()){
      width.value.set(0,0)
      const p=s.parts[i]
      if(!p.attached||!(s.firing&(1<<i))||!p.flow)continue
      const nozzle=m.parts.get(p.id)!.sockets.nozzle
      a.copy(f.shipPoint(nozzle))
      const extent=Math.min(56,Math.max(0,a.y-f.ground.y)+5.8)
      b.set(0,-extent,0).applyQuaternion(f.ship).add(a)
      a.applyMatrix4(c.matrixWorldInverse)
      b.applyMatrix4(c.matrixWorldInverse)
      if(Math.max(a.z,b.z)>-c.near)continue
      const focal=.5*size.value.y*c.projectionMatrix.elements[5]
      const radius=-focal/a.z,end=-focal/b.z
      a.applyMatrix4(c.projectionMatrix)
      b.applyMatrix4(c.projectionMatrix)
      line.value.set((a.x+1)*.5*size.value.x,(1-a.y)*.5*size.value.y,
        (b.x-a.x)*.5*size.value.x,(a.y-b.y)*.5*size.value.y)
      width.value.set(2.65*radius,(3.45+.14*extent)*end)
      strength.value=Math.max(strength.value,density*Math.min(1,Math.sqrt(p.flow/1850)))
    }
    clock.value=s.world%1024
  }
  function resolve(buffer:T.Texture){
    const image=texture(buffer)
    return Fn(()=>{
      const at=uv(),pixel=at.mul(size)
      const result=image.sample(at).rgb.toVar()
      If(strength.greaterThan(.001),()=>{
        const weight=float(0).toVar(),axis=vec2(0).toVar()
        for(const {line,width} of tracks){
          const from=pixel.sub(line.xy),v=line.zw
          const t=dot(from,v).div(max(1,dot(v,v))).clamp(0,1)
          const r=mix(width.x,width.y,t)
          const perpendicular=length(from.sub(v.mul(t)))
          const cover=smoothstep(.18,1,perpendicular.div(max(r,.1))).oneMinus()
            .mul(smoothstep(0,.055,t)).mul(smoothstep(.64,1,t).oneMinus()).mul(smoothstep(.1,2,r))
          axis.addAssign(v.div(max(1,length(v))).mul(cover))
          weight.assign(max(weight,cover))
        }
        If(weight.greaterThan(.005),()=>{
          const v=axis.div(max(.01,length(axis)))
          const q=vec2(dot(pixel,v),dot(pixel,vec2(v.y,v.x.negate())))
          const flow=q.x.mul(.205).sub(clock.mul(29))
          const eddy=sin(flow.add(sin(q.y.mul(.32).add(clock.mul(8))).mul(1.73)))
            .add(sin(flow.mul(1.8).sub(q.y.mul(.55))).mul(.49))
          // Shear the hot air and integrate a short axial shutter in
          // this frame only. Never sample the previous image or HUD.
          const w=weight.mul(strength)
          const st=at.add(vec2(v.y,v.x.negate()).mul(eddy).mul(w).mul(1.27).div(size))
          const travel=v.mul(w).mul(2.19).div(size)
          const middle=image.sample(st).level(float(0)).rgb
          const pair=image.sample(st.add(travel)).level(float(0)).rgb.add(image.sample(st.sub(travel)).level(float(0)).rgb)
          result.assign(middle.mul(.5).add(pair.mul(.25)))
        })
      })
      return result
    })()
  }
  return {resolve,place,size,report:()=>strength.value}
}
