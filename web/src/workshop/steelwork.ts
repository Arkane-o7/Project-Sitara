import * as T from 'three/webgpu'
import type {V3} from '../pilot'

// Each wall can be sectioned independently. Give all members of the
// same profile a shared geometry, even the tiny railing stanchions.
const cube=new T.BoxGeometry(1,1,1)
const pipe=new T.CylinderGeometry(.5,.5,1,12)
const coat=new T.MeshStandardMaterial({roughness:.68,metalness:.23})
const on=new T.MeshBasicMaterial({toneMapped:false})
const vertical=new T.Vector3(0,1,0)
type Member={matrix:T.Matrix4,color:T.Color}

export function steelwork(parent:T.Group){
  const square:Member[]=[],round:Member[]=[],light:Member[]=[]
  const po=new T.Vector3(),dim=new T.Vector3(),q=new T.Quaternion()
  function member(arr:Member[],color:number,x:number,y:number,z:number,w:number,h:number,d:number,turn?:T.Quaternion){
    arr.push({matrix:new T.Matrix4().compose(po.set(x,y,z),turn??q.identity(),dim.set(w,h,d)),color:new T.Color(color)})
  }
  const plate=(c:number,x:number,y:number,z:number,w:number,h:number,d:number,yaw=0)=>
    member(square,c,x,y,z,w,h,d,yaw?q.setFromAxisAngle(vertical,yaw):undefined)
  const lit=(c:number,x:number,y:number,z:number,w:number,h:number,d:number)=>
    member(light,c,x,y,z,w,h,d)
  function strut(c:number,a:V3,b:V3,thick:number,depth=thick,tubular=false){
    const axis=new T.Vector3(...b).sub(po.set(...a))
    const h=axis.length()
    member(tubular?round:square,c,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,thick,h,depth,q.setFromUnitVectors(vertical,axis.normalize()))
  }
  const tube=(c:number,a:V3,b:V3,size:number)=>strut(c,a,b,size,size,true)
  function finish(){
    for(const list of [square,round,light]){
      if(!list.length)continue
      const mesh=new T.InstancedMesh(list===round?pipe:cube,list===light?on:coat,list.length)
      list.forEach(({matrix,color},i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color)})
      parent.add(mesh)
      list.length=0
    }
  }
  return {plate,lit,strut,tube,finish}
}
export type Shop=ReturnType<typeof steelwork>
