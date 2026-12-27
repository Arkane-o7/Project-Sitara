// Reproject original mesh bounds, independent of the renderer's fitting code.
import {Vector3,Quaternion} from 'three'
import {readFileSync} from 'node:fs'
const manifest=JSON.parse(readFileSync(new URL('../../build/web-data/assembly.json',import.meta.url),'utf8'))
const rigid=([w,x,y,z])=>new Quaternion(x,y,z,w)
export function extents(g,aspect){
  const {state:s,optics:o}=g
  const local=rigid(s.site).invert().multiply(rigid(s.q))
  const forward=new Vector3(...o.forward)
  const up=new Vector3(...o.upward)
  const side=forward.clone().cross(up)
  const tan=Math.tan(o.vertical*Math.PI/360)
  const size=[0,0]
  for(const body of s.parts){
    if(!body.attached)continue
    const part=manifest.parts.find(p=>p.id===body.id)
    const b=part.bounds_enu
    for(let i=0;i<8;i++){
      const p=new Vector3(b[i&1][0],b[(i>>1)&1][1],b[i>>2][2])
      p.sub(new Vector3(...s.com)).applyQuaternion(local)
      const ray=new Vector3(p.x,p.z,-p.y).sub(new Vector3(...g.eye))
      const depth=ray.dot(forward)*tan
      if(depth<=0)return [Infinity,Infinity]
      size[0]=Math.max(size[0],Math.abs(ray.dot(side))/(depth*aspect))
      size[1]=Math.max(size[1],Math.abs(ray.dot(up))/depth)
    }
  }
  return size
}
