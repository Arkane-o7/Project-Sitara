import * as T from 'three/webgpu'
import {createRenderer,low} from '../src/platform'
import {bounce} from '../src/bounce'
import {laboratory} from '../src/workshop/laboratory'
import {Simulator,type Spacewalk} from '../src/workshop/vehicle'

// Rebuild the production mesh and pose it from the pilot at each sample.
// Nothing is injected into a flight or into saved progress.
export async function measure(){
  const sim=new Simulator()
  async function run(line:string){
    const reply=await sim.request(line)
    if(reply.result)throw Error(reply.message)
    return reply.state
  }
  await run('build 3 4 2 1 3 100 2 3 100')
  await run('clock 18000')
  await run('go')
  await run('step 14000')
  await run('walk')
  const lab=laboratory(low)
  const {suit,root}=lab
  lab.map.remove(root)
  const light=new T.Vector3(.5,.38,.8).normalize()
  const vertices=(group:T.Object3D,visit:(v:T.Vector3,o:T.Mesh)=>void)=>{
    root.updateMatrixWorld(true)
    const v=new T.Vector3()
    group.traverse(obj=>{
      if(!(obj instanceof T.Mesh))return
      const p=obj.geometry.getAttribute('position')
      for(let k=0;k<p.count;k++)visit(v.fromBufferAttribute(p,k).applyMatrix4(obj.matrixWorld),obj)
    })
  }
  const hull=root.getObjectByName('Pressure structure')!
  let min=Infinity,max=-Infinity,r=0
  vertices(hull,p=>{
    min=Math.min(min,p.y);max=Math.max(max,p.y)
    r=Math.max(r,Math.hypot(p.x,p.z))
  })
  let tris=0,labTris=0
  const count=(o:T.Object3D)=>o instanceof T.Mesh?(o.geometry.index?.count??o.geometry.getAttribute('position').count)/3:0
  suit.traverse(o=>{tris+=count(o)})
  root.traverse(o=>{labTris+=count(o)})
  let side=Infinity,top=Infinity,back=Infinity,close=Infinity,checked=0
  const clear=(t:Spacewalk)=>{
    lab.place(t,light)
    vertices(suit,p=>{
      if(p.z<=1.94&&p.z>.2){
        side=Math.min(side,.652-Math.abs(p.x))
        top=Math.min(top,1.124-Math.abs(p.y-2.18))
        checked++
      }
      back=Math.min(back,p.z-.22)
    })
  }
  await run('step 115')
  for(let i=0;i<=22;i++)clear((await run('step 5')).lab!)
  const hatch=(await run('read')).lab!
  await run('guide')
  for(let i=0;i<52;i++){
    lab.place((await run('step 15')).lab!,light)
    vertices(suit,p=>{close=Math.min(close,Math.hypot(p.x,p.z)-1.94)})
  }
  const panel=(await run('read')).lab!
  if(panel.mode!=='panel')throw Error('Did not arrive')
  await run('repair')
  let reach=Infinity,maxPull=0
  for(let i=0;i<12;i++){
    const t=(await run('step 10')).lab!
    lab.place(t,light)
    const handhold=lab.handle.localToWorld(new T.Vector3(0,.146,0))
    let contact=Infinity
    vertices(suit,(p,o)=>{
      if(o.parent?.name==='Elbow'){
        const d=p.distanceTo(handhold)
        contact=Math.min(contact,d)
      }
    })
    reach=Math.min(reach,contact)
    if(t.work>=.16&&t.work<=.8)maxPull=Math.max(maxPull,contact)
  }
  await run('guide')
  await run('step 1170')
  await run('board')
  for(let i=0;i<22;i++)clear((await run('step 5')).lab!)
  lab.place(hatch,light)
  const size=new T.Box3().setFromObject(suit,true).getSize(new T.Vector3()).toArray()
  const canvas=document.createElement('canvas')
  document.body.style.margin='0'
  document.body.append(canvas)
  const {renderer,backend,outputSize}=await createRenderer(canvas)
  outputSize(1152,650)
  renderer.toneMapping=T.NeutralToneMapping
  const stage=new T.Scene()
  const bg=new T.Color(0x222b36)
  stage.background=bg
  stage.environment=low?null:bounce(true)
  const sun=new T.DirectionalLight(0xfff0e0,2.92)
  sun.position.set(-3,5,4)
  stage.add(sun,new T.HemisphereLight(0xe6efff,0xbababa,1.9))
  const cam=new T.OrthographicCamera(-1.992,1.992,1.124,-1.124,.1,100)
  cam.position.z=10
  for(const [x,angle] of [[-1.288,-2.69],[0,1.53],[1.34,-.22]]){
    const clone=suit.clone()
    clone.position.set(x,.036,0)
    clone.rotation.y=angle
    stage.add(clone)
  }
  renderer.render(stage,cam)
  return {low,backend,size,tris,labTris,side,top,back,close,reach,maxPull,checked,diameter:r*2,length:max-min}
}
