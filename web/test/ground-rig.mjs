// Apply pivots to the runtime motion and optical code on a CPU. No canvas.
import {readFile,writeFile} from 'node:fs/promises'
import {Group,Quaternion,PerspectiveCamera,Vector3} from 'three'
import {placeWorkLens} from '../src/ground-optics.ts'
import {groundMotion} from '../src/ground.ts'

const [input,output]=process.argv.slice(2)
const {frames,pivots}=JSON.parse(await readFile(input,'utf8'))
const toWorld=([x,y,z])=>new Vector3(x,z,-y)
const quat=([w,x,y,z])=>new Quaternion(x,y,z,w)
const parent=new Group()
const objects=new Map()
for(const [key,v] of Object.entries(pivots)){
  const part=new Group()
  part.position.copy(toWorld(v))
  objects.set(key,part)
  parent.add(part)
}
const motion=groundMotion({objects,parts:new Map()})
const cam=new PerspectiveCamera()
const outputs=[]
const rad=Math.PI/180
for(const [label,s] of Object.entries(frames)){
  if(!s.yard?.live)continue
  const q=quat(s.site).invert()
  const body=q.clone().multiply(quat(s.q))
  const ship=new Quaternion(body.x,body.z,-body.y,body.w)
  const frame={ship,shipPoint:v=>toWorld(v).sub(toWorld(s.com)).applyQuaternion(ship)}
  const relative=new Vector3(...s.origin).sub(new Vector3(...s.r)).applyQuaternion(q)
  parent.position.copy(toWorld(relative.toArray()))
  parent.rotation.y=s.railYaw
  motion.pad(s)
  parent.updateMatrixWorld(true)
  const rig={}
  for(const poses of [s.yard.poses,s.yard.hoist,s.yard.platforms]){
    for(const {id} of poses??[]){
      const o=objects.get(id)
      const at=o.getWorldPosition(new Vector3()).toArray()
      const {x,y,z,w}=o.getWorldQuaternion(new Quaternion())
      rig[id]={at,q:[w,x,y,z],visible:o.visible,scale:o.scale.toArray()}
    }
  }
  for(const [lens,width,height,pan,tilt,zoom] of [
    [0,1280,720,0,0,1],[1,1024,576,2.1,0,.9],[2,320,568,-6,5,1.7]
  ]){
    cam.aspect=width/height
    placeWorkLens(cam,frame,s.yard.views[lens],-pan*rad,tilt*rad,zoom)
    cam.updateProjectionMatrix()
    const eye=cam.position.toArray()
    const forward=cam.getWorldDirection(new Vector3()).toArray()
    const horizontal=2*Math.atan(cam.aspect*Math.tan(cam.fov*rad/2))/rad
    const m=cam.projectionMatrix.elements
    outputs.push({label,eye,forward,width,height,zoom,tilt,pan,horizontal,lens,rig,
      shiftX:m[8],shiftY:m[9]})
  }
}
await writeFile(output,JSON.stringify(outputs))
console.log(outputs.length,'optical and component samples from the web runtime.')
