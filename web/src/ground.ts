import type {Quaternion} from 'three/webgpu'
import type {Assembly} from './assembly'
import type {FlightPart,Snapshot} from './pilot'

export const atRest=(id:string)=>!/^(TRUCK|JACK|AXLE|CARRIER|HOIST\.SLING\.)/.test(id)

// Poses arrive in the authored pad frame, metres, before the installation
// angle on the shared parent. Never animate by integrating a render delta.
export function groundMotion({objects,parts}:Pick<Assembly,'objects'|'parts'>){
  const rest=new Map<string,ReturnType<typeof remember>>()
  const crane=new Map<string,ReturnType<typeof remember>>()
  function remember(id:string){
    const object=objects.get(id)!
    return {object,pivot:object.position.clone(),visible:atRest(id)}
  }
  for(const id of objects.keys()){
    if(id.startsWith('HOIST.')){
      const start=remember(id)
      crane.set(id,start)
      start.object.visible=start.visible
    }else if(/^(MOUNT$|T0$|HSD|TRUCK|JACK|AXLE|CARRIER$)/.test(id)){
      const start=remember(id)
      rest.set(id,start)
      start.object.visible=start.visible
    }
  }
  const plug=objects.get('T0')!
  let moving=false,atLevel=false,lastFrame:string|undefined
  function hoist(y:Snapshot['yard']){
    const poses=y?.hoist
    if(lastFrame){
      crane.get(lastFrame)!.object.visible=false
      lastFrame=undefined
      if(!poses){
        for(const {object,pivot,visible} of crane.values()){
          object.position.copy(pivot)
          object.quaternion.identity()
          object.scale.setScalar(1)
          object.visible=visible
        }
      }
    }
    if(!poses){
      if(y?.segment===1)throw Error('Ground motion requires hoist positions')
      return
    }
    if(poses.length!==6)throw Error('Incomplete hoist')
    for(const {id,rotation:[w,x,y,z],offset:[e,n,h],stretch} of poses){
      const base=crane.get(id)
      if(!base)throw Error('Missing crane part '+id)
      const {object:o,pivot}=base
      // Each drum winds about its own axle. Only the falls change length.
      o.position.set(pivot.x+e,pivot.y+h,pivot.z-n)
      o.quaternion.set(x,z,-y,w)
      o.scale.y=stretch
      o.visible=true
      if(id.startsWith('HOIST.SLING.'))lastFrame=id
    }
    if(!lastFrame)throw Error('Missing lifting frame')
  }
  function pad(f:Snapshot){
    hoist(f.yard)
    const level=f.yard?.platforms
    if(level){
      if(level.length!==3)throw Error('Incomplete second work level')
      for(const {id,rotation:[w,x,y,z]} of level){
        const item=objects.get(id)
        if(!item)throw Error('Missing platform '+id)
        item.quaternion.set(x,z,-y,w)
      }
      atLevel=true
    }else if(atLevel){
      for(const id of ['AP2.E','AP2.A','AP2.B'])objects.get(id)!.quaternion.identity()
      atLevel=false
    }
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
