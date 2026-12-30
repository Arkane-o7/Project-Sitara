import * as T from 'three/webgpu'
import {attribute,texture} from 'three/tsl'
import type {Frame} from './coordinates'

export interface EntryLibrary {
  HEAPF32:Float32Array
  HEAPU32:Uint32Array
  _si_entry_light_stride:()=>number
  _si_entry_light_new:(low:number)=>number
  _si_entry_light_draw:(s:number,t:number,q:number,k:number,x:number,y:number,z:number,ex:number,ey:number,ez:number)=>number
  _si_entry_light_vertices:(s:number)=>number
  _si_entry_light_indices:(s:number)=>number
  _si_entry_light_count:(s:number)=>number
  _si_entry_light_capacity:(s:number)=>number
  _si_entry_light_index_capacity:(s:number)=>number
  _si_entry_light_gas:(s:number)=>number
  _si_entry_light_skin:(s:number)=>number
}

// Attach directly to the CM pivot so the sheath, ports and shield rotate
// together at all bank angles. The blueprint clone stays untouched.
export function entryLight(lib:EntryLibrary,body:T.Object3D,low:boolean,field:T.Texture) {
  const group=new T.Group()
  body.add(group)
  group.visible=false
  let handle=0,vertices=0,tick='',gas=0,skin=0
  let position:T.BufferAttribute,light:T.BufferAttribute,optical:T.BufferAttribute,geometry:T.BufferGeometry
  function setup(){
    handle=lib._si_entry_light_new(+low)
    if(!handle)throw Error('Could not initialise entry lighting')
    geometry=new T.BufferGeometry()
    const n=lib._si_entry_light_capacity(handle)
    position=new T.BufferAttribute(new Float32Array(3*n),3).setUsage(T.DynamicDrawUsage)
    light=new T.BufferAttribute(new Float32Array(3*n),3).setUsage(T.DynamicDrawUsage)
    geometry.setAttribute('position',position)
    geometry.setAttribute('radiance',light)
    optical=new T.BufferAttribute(new Float32Array(n*4),4).setUsage(T.DynamicDrawUsage)
    geometry.setAttribute('optical',optical)
    const offset=lib._si_entry_light_indices(handle)>>2
    const indices=lib.HEAPU32.subarray(offset,offset+lib._si_entry_light_index_capacity(handle))
    geometry.setIndex(new T.BufferAttribute(new Uint16Array(indices),1))
    const material=new T.MeshBasicNodeMaterial({blending:T.AdditiveBlending,transparent:true,
      side:T.DoubleSide,depthWrite:false,forceSinglePass:true,fog:false})
    // A single lookup in the shared periodic slope field adds structure
    // across grazing columns without an extra full-screen pass.
    const layer=attribute<'vec4'>('optical','vec4')
    const edge=layer.x.abs().smoothstep(.018,.27)
    const line=texture(field,layer.yz).rgb.sub(.5)
    const detail=line.x.mul(1.21).add(line.y.mul(.82)).add(line.z.mul(.84)).mul(layer.w).add(1).max(0)
    material.colorNode=attribute<'vec3'>('radiance','vec3').mul(edge.mul(detail))
    const mesh=new T.Mesh(geometry,material)
    mesh.renderOrder=5
    mesh.frustumCulled=false
    group.add(mesh)
  }
  function update(frame:Pick<Frame,'ship'|'vector'>&{s:Pick<Frame['s'],'tick'|'relative'|'world'>&{
    run?:number,branch?:number,entry:Pick<Frame['s']['entry'],'heatWm2'|'skinK'>
  }},camera:T.Camera){
    const s=frame.s,{heatWm2,skinK}=s.entry
    if(heatWm2<=0&&skinK<=800){
      group.visible=false
      vertices=gas=skin=0
      tick=''
      return
    }
    if(!handle)setup()
    const inv=frame.ship.clone().invert()
    const eye=camera.position.clone().sub(body.position).applyQuaternion(inv)
    const wind=frame.vector(s.relative).negate().applyQuaternion(inv)
    const stamp=[s.run,s.branch,s.tick,heatWm2,skinK,wind.x,wind.y,wind.z,eye.x,eye.y,eye.z].join('/')
    if(tick===stamp)return
    tick=stamp
    vertices=lib._si_entry_light_draw(handle,s.world,heatWm2,skinK,wind.x,-wind.z,wind.y,eye.x,-eye.z,eye.y)
    gas=lib._si_entry_light_gas(handle)
    skin=lib._si_entry_light_skin(handle)
    group.visible=vertices>0
    if(!vertices)return
    const data=lib.HEAPF32
    for(let i=0,p=lib._si_entry_light_vertices(handle)>>2;i<vertices;i++,p+=10){
      position.setXYZ(i,data[p],data[p+2],-data[p+1])
      light.setXYZ(i,data[p+3],data[p+4],data[p+5])
      optical.setXYZW(i,data[p+6],data[p+7],data[p+8],data[p+9])
    }
    geometry.setDrawRange(0,lib._si_entry_light_count(handle))
    for(const a of [position,light,optical]){
      a.clearUpdateRanges()
      a.addUpdateRange(0,vertices*a.itemSize)
      a.needsUpdate=true
    }
  }
  return {update,report:()=>({vertices,gas,skin})}
}
