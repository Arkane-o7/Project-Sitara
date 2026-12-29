import * as T from 'three/webgpu'
import {animateSuit} from './crew-life'
import {abs,cameraPosition,dot,float,length,materialColor,mix,modelWorldMatrixInverse,
  normalLocal,normalWorld,normalize,positionLocal,positionWorld,reflect,smoothstep,texture,texture3D,uniform,vec3,vec4} from 'three/tsl'
import type {Assembly} from './assembly'
import type {Snapshot} from './pilot'

// Arm-local metres, with the height relative to the tread. The two lamp
// outlets sit under the actual strips in blender/pad.py. Power is illustrative.
const lamps=[[-.748,2.10,4.2,4.5],[.748,2.10,4.2,4.5]]
const saturate=(a:number)=>Math.max(0,Math.min(1,a))

// One diffuse reflection. Integrate the illuminated deck and curved white
// shroud over solid angle. Store their separate responses so the latter
// can be removed at retraction. Do not include the sky or the hot plume.
function bake(low:boolean){
  const [w,h,d]=low?[6,8,15]:[11,14,25]
  const data=new Uint8Array(w*h*d*4)
  const patches:{x:number,y:number,z:number,area:number,power:number,shell:boolean}[]=[]
  function patch(x:number,y:number,z:number,area:number,shell:boolean){
    let power=0
    for(const [a,b,c,flux] of lamps){
      const r2=(a-x)**2+(b-y)**2+(c-z)**2
      const cosine=(shell?c-z:b-y)/Math.sqrt(r2)
      power+=flux*Math.max(cosine,0)/r2*saturate(1-(r2/29.16)**2)**2
    }
    patches.push({x,y,z,area,power:power/Math.PI,shell})
  }
  for(let i=0;i<6;i++)for(let j=0;j<16;j++)patch((i-2.5)*.30,0,2.71+j*.34,.30*.34,false)
  for(let i=0;i<8;i++)for(let j=0;j<8;j++){
    const x=(i-3.5)*.26
    patch(x,(j+.5)*.29,Math.sqrt(2.22**2-x*x),.26*.29,true)
  }
  for(let k=0;k<d;k++)for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const x=i/(w-1)*2-1,y=.15+j/(h-1)*2.06,z=2.5+k/(d-1)*5.5
    let deck=0,hull=0,cover=0
    for(const q of patches){
      const dx=q.x-x,dy=q.y-y,dz=q.z-z
      const r2=dx*dx+dy*dy+dz*dz
      // Paired equipment enclosures beside the lower mouth of the tunnel.
      const t=saturate((2.97-z)/(dz||.00001))
      if(Math.min(z,q.z)<3.38 && Math.abs(Math.abs(x+t*dx)-.721)<.082 && y+t*dy<.80)continue
      const a=q.power*q.area*Math.max(0,q.shell?-dz:-dy)/(Math.sqrt(r2)*(r2+q.area*.32))
      if(!q.shell)deck+=a
      else if(Math.abs(q.x)<.54&&q.y<.97)cover+=a
      else hull+=a
    }
    const at=4*(i+w*(j+h*k))
    for(const [c,n] of [deck,hull,cover].entries())data[at+c]=Math.round(255*saturate(Math.sqrt(n/2)))
    data[at+3]=255
  }
  const field=new T.Data3DTexture(data,w,h,d)
  field.format=T.RGBAFormat
  field.magFilter=field.minFilter=T.LinearFilter
  field.needsUpdate=true
  return {field,size:[w,h,d],bytes:data.byteLength}
}

function coated(m:T.MeshStandardMaterial){
  const n=new T.MeshStandardNodeMaterial()
  // Keep the existing metre UVs, normal map, surface roughness and AO.
  T.MeshStandardMaterial.prototype.copy.call(n,m)
  n.name=m.name
  return n
}
export function armLight(m:Assembly,parts:Map<string,T.Object3D>,grain:T.Texture,low:boolean,enabled:boolean){
  const start=performance.now()
  const arm=m.objects.get('ARM')!
  const {field,size,bytes}=bake(low)
  const [w,h,d]=size
  const gain=uniform(+enabled),live=uniform(0),nearHull=uniform(0),lid=uniform(0)
  const slide=uniform(0),passage=uniform(0)
  const direct=lamps.map(([x,y,z,power])=>{
    const key=new T.PointLight(0xffe2bf,power,5.4,2)
    key.position.set(x-1.04,y,8-z)
    arm.add(key)
    return key
  })
  const pos=positionLocal
  function reflected(pos:T.Node<'vec3'>,norm:T.Node<'vec3'>){
    const st=vec3(pos.x.add(2.04).div(2),pos.y.sub(.15).div(2.06),pos.z.div(5.5).oneMinus())
    const texel=vec3(1/w,1/h,1/d)
    const uvw=st.mul(texel.oneMinus()).add(texel.mul(.5))
    const response=texture3D(field,uvw).rgb
    const energy=response.mul(response).mul(2)
    const deck=vec3(.080,.094,.108).mul(energy.x).mul(norm.y.negate().mul(.74).add(.26).max(0))
    const skin=vec3(.78,.703,.565).mul(energy.y.add(energy.z.mul(lid))).mul(nearHull)
      .mul(norm.z.mul(.59).add(.41).max(0))
    const gate=smoothstep(-.01,.14,pos.y).mul(smoothstep(.32,.96,norm.y).oneMinus())
    return deck.add(skin).mul(gate).mul(live).mul(gain)
  }
  const diffuse=reflected(pos,normalLocal)
  const eye=modelWorldMatrixInverse.mul(vec4(cameraPosition,1)).xyz
  arm.traverse(obj=>{
    if(!(obj instanceof T.Mesh)||!(obj.material instanceof T.MeshStandardMaterial))return
    const base=obj.material
    if(base.emissive.getHex()||base.name==='finish.lamp')return
    const n=coated(base)
    n.lightMapNode=diffuse
    if(obj.userData.surface==='rails'){
      // Stable micro wear on the upper rails, plus a rough reflection
      // of the two long strip luminaires in the moving frame of the arm.
      const noise=texture(grain,pos.zy.add(pos.xy.mul(.37)).div(.58))
      const top=smoothstep(.87,1.045,pos.y)
      const worn=smoothstep(.69,.89,noise.r.mul(.75).add(noise.g.mul(.38))).mul(top)
      n.colorNode=mix(materialColor.rgb,vec3(.18,.11,.074),worn.mul(.44))
      n.roughnessNode=noise.g.mul(.18).add(.34).sub(worn.mul(.14))
      const ray=reflect(normalize(pos.sub(eye)),normalLocal)
      const hit=pos.add(ray.mul(float(2.19).sub(pos.y).div(ray.y.max(.03))))
      const x=abs(abs(hit.x.add(1.04)).sub(.748))
      const z=abs(hit.z.sub(3.8))
      const strip=smoothstep(.025,.27,x).oneMinus().mul(smoothstep(.48,.84,z).oneMinus())
        .mul(smoothstep(.05,.25,ray.y))
      const fresnel=dot(normalize(eye.sub(pos)),normalLocal).abs().oneMinus().pow(4)
      n.emissiveNode=vec3(1,.84,.66).mul(strip).mul(fresnel.mul(.85).add(.16)).mul(live)
    }
    obj.material=n
  })
  // Reuse the exported right arm and glove from the transfer rig. Joint
  // vectors come from transfer_crew.arm, converted to east / up / south.
  // Only this walker's pose is inferred. Keep the recovery actors untouched.
  const upper=parts.get('REC.UpperR1')!.clone()
  const fore=parts.get('REC.ForeR1')!.clone()
  const elbow=new T.Vector3(-.020,.017,.259)
  const wrist=new T.Vector3(.139,.133,-.089).normalize()
  const reach=new T.Vector3()
  const inverse=uniform(new T.Matrix4())
  const rel=inverse.mul(vec4(positionWorld,1)).xyz
  const gloveNormal=inverse.mul(vec4(normalWorld,0)).xyz
  const fill=reflected(rel,gloveNormal)
  for(const limb of [upper,fore]){
    limb.visible=false
    m.pad.add(limb)
    limb.traverse(obj=>{
      if(!(obj instanceof T.Mesh)||!(obj.material instanceof T.MeshStandardMaterial))return
      const n=coated(obj.material)
      n.lightMapNode=fill
      obj.material=n
    })
  }
  function pose(f:Snapshot,walking:boolean){
    const [x,n,h]=f.access.feet
    fore.visible=upper.visible=walking&&!f.boarded&&h>37&&n<8.6&&f.access.travel<.05
    if(!fore.visible)return
    arm.updateWorldMatrix(true,false)
    inverse.value.copy(arm.matrixWorld).invert()
    const lift=T.MathUtils.smoothstep(n,3.2,4.95)*(1-T.MathUtils.smoothstep(n,6.1,8))
    animateSuit('REC.ForeR1',fore,f,lift)
    const sway=Math.sin(5.3*n+4*x)*.027
    upper.position.set(Math.max(-.63,x-.205),h+1.45,-n)
    reach.set(-.02,-1+.65*lift,.04+lift+sway).normalize()
    upper.quaternion.setFromUnitVectors(elbow.clone().normalize(),reach)
    fore.position.copy(upper.position).addScaledVector(reach,elbow.length())
    reach.set(.18,-.96+1.08*lift+sway,.29+.71*lift).normalize()
    fore.quaternion.setFromUnitVectors(wrist,reach)
  }
  // Trace the open part of the moving inner cover onto the sill. Drive
  // the cutoff from the pilot's lateral shift, including the unseat dwell.
  // Monitor surfaces are separate unlit meshes and never receive this pass.
  const cm=m.objects.get('CM')!
  cm.traverse(obj=>{
    if(!(obj instanceof T.Mesh)||!(obj.material instanceof T.MeshStandardMaterial))return
    const layer=obj.userData.surface
    if(layer!=='liner'&&layer!=='shell'&&layer!=='deck')return
    const n=coated(obj.material)
    const lateral=pos.x.abs()
    const dist=pos.z.add(1.45).abs()
    const lowEdge=abs(pos.y.sub(.993))
    const band=smoothstep(.012,.15,lowEdge).oneMinus().mul(smoothstep(.38,.47,lateral).oneMinus())
      .mul(smoothstep(.10,.30,dist).oneMinus())
    const reveal=smoothstep(-.024,.024,slide.sub(.436).sub(pos.x))
    const beam=band.mul(reveal).mul(passage)
    const halo=length(pos.sub(vec3(-.12,.982,-1.34))).mul(-2.55).exp()
    n.emissiveNode=materialColor.rgb.mul(vec3(1,.714,.416)).mul(beam).mul(1.8)
    n.lightMapNode=vec3(.92,.63,.36).mul(halo).mul(slide).mul(passage).mul(gain).mul(2.18)
    obj.material=n
  })
  const bakeMs=performance.now()-start
  let power=true
  function update(f:Snapshot,visible:boolean,inside:number,walking:boolean){
    pose(f,walking)
    const ready=power&&visible&&f.phase==='pad'&&!f.field
    const joined=1-T.MathUtils.smoothstep(f.arm,0,.32)
    slide.value=f.access.inner[0]
    passage.value=+(ready&&!f.access.sealed)*joined*T.MathUtils.smoothstep(f.access.outer[0],.5,1.07)
    live.value=ready?1-inside:0
    nearHull.value=joined
    lid.value=1-T.MathUtils.smoothstep(f.access.outer[0],.05,1.02)
    for(const [i,key] of direct.entries()){
      key.intensity=live.value*lamps[i][3]
      key.visible=key.intensity>.0001
    }
  }
  return {update,power:(v:boolean)=>{power=v},set:(v:boolean)=>{gain.value=+v},report:()=>({
    indirect:!!gain.value,grid:size,bytes,bakeMs,passage:passage.value,slide:slide.value,
    lamps:direct.map(o=>[...o.position.toArray(),o.intensity,o.distance,o.color.getHex()])
  })}
}
