import * as T from 'three/webgpu'
import {attribute, texture, uv} from 'three/tsl'
import {local,type Assembly} from './assembly'
import type {Frame} from './coordinates'
import type {V3} from './pilot'

import {listener,type EarLibrary} from './acoustics'

import {suspension,type FabricLibrary} from './fabric'

import {ocean,type OceanLibrary} from './ocean'

interface Library extends EarLibrary,FabricLibrary,OceanLibrary {
  HEAPF64:Float64Array
  HEAPF32:Float32Array
  _si_plume_new:()=>number
  _si_plume_free:(id:number)=>void
  _si_plume_input:(id:number)=>number
  _si_plume_vertices:(id:number)=>number
  _si_plume_render:(id:number,world:number,age:number,pressure:number,seed:number,firing:number,low:number)=>number
  _si_plume_count:(id:number,channel:number)=>number
  _si_plume_changed:(id:number)=>number
  _si_plume_lamp:(id:number)=>number
}

// The flight worker owns numerical state. This second, stateless C++ module
// evaluates the same camera-relative geometry as the Unreal game.
export async function exhaust(model:Assembly,low:boolean) {
  const path=new URL('/effects.mjs',location.origin).href
  const [lib,atlas,ripples]=await Promise.all([
    import(/* @vite-ignore */ path).then(m=>m.default() as Promise<Library>),
    new T.TextureLoader().loadAsync('/T_Mist.png'),
    new T.TextureLoader().loadAsync('/T_Ripples.png')
  ])
  const handle=lib._si_plume_new()
  if(!handle)throw Error('Could not start the plume renderer')
  const input=lib._si_plume_input(handle)>>3
  const output=lib._si_plume_vertices(handle)>>2
  const geometry=new T.BufferGeometry()
  const count=1280*4
  const map=new T.BufferAttribute(new Float32Array(count*2),2).setUsage(T.DynamicDrawUsage)
  const vertex=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage)
  const ink=new T.BufferAttribute(new Float32Array(count*4),4).setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('position',vertex)
  geometry.setAttribute('uv',map)
  geometry.setAttribute('tintWeight',ink)
  const indices=[]
  for(let k=0;k<count;k+=4)indices.push(k,k+1,k+2,k+2,k+3,k)
  geometry.setIndex(indices)
  atlas.colorSpace=T.NoColorSpace
  atlas.flipY=false
  const material=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,
    forceSinglePass:true,fog:false})
  const mask=texture(atlas,uv())
  const weight=attribute<'vec4'>('tintWeight','vec4')
  material.colorNode=weight.rgb.mul(mask.g.mul(.98).add(.30))
  material.opacityNode=weight.a.mul(mask.r).clamp(0,1)
  const plume=new T.Mesh(geometry,material)
  plume.frustumCulled=false
  plume.renderOrder=4
  const light=new T.PointLight(0xffffff,0,96,2)
  light.color.setRGB(1,.322,.077)

  const mount=model.parts.get('MOUNT')!.sockets
  const fixed=[model.parts.get('CY')!.sockets.vent,
      ...['spray0','spray1','spray2','spray3','ductW','ductE'].map(key=>mount[key])].map(local)
  const jets:V3[]=[]
  for(const [name,n] of [['HS.1',1],['HS.2',1],['LC',2],['CY',1],['SM',5]] as const){
    const part=model.parts.get(name)!
    for(let i=0;i<n;i++)jets.push(part.sockets[n===1?'nozzle':'nozzle'+(i+1)])
  }
  if(jets.some(p=>!p))throw Error('Missing jet outlets in vehicle assembly')
  const lights=Array.from({length:4},()=>{
    const flash=new T.PointLight(0xffffff,0,6.2,2)
    flash.color.setRGB(1,.391,.097)
    flash.visible=false
    return flash
  })
  const ejectors=Array.from({length:12},(_,j)=>{
    const i=Math.floor(j/6),k=j%6
    const part=model.parts.get('HS.'+(i+1))!
    const exit=local(part.sockets['eject'+k])
    const direction=local(part.sockets['stream'+k]).sub(exit).normalize()
    exit.sub(local(part.pivot_enu))
    return {exit,direction,body:model.objects.get(part.id)!,i,k}
  })
  const tmp=new T.Vector3()
  const buf=lib.HEAPF64
  function enu(i:number,p:T.Vector3) {
    buf[input+i]=p.x;buf[input+i+1]=-p.z;buf[input+i+2]=p.y
  }
  function update(frame:Frame,camera:T.Camera) {
    const f=frame.s
    const eye=camera.position
    enu(0,tmp.set(1,0,0).applyQuaternion(camera.quaternion))
    enu(3,tmp.set(0,1,0).applyQuaternion(camera.quaternion))
    enu(6,tmp.copy(frame.ground).sub(eye))
    enu(9,tmp.set(0,-1,0).applyQuaternion(frame.ship))
    buf.set(f.padWind,input+12)
    for(let i=0;i<fixed.length;i++)enu(15+3*i,tmp.copy(fixed[i]).add(frame.ground).sub(eye))
    for(let i=0;i<jets.length;i++)enu(36+3*i,frame.shipPoint(jets[i]).sub(eye))
    for(let i=0;i<5;i++)buf[input+66+i]=f.parts[i].flow
    for(let j=0;j<ejectors.length;j++){
      const {exit,direction,body,i,k}=ejectors[j],part=f.parts[i]
      const at=71+j*7
      buf[input+at+6]=k<3?part.noseFlow:part.baseFlow
      if(k%3===1){
        const lamp=lights[Math.floor(j/3)]
        lamp.intensity=buf[input+at+6]*.51
        lamp.visible=lamp.intensity>0
        if(lamp.visible)lamp.position.copy(exit).addScaledVector(direction,.52)
          .applyQuaternion(body.quaternion).add(body.position)
      }
      if(part.jetFlow<=0)continue
      enu(at,tmp.copy(exit).applyQuaternion(body.quaternion).add(body.position).sub(eye))
      enu(at+3,tmp.copy(direction).applyQuaternion(body.quaternion))
    }
    buf[input+155]=f.parts[0].restrained?1:0
    const n=lib._si_plume_render(handle,f.world,f.releaseTick===null?-1:f.met,f.pressure,f.seed,f.firing,+low)
    if(n<0 || n*4>count)throw Error('Invalid plume frame at '+f.tick)
    light.intensity=lib._si_plume_lamp(handle)
    light.visible=light.intensity>0
    if(light.visible)light.position.copy(frame.shipPoint([0,0,0])).add(tmp.set(-1.3,-1.03,0))
    plume.visible=n>0
    if(!n)return
    plume.position.copy(eye)
    if(!lib._si_plume_changed(handle))return
    const src=lib.HEAPF32
    for(let i=0,p=output;i<4*n;i++,p+=9) {
      vertex.setXYZ(i,src[p],src[p+2],-src[p+1])
      map.setXY(i,src[p+3],src[p+4])
      ink.setXYZW(i,src[p+5],src[p+6],src[p+7],src[p+8])
    }
    geometry.setDrawRange(0,6*n)
    for(const a of [vertex,map,ink]) {
      a.clearUpdateRanges()
      a.addUpdateRange(0,4*n*a.itemSize)
      a.needsUpdate=true
    }
  }
  function report(){
    return {counts:Array.from({length:7},(_,i)=>lib._si_plume_count(handle,i)),lamp:light.intensity}
  }
  return {plume,light,lights,update,report,listen:listener(lib),fabric:suspension(lib,low),water:ocean(lib,ripples,low)}
}
