import type {Quaternion} from 'three/webgpu'
import type {Assembly} from './assembly'
import type {FlightPart,Snapshot} from './pilot'

// Poses arrive in the authored pad frame, metres, before the installation
// angle on the shared parent. Never animate by integrating a render delta.
export function groundMotion({objects,parts}:Pick<Assembly,'objects'|'parts'>){
  const rest=new Map<string,ReturnType<typeof remember>>()
  function remember(id:string){
    const object=objects.get(id)!
    return {object,pivot:object.position.clone(),visible:!/^(TRUCK|JACK|AXLE|CARRIER)/.test(id)}
  }
  for(const id of objects.keys()){
    if(/^(MOUNT$|T0$|HSD|TRUCK|JACK|AXLE|CARRIER$)/.test(id)){
      const start=remember(id)
      rest.set(id,start)
      start.object.visible=start.visible
    }
  }
  const plug=objects.get('T0')!
  let moving=false
  function pad(f:Snapshot){
    const poses=f.yard?.poses
    if(poses){
      if(poses.length!==rest.size)throw Error('Incomplete transporter poses')
      for(const {id,rotation:[w,x,y,z],offset:[e,n,h]} of poses){
        const {object:o,pivot}=rest.get(id)!
        o.visible=true
        o.quaternion.set(x,z,-y,w)
        o.position.copy(pivot).applyQuaternion(o.quaternion)
        o.position.x+=e
        o.position.y+=h
        o.position.z-=n
      }
      moving=true
    }else{
      if(f.yard?.live)throw Error('Ground motion requires a matching flight model')
      if(moving){
        for(const {object,pivot,visible} of rest.values()){
          object.position.copy(pivot)
          object.quaternion.identity()
          object.visible=visible
        }
        moving=false
      }
      plug.quaternion.identity()
    }
    plug.rotateX(-f.plug*(118*Math.PI/180))
  }
  // Uninstalled components have no detached-body trajectory. Only the
  // current load shares the stack orientation before its mass joins it.
  function stack(f:Snapshot,p:FlightPart,ship:Quaternion){
    if(!p.attached&&!p.pending)return false
    const o=objects.get(p.id)!
    o.visible=!!(p.attached||p.suspended)
    if(o.visible){
      const [e,n,h]=parts.get(p.id)!.pivot_enu,[a,b,c]=f.com
      o.quaternion.copy(ship)
      o.position.set(e-a,h-c,b-n)
      if(p.pending){
        const [x,y,z]=f.yard!.delta
        o.position.x+=x
        o.position.y+=z
        o.position.z-=y
      }
      o.position.applyQuaternion(ship)
    }
    return true
  }
  return {pad,stack}
}
