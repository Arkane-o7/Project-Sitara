import {contactLight} from './contact-light'
import {bounce} from './bounce'
import {finish} from './finishes'
import * as T from 'three/webgpu'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {file,low,options} from './platform'
import {local,vector,type Part} from './assembly'
import type {Snapshot} from './pilot'
import {instruments} from './room-screens'

type Vec=[number,number,number]
const origin:Vec=[0,0,0]
const add=(a:Vec,b:Vec):Vec=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]]
const pose=(at:Vec,yaw=0)=>new T.Matrix4().makeRotationY(yaw).setPosition(local(at))
const rad=T.MathUtils.degToRad
const unit=new T.Vector3(1,1,1)
const numbered=(n:number)=>String(n).padStart(2,'0')

// Batch prototype submeshes by illumination. The same authored chair, desk and
// articulated operator segments share buffers across the four rows.
function surfaces(src:T.Object3D,filter:(surface:string)=>boolean){
  const bins=new Map<string,{pos:number[];nor:number[];tint:number[];index:number[]}>()
  src.traverse(node=>{
    if(!(node instanceof T.Mesh))return
    const layer=node.userData.surface??node.parent?.userData.surface
    if(!filter(layer))return
    const m=node.material as T.MeshStandardMaterial, g=node.geometry as T.BufferGeometry
    const layerType=m.name.slice(7)
    const shade=m.emissiveIntensity>0&&m.emissive.getHex()!==0?'light':m.metalness>.48?'metal':
      ['veneer','oak','birch','doorwood'].includes(layerType)?'wood':
      ['housing','keypad','plinth','worktop','trough'].includes(layerType)?'deck':
      ['seatCloth','cotton0','cotton1','cotton2'].includes(layerType)?'fabric':'matte'
    const out=bins.get(shade)??{pos:[],nor:[],tint:[],index:[]}
    bins.set(shade,out)
    const base=out.pos.length/3
    const n=g.attributes.position.count
    const {position:p,normal:v,color:c}=g.attributes
    for(let i=0;i<n;i++){
      out.pos.push(p.getX(i),p.getY(i),p.getZ(i))
      out.nor.push(v.getX(i),v.getY(i),v.getZ(i))
      out.tint.push(m.color.r*(c?.getX(i)??1),m.color.g*(c?.getY(i)??1),m.color.b*(c?.getZ(i)??1))
    }
    if(!g.index)throw Error('Expected indexed hall geometry')
    for(let i=0;i<g.index.count;i++)out.index.push(base+g.index.getX(i))
  })
  return Array.from(bins,([key,b])=>{
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(b.pos,3))
    g.setAttribute('normal',new T.Float32BufferAttribute(b.nor,3))
    g.setAttribute('color',new T.Float32BufferAttribute(b.tint,3))
    g.setIndex(b.index)
    const m=key==='light'?new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}):
      new T.MeshStandardMaterial({vertexColors:true,roughness:key==='metal'?.39:.765,metalness:key==='metal'?.53:.015})
    if(m instanceof T.MeshStandardMaterial&&key!=='matte'){
      finish(g,m,low,key==='metal'?'brushed':key==='wood'?'wood':key==='fabric'?'fabric':'deck')
    }
    return {g,m}
  })
}

function screens(){
  const p:number[]=[],u:number[]=[],index:number[]=[]
  function append(at:Vec,width:number,height:number,cell=-1,tilt=0,clock=false){
    const origin=local(at)
    const k=p.length/3
    for(const [i,j] of [[0,0],[1,0],[1,1],[0,1]]){
      const y=(j-.5)*height
      p.push(origin.x+(i-.5)*width,origin.y+y*Math.cos(tilt),origin.z+y*Math.sin(tilt))
      if(cell<0)u.push(i,j)
      else u.push((cell%4+.007+.986*i)/4,1-(Math.floor(cell/4)+.5+(.5-j)*(clock?.254:.98))/5)
    }
    index.push(k,k+1,k+2,k,k+2,k+3)
  }
  function mesh(map:T.Texture,video=false){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(p,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(u,2))
    g.setIndex(index)
    return new T.Mesh(g,new T.MeshBasicMaterial({map,toneMapped:video}))
  }
  return {append,mesh}
}

// Soft local grounding independent of dynamic lights or shadow-map support.
function contact(layout:Vec[],seats:Vec[]){
  const canvas=document.createElement('canvas')
  canvas.width=low?1024:2048;canvas.height=canvas.width/2
  const ctx=canvas.getContext('2d')!
  const k=canvas.width/38
  ctx.scale(k,k)
  function spot(x:number,y:number,rx:number,ry:number,weight:number){
    ctx.save()
    ctx.translate(19+x,-y)
    ctx.scale(rx,ry)
    const g=ctx.createRadialGradient(0,0,0,0,0,1)
    g.addColorStop(0,'rgba(8,10,16,'+weight+')')
    g.addColorStop(1,'rgba(8,10,16,0)')
    ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore()
  }
  for(const [x,y] of layout){
    spot(x,y-.62,2.42,1.75,.77);spot(x,y-.28,1.29,.53,.88)
    for(const s of [-.955,.955])spot(x+s,y-.46,.145,.68,.67)
  }
  for(const [x,y] of seats){spot(x,y,.62,.49,.68);spot(x,y,.28,.26,.53)}
  const g=new T.PlaneGeometry(38,19)
  const m=new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas),transparent:true,depthWrite:false})
  const mesh=new T.Mesh(g,m)
  mesh.position.set(0,.002,9.5);mesh.rotation.x=-Math.PI/2
  return mesh
}

export async function loadRoom(renderer:T.WebGPURenderer){
  const [gltf,doc]=await Promise.all([new GLTFLoader().loadAsync(low?'/hall-low.glb':'/hall.glb'),
    file('/hall.json').then(r=>r.json() as Promise<{revision:number;parts:Part[]}>)])
  const scene=new T.Scene()
  const camera=new T.PerspectiveCamera(59,1,.024,70)
  const shadeRoom=contactLight(renderer,camera,low)
  if(!low){scene.environment=bounce(true);scene.environmentIntensity=.41}
  const parts=new Map(doc.parts.map(p=>[p.id,p]))
  const asset=new Map(gltf.scene.children.map(p=>[p.userData.part as string,p]))
  const sockets=(id:string)=>parts.get('MCC.'+id)!.sockets
  const hall=sockets('Hall'),unitDesk=sockets('Console')
  const all=Array.from({length:38},(_,i)=>hall['Station'+numbered(i+1)])
  if(doc.revision!==1||all.some(q=>!q)||asset.size!==9)throw Error('Mission room pack mismatch')
  const seated=all.flatMap(d=>[add(d,unitDesk.ChairL),add(d,unitDesk.ChairR)])
  let triangles=0
  function install(key:string,poses:T.Matrix4[],filter:(s:string)=>boolean=()=>true){
    return surfaces(asset.get('MCC.'+key)!,filter).map(({g,m})=>{
      const group=new T.InstancedMesh(g,m,poses.length)
      poses.forEach((q,i)=>group.setMatrixAt(i,q))
      group.name=key
      triangles+=g.index!.count/3*poses.length
      scene.add(group)
      return group
    })
  }
  install('Hall',[pose(origin)],s=>s!=='gallery')
  const back=install('Hall',[pose(origin)],s=>s==='gallery')
  install('Console',all.map(d=>pose(d)))
  install('Seat',seated.map(d=>pose(d)))
  scene.add(contact(all,seated))
  // Keep playable chairs clear. Pairing and assignment are illustrative.
  const director=2*32+1,vehicle=2*13,cabin=2*12,weather=2*14,dynamics=2*15,comms=2*16,recovery=2*17+1
  const people=seated.map((_,i)=>i).filter(i=>i!==director&&i!==vehicle&&i!==cabin&&i!==weather&&i!==dynamics&&i!==comms&&i!==recovery&&
    ((i*37+Math.floor(i/2)*13)%11<6))
  const actors=Array.from({length:3},(_,j)=>{
    const batch=people.filter(i=>(i+Math.floor(i/5))%3===j)
    const pivots=batch.map(i=>add(seated[i],sockets('OP'+j).Neck))
    install('OP'+j,batch.map(i=>pose(seated[i])))
    const heads=install('Head'+j,pivots.map(q=>pose(q)))
    return {batch,pivots,heads}
  })
  const lcd=instruments(),panel=screens(),tv=screens(),blank=screens()
  const tvOn=(pos:Vec,w:number,h:number)=>{
    tv.append(pos,w,h);blank.append(pos,w,h,6)
  }
  for(const [i,ch] of [1,2,-1,3,0].entries()){
    const a=hall['Wall'+i]
    if(ch<0)tvOn(a,3.048,2.286)
    else panel.append(a,3.048,2.286,ch)
  }
  for(let i=0;i<8;i++)panel.append(hall['Clock'+i],1.28,.335,8+i%2,0,true)
  all.forEach((d,i)=>{
    const a=(key:string)=>add(d,unitDesk[key])
    panel.append(a('Left'),.526,.345,i===32?1:i===13?5:i===12?10:i===14?12:i===15?14:i===16?16:i===17?18:[1,5,4,2][i%4])
    tvOn(a('TV'),.526,.345)
    panel.append(a('Right'),.526,.345,i===12?11:i===14?13:i===15?15:i===16?17:i===17?19:[2,3,7,4,1][i%5])
    panel.append(a('TabletL'),.251,.14,8,-.84)
    panel.append(a('TabletR'),.251,.14,9,-.84)
  })
  const target=new T.RenderTarget(low?320:640,low?240:480,{type:T.HalfFloatType,samples:low?0:4})
  const direct=tv.mesh(target.texture,true),lost=blank.mesh(lcd.map)
  scene.add(panel.mesh(lcd.map),direct,lost)
  scene.add(new T.HemisphereLight(0xeef6ff,0x786d63,low?1.46:1.04))
  const key=new T.DirectionalLight(0xfff4e9,1.45)
  key.position.set(-2,10,-4)
  const rear=new T.DirectionalLight(0xdce6ff,.64)
  rear.position.set(-.18,3,4)
  scene.add(key,rear)
  let view='gallery',yaw=0,pitch=0,zoom=1
  let tracked='',lastDynamic=-1
  let renderedTick:string|null=null

  function set(name:string){
    view=name;yaw=0;pitch=0;zoom=1
  }
  function adjust(dx:number,dy:number,dz=1){
    yaw+=dx;pitch=T.MathUtils.clamp(pitch+dy,-55,60)
    zoom=T.MathUtils.clamp(zoom*dz,.7,3)
  }
  const rot=new T.Quaternion(),shift=new T.Vector3(),mat=new T.Matrix4()
  function render(f:Snapshot,drawTracker:()=>void){
    const {clientWidth:w,clientHeight:h}=renderer.domElement
    camera.aspect=Math.max(1,w)/Math.max(h,1)
    const place=(eye:Vec,aim:Vec,fov:number)=>{
      camera.position.copy(local(eye))
      camera.up.set(0,1,0)
      camera.lookAt(local(aim))
      camera.rotateY(-rad(yaw))
      camera.rotateX(rad(pitch))
      camera.fov=fov
    }
    const fit=options.has('probe')&&view==='reference'
    back.forEach(o=>o.visible=!fit)
    if(fit){
      place([-.08982,-22.59059,8.55705],[0,0,3],2*T.MathUtils.radToDeg(Math.atan(210/283.01506)))
      camera.rotation.set(-.29286,-.03389,.02353,'YXZ')
      camera.aspect=631/420
    }else if(view==='director'||view==='vehicle'||view==='cabin'||view==='weather'||view==='dynamics'||view==='comms'||view==='recovery'||view==='search'){
      const id=view==='director'?director:view==='cabin'?cabin:view==='weather'?weather:view==='dynamics'?dynamics:view==='comms'?comms:view==='recovery'||view==='search'?recovery:vehicle
      const seat=seated[id]
      const eye=add(seat,[0,.099,1.238])
      if(view==='search'){
        const centre=add(all[Math.floor(id/2)],unitDesk.TV)
        const distance=Math.hypot(centre[0]-eye[0],centre[1]-eye[1],centre[2]-eye[2])
        const half=Math.max(.32/camera.aspect,.25)
        place(eye,centre,T.MathUtils.radToDeg(2*Math.atan(half/distance)))
      }else if(camera.aspect<1.16){
        // Keep the primary monitor and its packet age together on a phone.
        const panel=add(all[Math.floor(id/2)],view==='recovery'?unitDesk.Right:unitDesk.Left)
        const width=2*Math.atan(.318/Math.hypot(panel[0]-eye[0],panel[1]-eye[1])/camera.aspect)
        place(eye,panel,Math.max(62,T.MathUtils.radToDeg(width)))
      }else place(eye,add(seat,[id%2?-.14:.14,1.25,1.23]),64)
    }else if(view==='aisle')place([-4.42,-13.71,1.62],[.4,-11.3,1.26],55)
    else if(view==='wall')place([.05,-8.6,2.36],[.05,0,3.98],56)
    else if(view==='front')place([4.16,-3.04,1.79],[-.82,-10.25,1.24],48)
    else place([-.18,-17.64,4.48],[0,-5.4,1.99],53)
    camera.zoom=zoom
    camera.updateProjectionMatrix()
    lcd.draw(f)
    const step=Math.floor(f.world*(low?5:15))
    if(step!==lastDynamic){
      lastDynamic=step
      for(const {batch,heads,pivots} of actors){
        batch.forEach((id,i)=>{
          const t=f.world+.7*id
          const turn=.14*Math.sin(t*.74)+.27*Math.tanh(3*Math.sin(t*.29))
          const bend=-.071+.096*Math.cos(t*.61)
          rot.setFromEuler(new T.Euler(bend,turn,.012*Math.sin(t*.5),'YXZ'))
          shift.set(pivots[i][0],pivots[i][2],-pivots[i][1])
          mat.compose(shift,rot,unit)
          for(const obj of heads)obj.setMatrixAt(i,mat)
        })
        for(const obj of heads)obj.instanceMatrix.needsUpdate=true
      }
    }
    direct.visible=f.range.optical.visible
    lost.visible=!direct.visible
    const signature=[f.run,f.branch,f.sequence,Math.floor(f.world*(low?5:10))].join('/')
    if(direct.visible&&signature!==tracked){
      const prior=renderer.getRenderTarget()
      renderer.setRenderTarget(target)
      try{drawTracker();tracked=signature}finally{renderer.setRenderTarget(prior)}
    }
    renderer.clear()
    if(shadeRoom)shadeRoom(()=>renderer.render(scene,camera))
    else renderer.render(scene,camera)
    renderedTick=f.tick
  }
  function report(){
    return {view,renderedTick,desks:all.length,chairs:seated.length,agents:people.length,triangles,
      eye:vector(camera.position),aim:vector(camera.getWorldDirection(new T.Vector3())),optical:direct.visible,tracked,
      fov:camera.getEffectiveFOV(),...lcd.report()}
  }
  return {set,adjust,render,report}
}
export type Room=Awaited<ReturnType<typeof loadRoom>>
