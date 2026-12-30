import {bounce} from './bounce'
import * as T from 'three/webgpu'
import {studyLook} from './study-look'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {local,partOf,wingRig,gridRig} from './assembly'
import {titles,offsets,purpose,cryogenicLayers} from './components'
import {selector as $,file,low} from './platform'
import {loadSections,Sections,visiblePick} from './section'
import {time} from './telemetry'
import type {Snapshot} from './pilot'
import type {World} from './world'

type Choice='south'|'east'|'up'|'oblique'
type Pose={
 id:string,view:number,solo:boolean,filter:boolean,layer:string,bank:string,
 axis:Choice,side:number,az:number,el:number,adjust:number,spread:number
}
const initial=():Pose=>({id:'stack',view:1,solo:false,filter:false,layer:'',bank:'nose',
  axis:'south',side:1,az:18,el:18,adjust:0,spread:.72})
const clamp=T.MathUtils.clamp
const inside=new Set(['tank','feed','grain','motor','engine',...cryogenicLayers,'mount','controls','shield','stores','deck','harness'])
const nodeText=(id:string,value:string)=>{
  const el=$(id)
  if(el.textContent!==value)el.textContent=value
}
const pressed=(node:HTMLElement,state:boolean)=>node.setAttribute('aria-pressed',String(state))
const input=(css:string)=>$<HTMLInputElement>(css)
const select=(css:string)=>$<HTMLSelectElement>(css)

export async function openStudy(world:World,pause:()=>void,leave:()=>void){
  const [lib,refs]=await Promise.all([loadSections(),file('/sources.json').then(res=>res.json())])
  const evidence=new Map<string,{url:string,title:string}>(refs.map((r:{id:string})=>[r.id,r]))
  const {ship,parts}=world.blueprint()
  const scene=new T.Scene()
  if(!low){scene.environment=bounce(true);scene.environmentIntensity=.38}
  const field=$('#studyField')
  const camera=new T.PerspectiveCamera(35,innerWidth/innerHeight,.01,650)
  const controls=new OrbitControls(camera,field)
  controls.minDistance=.2
  controls.maxDistance=480
  controls.zoomSpeed=.91
  const hemi=new T.HemisphereLight(0xdbebff,0xb4a38f,1.47)
  const keyLight=new T.DirectionalLight(0xffead7,2.42)
  const fill=new T.DirectionalLight(0xa1cdff,1.25)
  keyLight.position.set(-28,58,42)
  keyLight.target.position.set(0,24,0)
  fill.position.set(14,12,-32)
  if(!low) {
    keyLight.castShadow=true
    keyLight.shadow.mapSize.set(2048,2048)
    Object.assign(keyLight.shadow.camera,{left:-36,right:36,top:44,bottom:-38,near:1,far:132})
    keyLight.shadow.camera.updateProjectionMatrix()
    keyLight.shadow.normalBias=.014
    keyLight.shadow.bias=-.00006
  }
  scene.add(ship,hemi,keyLight,keyLight.target,fill)
  const sky=document.createElement('canvas')
  sky.width=640;sky.height=512
  const ctx=sky.getContext('2d')!
  const wash=ctx.createRadialGradient(320,219,0,320,219,380)
  wash.addColorStop(0,'#324f67');wash.addColorStop(.62,'#152739');wash.addColorStop(1,'#08101a')
  ctx.fillStyle=wash;ctx.fillRect(0,0,640,512)
  const background=new T.CanvasTexture(sky)
  background.colorSpace=T.SRGBColorSpace
  scene.background=background
  const objects=new Map<string,T.Object3D>()
  const covers=new Map<string,T.Object3D>()
  const batches=new Map<T.Mesh,{solid:T.Material,glass:T.Material,layer:string}>()
  const glass=new Map<T.Material,T.Material>()
  for(const part of ship.children){
    const id=partOf(part)
    objects.set(id,part)
    const hatch=part.children.find(c=>c.userData.surface==='hatch')
    if(hatch)covers.set(id,hatch)
    part.traverse(o=>{
      if(!(o instanceof T.Mesh))return
      const solid=o.material as T.Material
      if(!glass.has(solid)){
        const transparent=solid.clone() as T.MeshStandardMaterial
        transparent.transparent=true
        transparent.opacity=.117
        transparent.depthWrite=false
        transparent.color.lerp(new T.Color(0x86cced),.63)
        glass.set(solid,transparent)
      }
      batches.set(o,{solid,glass:glass.get(solid)!,layer:partOf(o,'surface')})
    })
  }
  // Keep the intact bounds. An arbitrary cut must never reframe itself
  // around the surviving fragments as the player moves the plane.
  const powerHead=new Map<string,T.Box3>()
  ship.updateMatrixWorld(true)
  for(const [mesh,{layer}] of batches){
    if(mesh.userData.part!=='CY'||(!cryogenicLayers.has(layer)&&layer!=='mount'))continue
    const box=new T.Box3().setFromObject(mesh,true)
    for(const group of layer==='mount'?[layer]:[layer,'CE20']){
      const stored=powerHead.get(group)??new T.Box3()
      powerHead.set(group,stored.union(box))
    }
  }
  const wings=wingRig(objects.get('SM')!)
  const grids=gridRig(objects.get('ES')!)
  const component=select('#component'),layer=select('#studyLayer'),normal=select('#normal')
  const cluster=select('#cluster')
  const adjust=input('#adjust'),az=input('#az'),el=input('#el')
  const data=$('#readings'),details=$('#studyDetails')
  const buttons=new Map<string,HTMLButtonElement>()
  const ids=['stack',...objects.keys()]
  const modes=Array.from(document.querySelectorAll<HTMLButtonElement>('[data-visual]'))
  const undo=$<HTMLButtonElement>('#undoStudy')
  let pose=initial(),state:Snapshot,active=false
  let sections=new Sections(lib,ship)
  let revision='',pendingFrame=true,dirty=true
  let area=0,span=1,offset=0,shown:string[]=[]
  let mass=0,flow=0,store=0
  const history:{pose:Pose,eye:T.Vector3,target:T.Vector3}[]=[]
  function remember(){
    if(history.length>=48)history.shift()
    history.push({pose:{...pose},eye:camera.position.clone(),target:controls.target.clone()})
    undo.disabled=false
  }
  function restore(){
    const prior=history.pop()
    if(!prior)return
    pose=prior.pose
    camera.position.copy(prior.eye)
    controls.target.copy(prior.target)
    controls.update()
    undo.disabled=!history.length
    configure(false)
  }
  function focus(id:string){
    pose.id=id
    pose.filter=false
    pose.adjust=0
    const list=parts.get(id)?.layers??[]
    pose.layer=list.includes('shell')?'shell':list[0]??''
    if(id==='stack'){
      pose.solo=false
      if(pose.view===2)pose.view=1
    }
  }
  function selectPart(id:string){
    remember()
    focus(id)
    if(['CM','SM'].includes(id)&&pose.view===1){pose.view=2;pose.solo=true}
    configure()
  }
  function setView(view:number){
    remember()
    pose.view=view
    if(view===2){
      if(pose.id==='stack')focus('LC')
      pose.solo=true
    }
    if(view===1||view===4){pose.solo=false;pose.filter=false}
    if(view===3){pose.axis='south';pose.side=1;pose.adjust=0}
    configure()
  }
  function reset(){
    remember();pose=initial();configure()
  }
  function snap(axis:Choice){
    remember()
    pose.axis=axis;pose.side=1;pose.adjust=0
    configure()
  }
  function flip(){
    remember()
    pose.side*=-1;pose.adjust*=-1
    configure()
  }
  function showingJets(){
    return pose.filter&&pose.layer==='ejection'&&![3,4].includes(pose.view)
  }
  function inspectEngine(){
    return pose.id==='CY'&&powerHead.has(pose.layer)
  }
  function matchLayer(surface:string){
    return pose.id==='CY'&&pose.layer==='CE20'?cryogenicLayers.has(surface):pose.layer===surface
  }
  function layerChanged(){
    const was=showingJets()||pose.filter&&inspectEngine()
    pose.layer=layer.value
    configure(was||showingJets()||pose.filter&&inspectEngine())
  }
  function filter(){
    if(pose.id==='stack')return
    remember();pose.filter=!pose.filter
    configure(pose.layer==='ejection'||inspectEngine())
  }
  function solo(){
    if(pose.id==='stack')return
    remember();pose.solo=!pose.solo
    if(!pose.solo&&pose.view===2)pose.view=1
    configure(false)
  }
  function handle(){
    return pose.view===4?2*pose.spread-1:pose.adjust
  }
  function move(value:number){
    if(pose.view===4)pose.spread=(value+1)/2
    else pose.adjust=value
    configure(pose.view===4||pose.axis==='up')
  }
  function configure(frame=true){
    dirty=true
    pendingFrame=frame
    const part=parts.get(pose.id)
    const cutting=pose.view===3
    component.value=pose.id
    for(const [id,node] of buttons)pressed(node,pose.id===id)
    for(const b of modes)pressed(b,pose.view===Number(b.dataset.visual))
    $('#movePlane').hidden=!cutting&&pose.view!==4
    $('#cutAxis').hidden=!cutting
    $('#oblique').hidden=!cutting||pose.axis!=='oblique'
    $('#layers').hidden=!part
    $('#modelArea').hidden=!part||!cutting
    pressed($('#solo'),pose.solo)
    pressed($('#filter'),pose.filter)
    normal.value=pose.axis
    az.value=String(pose.az);el.value=String(pose.el)
    nodeText('#studyAz',az.value+'°')
    nodeText('#studyEl',el.value+'°')
    adjust.value=String(Math.round(1000*handle()))
    if(layer.dataset.part!==pose.id){
      layer.dataset.part=pose.id
      layer.replaceChildren(...(part?.layers??[]).map(s=>new Option(
        pose.id==='CY'&&s==='engine'?'Chamber':s,s)))
      if(pose.id==='CY'&&powerHead.has('CE20'))layer.add(new Option('CE20 engine','CE20'),1)
      nodeText('#purpose',purpose[pose.id])
      nodeText('#partHeading',part?.label??'HLVM3')
      $('#evidencePart').replaceChildren(...(part?.provenance??['G01','G04','G05']).map(id=>{
        const a=document.createElement('a')
        const ref=evidence.get(id)!
        a.textContent=id;a.title=ref.title;a.href=ref.url;a.target='_blank';a.rel='noopener'
        return a
      }))
    }
    cluster.value=pose.bank
    cluster.hidden=$('#outlet').hidden=!showingJets()
    layer.value=pose.layer
    nodeText('#partEstimate',pose.layer==='ejection'?'Six motors per booster · LVM3-X precedent · HS200 fit and impulse estimated':
      pose.layer==='optics'?'Illustrative camera positions, lenses and housings':
      pose.id==='CY'?'CE20 family · Scale, fittings and mounts estimated · Readings for the whole stage':
      pose.id==='CM'?'Reconstruction · Crown, suspension and canopy panels estimated':
      pose.id==='SM'?'G1-based rehearsal · Estimated folds, plumbing and thrust axes':
      'G1-based rehearsal · Layout and wall thickness estimated')
  }
  for(const id of ids){
    const button=document.createElement('button')
    button.dataset.study=id
    const short=document.createElement('small')
    short.textContent=id==='stack'?'ALL':id
    button.append(short,document.createTextNode(titles[id]),document.createElement('i'))
    button.onclick=()=>selectPart(id)
    $('#studyParts').append(button)
    buttons.set(id,button)
    component.add(new Option(titles[id],id))
  }
  component.onchange=()=>selectPart(component.value)
  for(const b of modes)b.onclick=()=>setView(Number(b.dataset.visual))
  normal.onchange=()=>snap(normal.value as Choice)
  $('#reverse').onclick=flip
  $('#solo').onclick=solo
  $('#filter').onclick=filter
  undo.onclick=restore
  $('#resetStudy').onclick=reset
  $('#leaveStudy').onclick=leave
  $('#studyPause').onclick=pause
  details.onclick=()=>{
    details.setAttribute('aria-expanded',String(data.classList.toggle('expanded')))
  }
  layer.onchange=()=>{remember();layerChanged()}
  cluster.onchange=()=>{remember();pose.bank=cluster.value;configure()}
  for(const range of [adjust,az,el]){
    range.onpointerdown=remember
    range.onkeydown=e=>{if(!e.repeat&&e.key.startsWith('Arrow'))remember()}
  }
  adjust.oninput=()=>move(adjust.valueAsNumber/1000)
  az.oninput=el.oninput=()=>{
    pose.az=az.valueAsNumber;pose.el=el.valueAsNumber
    configure(false)
  }
  let down:T.Vector2|undefined
  field.addEventListener('pointerdown',e=>{
    down=e.isPrimary&&e.button===0?new T.Vector2(e.clientX,e.clientY):undefined
    field.focus({preventScroll:true})
  })
  field.addEventListener('pointercancel',()=>down=undefined)
  field.addEventListener('pointerup',e=>{
    const started=down
    down=undefined
    if(!started||started.distanceTo(new T.Vector2(e.clientX,e.clientY))>4)return
    const ray=new T.Raycaster()
    ray.setFromCamera(new T.Vector2(2*started.x/innerWidth-1,1-2*started.y/innerHeight),camera)
    const hit=visiblePick(ship,ray)
    if(hit)selectPart(partOf(hit.object))
  })
  function direction(){
    const a=T.MathUtils.degToRad(pose.az),b=T.MathUtils.degToRad(pose.el)
    const n=new T.Vector3()
    if(pose.axis==='oblique')n.set(Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b))
    else n[pose.axis==='east'?'x':pose.axis==='up'?'y':'z']=1
    return n.multiplyScalar(pose.side)
  }
  function box(id:string){
    const info=parts.get(id)!
    const shift=objects.get(id)!.position.clone().sub(local(info.pivot_enu))
    // North changes sign in the render basis, so re-sort both endpoints.
    if(id==='CY'&&pose.filter&&inspectEngine())return powerHead.get(pose.layer)!.clone().translate(shift)
    const b=new T.Box3().setFromPoints(info.bounds_enu.map(local)).translate(shift)
    if(id==='SM')b.union(wings.envelope.clone().translate(objects.get(id)!.position))
    if(id==='ES')b.union(grids.envelope.clone().translate(objects.get(id)!.position))
    return b
  }
  function frame(bounds:T.Box3,n:T.Vector3){
    const axial=pose.view===3&&pose.axis==='up'
    const size=bounds.getSize(new T.Vector3())
    const center=bounds.getCenter(new T.Vector3())
    if(axial)center.y=offset*n.y
    if(showingJets()){
      const info=parts.get(pose.id)!
      center.copy(local(info.sockets[pose.bank==='nose'?'eject1':'eject4']))
      center.z+=.22
      size.set(1.24,.8,.72)
    }
    const portrait=innerWidth<741
    const width=Math.max(size.x,size.z)
    const height=axial?size.z:size.y
    const aim=pose.view===3?n.clone().add(new T.Vector3(0,.015,.005)):new T.Vector3(.22,.082,1)
    if(pose.view!==3&&pose.filter&&inspectEngine())aim.set(.23,-.24,1)
    if(showingJets())aim.set(pose.id==='HS.1'?.13:-.13,.32,-1)
    const middle=(innerHeight-$('#bench').getBoundingClientRect().top)/2
    camera.clearViewOffset()
    camera.aspect=innerWidth/innerHeight
    const availY=clamp(1-(2*middle+(portrait?132:104))/innerHeight,.26,.82)
    const availX=portrait?.83:clamp(1-(2*$('#tree').offsetWidth+innerWidth*.09)/innerWidth,.36,.58)
    const fit=Math.max(height/availY,width/(camera.aspect*availX))
    const dist=.52*fit/Math.tan(T.MathUtils.degToRad(camera.fov*.5))+(axial?0:size.z*.5)
    const lift=middle-(portrait?60:40)
    camera.setViewOffset(innerWidth,innerHeight,0,lift,innerWidth,innerHeight)
    camera.position.copy(center).addScaledVector(aim.normalize(),dist)
    controls.target.copy(center)
    controls.update()
  }

  function geometry(){
    const selected=state.parts.find(p=>p.id===pose.id)
    const only=pose.solo||pose.filter||selected?.attached===false
    const bounds=new T.Box3()
    shown=[]
    for(const part of state.parts){
      const id=part.id,group=objects.get(id)!
      group.visible=only?id===pose.id:part.attached
      const badge=buttons.get(id)!.querySelector('i')!
      badge.textContent=part.attached?'':'*'
      badge.title=part.attached?'':part.pending?(part.suspended?'On the hook':'Awaiting installation'):part.landed===null?'Detached':'Surface contact'
      const option=component.options[ids.indexOf(id)]
      option.text=titles[id]+(part.attached?'':' *')
      group.position.copy(local(parts.get(id)!.pivot_enu))
      if(pose.view===4&&part.attached)group.position.addScaledVector(local(offsets[id]),pose.spread)
      if(covers.has(id))covers.get(id)!.position.copy(local(id==='CM'?state.access.inner:state.access.outer))
      if(!group.visible)continue
      shown.push(id)
      if(pose.id==='stack'||pose.id===id||pose.view===4)bounds.union(box(id))
    }
    const n=direction()
    const mid=bounds.getCenter(new T.Vector3()),half=bounds.getSize(new T.Vector3()).multiplyScalar(.5)
    if(pose.id==='stack'){half.x+=Math.abs(mid.x);half.z+=Math.abs(mid.z);mid.x=mid.z=0}
    span=Math.abs(n.x)*half.x+Math.abs(n.y)*half.y+Math.abs(n.z)*half.z
    offset=n.dot(mid)+span*pose.adjust
    if(pose.view===3)sections.cut(n,offset,mesh=>shown.includes(mesh.userData.part)
      &&(!pose.filter||matchLayer(mesh.userData.surface)))
    else sections.clear()
    for(const [mesh,{solid,glass,layer:surface}] of batches){
      const inner=inside.has(surface)||surface.startsWith('seat')
      const ghost=pose.view===5&&!inner&&!pose.filter
      mesh.material=ghost?glass:solid
      mesh.userData.ghost=ghost
      mesh.castShadow=!ghost
      mesh.visible=!mesh.userData.removed&&(!pose.filter||matchLayer(surface))
    }
    const combined=pose.id==='CY'&&pose.layer==='CE20'
    area=combined?[...cryogenicLayers].reduce((sum,layer)=>
      sum+(sections.stats.areas['CY/'+layer]??0),0):sections.stats.areas[pose.id+'/'+pose.layer]??0
    nodeText('#adjustLabel',pose.view===4?'Spacing '+Math.round(100*pose.spread)+'%':'Cut '+offset.toFixed(3)+' m')
    nodeText('#modelArea',area>0?area.toFixed(4)+(combined?' m² · layer sum':' m² · model'):'No cut')
    if(pendingFrame)frame(bounds,n)
    dirty=pendingFrame=false
  }
  const metrics=['Mass','Propellant','Outflow'].map(name=>{
    const line=document.createElement('div'),number=document.createElement('b')
    line.append(document.createTextNode(name),number)
    $('#telemetryPart').append(line)
    return number
  })
  function readings(replay:boolean){
    const part=state.parts.find(p=>p.id===pose.id)
    const current=state.parts.filter(p=>p.attached)
    mass=part?.mass??state.mass
    store=part?.propellant??current.reduce((sum,p)=>sum+p.propellant,0)
    flow=part?.flow??current.reduce((sum,p)=>sum+p.flow,0)
    nodeText('#studyClock',time(state.met)+' · '+(replay?'Replay':state.paused?'Paused':state.hold?'Hold':'Live'))
    nodeText('#statusPart',!part?'Attached assembly':part.attached?'Attached':part.pending?(part.suspended?'On the hook':'Awaiting installation'):part.landed===null?'Detached':'Surface contact')
    $('#studyPause').hidden=replay
    nodeText('#studyPause',state.paused?'Resume':'Pause')
    if(showingJets()&&part){
      const nose=pose.bank==='nose'
      const rate=nose?part.noseFlow:part.baseFlow
      nodeText('#outlet',(nose?'Nose':'Base')+' · 3 × '+rate.toFixed(2)+' kg/s')
    }
    const channels=[mass.toFixed(1)+' kg',store.toFixed(1)+' kg',flow.toFixed(2)+' kg/s']
    channels.forEach((s,i)=>{
      if(metrics[i].textContent!==s)metrics[i].textContent=s
    })
  }
  function draw(f:Snapshot,replay=false){
    const extend=state?.habitat.deployed!==f.habitat.deployed
    state=f
    if(grids.apply(f.escape)){
      dirty=true
      if(pose.id==='stack'||pose.id==='ES')pendingFrame=true
    }
    if(wings.apply(f.habitat)){
      dirty=true
      if(extend&&(pose.id==='stack'||pose.id==='SM'))pendingFrame=true
    }
    const next=[state.attached,...state.access.inner,...state.access.outer,...state.parts.map(p=>p.landed)].join('/')
    if(revision!==next){revision=next;dirty=true;if(pose.id==='stack')pendingFrame=true}
    if(dirty)geometry()
    readings(replay)
    controls.update()
    camera.near=clamp(controls.getDistance()*.019,.005,3)
    camera.updateProjectionMatrix()
    world.renderer.render(scene,camera)
  }
  function key(e:KeyboardEvent,k:string){
    if(k==='escape'||k==='i'){e.preventDefault();if(!e.repeat)leave();return}
    if(e.target instanceof HTMLButtonElement && (k==='enter'||k===' '))return
    if(e.repeat&&!k.startsWith('arrow')&&!['w','s','+','-','='].includes(k))return
    if(k===' ')pause()
    else if(k==='backspace')restore()
    else if(k==='home')reset()
    else if(k==='a'||k==='d')selectPart(ids[(ids.indexOf(pose.id)+ids.length+(k==='a'?-1:1))%ids.length])
    else if(/^[1-5]$/.test(k))setView(Number(k))
    else if(k==='l')solo()
    else if(k==='g')filter()
    else if(k==='q'&&pose.id!=='stack'){
      remember();layer.selectedIndex=(layer.selectedIndex+1)%layer.options.length
      layerChanged()
    }else if((k==='w'||k==='s')&&[3,4].includes(pose.view)){
      if(!e.repeat)remember()
      move(clamp(handle()+(k==='w'?1:-1)*(e.shiftKey?.002:.036),-1,1))
    }else if(k==='f'&&pose.view===3)flip()
    else if(pose.view===3 && ['x','y','z','k'].includes(k))snap(k==='x'?'east':k==='y'?'south':k==='z'?'up':'oblique')
    else if(pose.view===3&&e.shiftKey&&k.startsWith('arrow')){
      if(!e.repeat)remember()
      if(pose.axis!=='oblique'){
        pose.az=pose.axis==='east'?90:0;pose.el=pose.axis==='up'?90:0
      }
      pose.axis='oblique'
      pose.az=clamp(pose.az+(k==='arrowleft'?-3:k==='arrowright'?3:0),-180,180)
      pose.el=clamp(pose.el+(k==='arrowdown'?-3:k==='arrowup'?3:0),-90,90)
      configure(false)
    }else if(k==='arrowleft'||k==='arrowright')controls.rotateLeft(k==='arrowleft'?.12:-.12)
    else if(k==='arrowup'||k==='arrowdown')controls.rotateUp(k==='arrowup'?.12:-.12)
    else if(k==='+'||k==='=')look(0,0,1/1.16)
    else if(k==='-')look(0,0,1.16)
    else return
    e.preventDefault()
  }
  addEventListener('resize',()=>{if(active)configure()})
  function show(){
    active=true
    $('#study').hidden=false
    field.focus({preventScroll:true})
    pose=initial();history.length=0
    undo.disabled=true
    details.setAttribute('aria-expanded','false')
    data.classList.remove('expanded')
    configure()
  }
  function hide(){
    active=false
    $('#study').hidden=true
    sections.dispose()
    sections=new Sections(lib,ship)
  }
  function report(){
    const wingArea=Object.entries(sections.stats.areas).reduce((sum,[label,n])=>
      sum+(label.startsWith('SM/wing')?n:0),0)
    return {shown,...pose,wingArea,wings:wings.report(camera),grids:grids.report(camera),distance:controls.getDistance(),area,mass,store,flow,offset,caps:sections.stats.caps,
      gap:objects.get('HS.1')!.position.distanceTo(objects.get('HS.2')!.position),
      eye:camera.position.toArray(),normal:direction().toArray()}
  }
  function look(dx:number,dy:number,zoom:number){
    studyLook(controls,dx,dy,zoom)
  }
  return {show,hide,draw,key,report,look}
}
export type Study=Awaited<ReturnType<typeof openStudy>>
