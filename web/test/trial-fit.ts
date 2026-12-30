import * as T from 'three/webgpu'
import {createRenderer,low} from '../src/platform'
import {articles} from '../src/history/articles'
import {Pilot} from '../src/history/pilot'
import {bounce} from '../src/bounce'

export async function inspect(){
  const sim=new Pilot()
  const canvas=document.createElement('canvas')
  document.body.style.margin='0'
  document.body.append(canvas)
  const {renderer,backend,outputSize}=await createRenderer(canvas)
  outputSize(1440,774)
  renderer.toneMapping=T.NeutralToneMapping
  const world=new T.Scene()
  world.background=new T.Color(0x334256)
  world.environment=low?null:bounce(true)
  const sun=new T.DirectionalLight(0xfff1dd,3.05)
  sun.position.set(-3,5,4)
  world.add(sun,new T.HemisphereLight(0xd1e6ff,0xe5d5c8,1.75))
  const results=[]
  const show=(m:T.Group,x:number,y:number,z:number,k:number,angle:number)=>{
    const part=m.clone()
    part.position.set(x,y,z)
    part.scale.setScalar(k)
    part.rotation.y=angle
    world.add(part)
  }
  for(const year of [2018,2023]){
    const pad=year===2018
    const m=articles(pad,low)
    const s=await sim.send('setup '+year+' 0')
    const identity=()=>new T.Quaternion()
    const empty=()=>new T.Vector3()
    m.place(s,empty,identity)
    const dimensions=(node:T.Object3D)=>new T.Box3().setFromObject(node,true).getSize(new T.Vector3())
    const height=dimensions(m.whole).y
    let tris=0,shroud=0,booster=0,heat=0
    m.whole.traverse(obj=>{
      if(!(obj instanceof T.Mesh))return
      const attr=obj.geometry.getAttribute('position')
      tris+=(obj.geometry.index?.count??attr.count)/3
      const p=new T.Vector3()
      for(let i=0;i<attr.count;i++){
        p.fromBufferAttribute(attr,i)
        const r=Math.hypot(p.x,p.z)
        if(obj.parent===m.tower&&p.y>.04&&p.y<1&&r<(pad?1.852:2.027))shroud=Math.max(shroud,r*2)
        if(obj.parent===m.stage&&p.y>=12&&p.y<17&&r<=1.051)booster=Math.max(booster,r*2)
        if(obj.parent===m.cm&&p.y<.33&&r<(pad?1.461:1.551))heat=Math.max(heat,2*r)
      }
    })
    const hems=m.exits.filter(p=>p.since===1).map(p=>Math.acos(-p.axis[1])*180/Math.PI)
    const top=new T.Box3().setFromObject(m.cap,true).max.y-m.cm.position.y
    const column=m.tower.clone()
    column.position.setScalar(0)
    column.updateMatrixWorld(true)
    let blocked=0
    const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,1,0),0,2.96)
    // Clear bore for the extracted capsule, including its heat shield.
    for(let i=0;i<32;i++)for(const r of [.2,.68,1,1.3,pad?1.46:1.55]){
      const a=i*Math.PI/16
      ray.ray.origin.set(Math.cos(a)*r,-.02,Math.sin(a)*r)
      if(ray.intersectObject(column).length)blocked++
    }
    const span=(fin:T.Group)=>{
      const box=new T.Box3().setFromObject(fin,true)
      return box.max.y-box.min.y
    }
    const stowed=span(m.grids[0])
    const actual=await sim.send(['fire',...pad?[]:['watch 20000','escape'],'step 20'])
    const x=pad?-15.3:-4.5,k=pad?1.31:.53
    show(m.whole,x,-9.2+k*s.centre,0,k,-.24)
    show(m.whole,x+(pad?5.72:3.27),-9.2+k*s.centre,0,k,1.204)
    m.place(actual,empty,identity)
    const opened=span(m.grids[0])
    const y=pad?1.5:-8.7
    show(m.cm,4.58,y,0,2.19,-.27)
    show(m.cm,12.32,y,0,2.19,1.75)
    results.push({year,tris,height,shroud,booster,heat,top,stowed,opened,blocked,hems})
  }
  const cam=new T.OrthographicCamera(-15,15,8.0625,-8.0625,.1,120)
  cam.zoom=.815
  cam.position.z=50
  cam.updateProjectionMatrix()
  renderer.render(world,cam)
  return {backend,low,results}
}
