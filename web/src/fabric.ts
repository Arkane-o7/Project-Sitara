import * as T from 'three/webgpu'
import type {Frame} from './coordinates'
import type {V3} from './pilot'

export interface FabricLibrary {
  HEAPF64:Float64Array
  HEAPF32:Float32Array
  HEAPU32:Uint32Array
  _si_fabric_new:()=>number
  _si_fabric_free:(id:number)=>void
  _si_fabric_input:(id:number)=>number
  _si_fabric_render:(id:number,low:number)=>number
  _si_fabric_floats:(id:number)=>number
  _si_fabric_cover_start:(id:number)=>number
  _si_fabric_cover_count:(id:number)=>number
  _si_fabric_vertices:(id:number,g:number)=>number
  _si_fabric_size:(id:number,g:number)=>number
  _si_fabric_indices:(id:number,g:number)=>number
  _si_fabric_triangles:(id:number,g:number)=>number
}

// CPU data and drawing buffers stay lazy until the first extraction.
export function suspension(lib:FabricLibrary,low:boolean) {
  const group=new T.Group()
  const cloth=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.88,vertexColors:true})
  const skirt=new T.MeshStandardNodeMaterial({side:T.DoubleSide,roughness:.37,metalness:.55,vertexColors:true})
  const lines=new T.MeshBasicMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,
    vertexColors:true,forceSinglePass:true})
  const sheets=[cloth,lines].map((material,i)=>{
    const mesh=new T.Mesh(new T.BufferGeometry(),i?material:[cloth,skirt])
    mesh.frustumCulled=false
    mesh.castShadow=mesh.receiveShadow=!i
    if(i)mesh.renderOrder=2
    mesh.visible=false
    group.add(mesh)
    let capacity=0
    return {mesh,commit:(handle:number,light:number)=>{
      const n=lib._si_fabric_size(handle,i)
      mesh.visible=n>0
      if(!n)return 0
      if(n>capacity){
        capacity=Math.min(48000,2**Math.ceil(Math.log2(Math.max(1024,n))))
        mesh.geometry.dispose()
        const geo=mesh.geometry=new T.BufferGeometry()
        for(const [key,size] of [['position',3],['normal',3],['color',i?4:3]] as const){
          const attr=new T.BufferAttribute(new Float32Array(capacity*size),size)
          geo.setAttribute(key,attr.setUsage(T.DynamicDrawUsage))
        }
        geo.setIndex(new T.BufferAttribute(new Uint16Array(capacity*6),1).setUsage(T.DynamicDrawUsage))
      }
      const geo=mesh.geometry
      const p=geo.getAttribute('position') as T.BufferAttribute
      const normal=geo.getAttribute('normal') as T.BufferAttribute
      const c=geo.getAttribute('color') as T.BufferAttribute
      const src=lib.HEAPF32
      for(let j=0,k=lib._si_fabric_vertices(handle,i)>>2;j<n;j++,k+=10) {
        p.setXYZ(j,src[k],src[k+2],-src[k+1])
        normal.setXYZ(j,src[k+3],src[k+5],-src[k+4])
        if(i)c.setXYZW(j,src[k+6]*light,src[k+7]*light,src[k+8]*light,src[k+9])
        else c.setXYZ(j,src[k+6],src[k+7],src[k+8])
      }
      const count=lib._si_fabric_indices(handle,i),begin=lib._si_fabric_triangles(handle,i)>>2
      const idx=geo.index!
      idx.array.set(lib.HEAPU32.subarray(begin,begin+count))
      geo.setDrawRange(0,count)
      if(!i){
        const begin=lib._si_fabric_cover_start(handle),length=lib._si_fabric_cover_count(handle)
        if(begin<0||length<0||begin+length>count||(begin%3)||(length%3))throw Error('Invalid cover index span')
        geo.clearGroups()
        if(begin)geo.addGroup(0,begin,0)
        if(length)geo.addGroup(begin,length,1)
        if(count>begin+length)geo.addGroup(begin+length,count-begin-length,0)
      }
      for(const attr of [idx,p,normal,c]){
        attr.clearUpdateRanges()
        attr.addUpdateRange(0,attr===idx?count:attr.itemSize*n)
        attr.needsUpdate=true
      }
      return count/3
    }}
  })
  let handle=0,objects=0,bags=0,triangles=[0,0]
  type Snapshot=Frame['s']
  type SheetFrame={s:Pick<Snapshot,'r'|'q'|'site'|'tick'|'world'|'sunlit'|'com'|'attached'|'recovery'>&{
    rig:Pick<Snapshot['rig'],'canopies'|'cover'>
    sea:{water:Pick<NonNullable<Snapshot['sea']['water']>,'floats'>|null}
  }}
  function update({s}:SheetFrame,c:T.PerspectiveCamera,height:number) {
    const {canopies,cover}=s.rig
    group.visible=false
    const floats=s.sea.water?.floats
    objects=bags=triangles[0]=triangles[1]=0
    const mounted=!cover&&!!(s.attached&32)&&!(s.attached&64)
    const view=s.recovery?.view
    const boat=view?.poses.find(p=>p.id==='REC.Boat')
    const motion=s.recovery?.boat.motion
    const collar=s.recovery?.tow.fill??0
    if(!mounted&&!boat&&!collar&&!view?.lines.length&&!floats?.some(v=>v.radius>0)&&!canopies.some(v=>v.r&&!v.landed)&&(!cover||cover.landed))return
    if(!handle)handle=lib._si_fabric_new()
    if(!handle)throw Error('Failed to allocate canopy geometry')
    const start=lib._si_fabric_input(handle)>>3
    const data=lib.HEAPF64.subarray(start,start+197)
    data.fill(0)
    if(boat&&motion&&motion.surge>2.4) {
      data.set(boat.r,186);data.set(boat.q,189)
      data.set([motion.surge,s.world,motion.trimDeg,motion.heave],193)
    }
    data.set(s.r);data.set(s.site,3)
    data[7]=c.position.x;data[8]=-c.position.z;data[9]=c.position.y
    data[10]=2*Math.tan(c.fov*Math.PI/360)/Math.max(1,height)
    const place=(id:number,r:V3,fill:number,anchor?:V3,cut?:string|null)=>{
      const base=11+id*10
      data[base]=1;data[base+1]=anchor?1:0;data[base+2]=fill
      data.set(r,base+3)
      if(anchor)data.set(anchor,base+6)
      if(cut)data[base+9]=(Number(s.tick)-Number(cut))*.05
    }
    for(const canopy of canopies)if(canopy.r&&!canopy.landed)
      place(canopy.index,canopy.r,canopy.fill,canopy.anchor,canopy.released)
    if(cover&&!cover.landed)place(10,cover.r,0)
    if(mounted)data.set([1,2,0,...s.q,...s.com],111)
    data.set(s.q,121)
    if(floats)for(const {centre,radius,index} of floats){
      data.set(centre,125+index*4)
      data[128+index*4]=radius
    }
    if(view) {
      data[149]=collar;data[150]=view.collarZ
      for(const [i,line] of view.lines.entries()){
        const base=151+i*7
        data.set(line.eye,base)
        data.set(line.bridle,base+3)
        data[base+6]=line.rest
      }
    }
    objects=lib._si_fabric_render(handle,low?1:0)
    if(objects<0)throw Error('Invalid canopy pose')
    bags=lib._si_fabric_floats(handle)
    group.visible=objects!==0
    if(group.visible)triangles=sheets.map(m=>m.commit(handle,s.sunlit?.91:.12))
  }
  return {group,skirt,update,report:()=>({objects,bags,triangles})}
}
