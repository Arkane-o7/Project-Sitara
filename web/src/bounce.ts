import * as T from 'three/webgpu'

// Small original linear HDR probes. These are lighting approximations only,
// never the visible sky. Three convolves them per material roughness.
const probes=new Map<boolean,T.DataTexture>()
export function bounce(indoor:boolean){
  const existing=probes.get(indoor)
  if(existing)return existing
  const w=256,h=128,buf=new Uint16Array(w*h*4)
  const half=T.DataUtils.toHalfFloat
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const az=((x+.5)/w-.5)*Math.PI*2,el=((y+.5)/h-.5)*Math.PI
    const up=Math.sin(el),side=Math.sin(az)*Math.cos(el),front=Math.cos(az)*Math.cos(el)
    let r:number,g:number,b:number
    if(indoor){
      const bank=up>.22&&Math.abs(Math.abs(side/up)-.79)<.092&&Math.abs(front/up)<2.3
      const light=bank?6.5:up>.38?.57:up>0?.23:.12
      r=light;g=light*1.04;b=light*1.12
    }else{
      const horizon=Math.exp(-Math.abs(up)*7)
      const energy=up<0?.085:.42+.12*up
      r=energy*.52+horizon*.48;g=energy*.73+horizon*.5;b=energy+horizon*.55
    }
    buf.set([half(r),half(g),half(b),half(1)],4*(y*w+x))
  }
  const t=new T.DataTexture(buf,w,h,T.RGBAFormat,T.HalfFloatType)
  t.mapping=T.EquirectangularReflectionMapping
  t.minFilter=t.magFilter=T.LinearFilter
  t.needsUpdate=true
  probes.set(indoor,t)
  return t
}
