import * as T from 'three/webgpu'
import {createRenderer,low} from '../src/platform'
import {bounce} from '../src/bounce'
import {saathi} from '../src/workshop/saathi'

// Isolated, Vite-only inspection of the production geometry. No simulated
// vehicle is sampled, posed or changed in the game.
export async function inspect(target:boolean){
  const [w,h,a,e,k,u,v]=target?[780,484,-.8599,.2966,266.3574,387.9642,206.3431]:
    [887,494,-.6219,.2928,259.4286,443.4658,263.8815]
  const canvas=document.createElement('canvas')
  document.body.style.margin='0'
  document.body.append(canvas)
  const {renderer,backend,outputSize}=await createRenderer(canvas)
  outputSize(w,h)
  renderer.toneMapping=T.NeutralToneMapping
  const camera=new T.OrthographicCamera(-u/k,(w-u)/k,v/k,-(h-v)/k,.1,50)
  camera.position.setFromSphericalCoords(10,Math.PI/2-e,a)
  camera.lookAt(0,0,0)
  camera.updateMatrixWorld()
  const group=saathi(low)
  const unit=target?group.b:group.a
  const stage=new T.Scene()
  stage.background=new T.Color(0x272a30)
  stage.environment=low?null:bounce(true)
  const sun=new T.DirectionalLight(0xffecdb,3.15)
  sun.position.set(-3,4,4)
  const face=unit.getObjectByName('Contact face')!
  face.position.z=.61
  stage.add(sun,new T.HemisphereLight(0xe6efff,0xbababa,1.74),unit)
  const hull=unit.getObjectByName('Instrument case')!
  unit.position.z=-hull.position.z
  const arms=hull.children.filter(c=>c instanceof T.Group)
  for(const inner of arms){
    const outer=inner.children.find(o=>o instanceof T.Group)!
    if(!outer.position.x)throw Error('Wing pivot missing')
  }
  stage.updateMatrixWorld()
  renderer.render(stage,camera)
  const view=(v:T.Vector3)=>{
    const p=v.clone().project(camera)
    return [w*(1+p.x)/2,h*(1-p.y)/2]
  }
  let tris=0
  const points:T.Vector3[]=[]
  unit.traverse(obj=>{
    if(obj instanceof T.Mesh){
      const g=obj.geometry,atts=g.getAttribute('position')
      tris+=(g.index?.count??atts.count)/3
      for(let i=0;i<atts.count;i++)points.push(new T.Vector3().fromBufferAttribute(atts,i).applyMatrix4(obj.matrixWorld))
    }
  })
  // Use the actual edge vertices. Centre landmarks are midpoints of
  // opposite sides. A coarse mesh must still include the extreme points.
  const nearest=(x:number,y:number,z:number)=>{
    const q=new T.Vector3(x,y,z)
    return points.reduce((p,n)=>n.distanceToSquared(q)<p.distanceToSquared(q)?n:p)
  }
  const {span,chord,hinge,level,depth,width,base,top,sensor,cx,cy,cz}=unit.userData.metric
  const tips=[-span/2,span/2,-hinge,hinge].flatMap(x=>[-chord/2,chord/2].map(z=>nearest(x,level,z)))
  const corners=[top,base].flatMap(y=>[[-width/2,-depth/2],[-width/2,depth/2],[width/2,depth/2]].map(([x,z])=>nearest(x,y,z)))
  const topEdge=nearest(0,.225,.604-hull.position.z),under=nearest(0,-.225,.604-hull.position.z)
  const ring=topEdge.clone().lerp(under,.5)
  const cams=[cx-sensor,cx+sensor].map(x=>nearest(x+.014,cy,cz).clone().lerp(nearest(x-.014,cy,cz),.5))
  const projected=[...tips,...corners,ring,topEdge,under,...cams].map(view)
  return {backend,projected,tris,ring:topEdge.distanceTo(under),span:tips[2].distanceTo(tips[0]),
    bounds:new T.Box3().setFromObject(unit,true).getSize(new T.Vector3()).toArray()}
}
