import './style.css'
import * as T from 'three/webgpu'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { buildEarth, geographic } from './earth'
import { loadAssembly, measure, vector } from './assembly'
import { Inspector } from './inspect'
import { loadSections, Sections } from './section'
import { createRenderer, file, fullscreen, low, problem, selector as $ } from './platform'

async function initialize() {
  const canvas=$<HTMLCanvasElement>('canvas')
  const {renderer,backend}=await createRenderer(canvas)
  const [model,rig,earth,data,fixture,refs,lib]=await Promise.all([
    loadAssembly(low),new GLTFLoader().loadAsync('/rig.glb'),buildEarth(low),
    file('/orbit.csv').then(r=>r.text()),file('/fixture.json').then(r=>r.json()),file('/sources.json').then(r=>r.json()),loadSections()
  ])
  const measured=measure(model)
  const sourceMap=Object.fromEntries(refs.map((r:{id:string})=>[r.id,r]))
  const samples=data.trim().split('\n').slice(1).map(row=>row.split(',').map(Number))
  const radius=fixture.reference_radius_m
  const path=samples.map(([,x,y,z])=>new T.Vector3(x,z,-y).divideScalar(radius))
  const trace=new T.Group()
  trace.add(earth.root)
  trace.add(new T.Line(new T.BufferGeometry().setFromPoints(path),new T.LineBasicMaterial({color:0xffaa66})))
  const marker=new T.Mesh(new T.SphereGeometry(.018,16,12),new T.MeshBasicMaterial({color:0xffb343}))
  trace.add(marker)
  const scene=new T.Scene()
  const camera=new T.PerspectiveCamera(35,innerWidth/innerHeight,.01,600)
  const controls=new OrbitControls(camera,canvas)
  controls.zoomSpeed=.85
  const lab=new Inspector(model,camera,controls,sourceMap,new Sections(lib,model.ship))
  const grid=new T.GridHelper(140,70,0x47647c,0x203749)
  grid.position.y=-8.66
  const hemi=new T.HemisphereLight(0xdbeaff,0xcaa27a,1.65)
  const sun=new T.DirectionalLight(0xffe7cd,2.37)
  sun.position.set(-14,20,25)
  const fill=new T.DirectionalLight(0x9bceff,1.37)
  fill.position.set(4,4,-10)
  if(!low){
    renderer.shadowMap.enabled=true
    renderer.shadowMap.type=T.PCFShadowMap
    sun.position.set(-35,70,55)
    sun.target.position.set(0,24,0)
    sun.castShadow=true
    sun.shadow.mapSize.set(2048,2048)
    Object.assign(sun.shadow.camera,{left:-32,right:32,bottom:-33,top:33,near:.1,far:160})
    sun.shadow.camera.updateProjectionMatrix()
    sun.shadow.normalBias=.018
    sun.shadow.bias=-.00005
    scene.add(sun.target)
  }
  scene.add(lab.group,grid,rig.scene,trace,hemi,sun,fill)
  const socket=new T.Object3D()
  const tip=new T.Mesh(new T.SphereGeometry(.085),new T.MeshBasicMaterial({color:0xf59a44}))
  const joint=rig.scene.getObjectByName('CALsocket')
  if(!joint)throw Error('Missing export socket')
  socket.position.copy(joint.getWorldPosition(new T.Vector3()))
  if(socket.position.distanceTo(new T.Vector3(1,3,-2))>1e-5) throw Error('Wrong calibration basis')
  const bearing=new T.Group()
  rig.scene.add(bearing)
  bearing.add(socket)
  socket.add(tip)
  const time=$<HTMLInputElement>('#time'),turn=$<HTMLInputElement>('#turn')
  let mode='assembly', playing=false, elapsed=0, idx=0
  time.max=String(path.length-1)
  const readouts=(pairs:[string,string][])=>pairs.map(([k,v])=>'<dt>'+k+'</dt><dd>'+v+'</dd>').join('')
  function rotate() {
    bearing.rotation.y=turn.valueAsNumber*Math.PI/180
    const [x,y,z]=vector(socket.getWorldPosition(new T.Vector3()))
    $('#coords').innerHTML=readouts([['Angle',turn.value+'°'],['East · North · Up',[x,-z,y].join(' / ')+' m']])
  }
  turn.oninput=rotate
  function sample(i:number) {
    idx=i
    time.value=String(i)
    marker.position.copy(path[i])
    const [s,x,y,z,vx,vy,vz,energy,peri]=samples[i]
    $('#readings').innerHTML=readouts([
      ['Altitude · sphere',((Math.hypot(x,y,z)-radius)/1000).toFixed(3)+' km'],
      ['Speed · inertial',Math.hypot(vx,vy,vz).toFixed(3)+' m/s'],
      ['Periapsis',(peri/1000).toFixed(3)+' km'],['Specific energy',(energy/1e6).toFixed(6)+' MJ/kg']])
    $('#stamp').textContent=s.toFixed(3)+' s'
  }
  function run(value:boolean) {
    playing=value
    $('#play').textContent=value?'Pause':'Play 100×'
  }
  function seek(i:number) {
    run(false)
    sample(i)
    elapsed=samples[i][0]
  }
  time.oninput=()=>seek(time.valueAsNumber)
  $('#quarter').onclick=()=>seek(samples.findIndex(row=>row[0]===fixture.expected.period_s/4))
  $('#play').onclick=()=>{
    if(idx===samples.length-1)seek(0)
    run(!playing)
  }
  function reset() {
    controls.target.set(0,0,0)
    camera.clearViewOffset()
    const mobile=innerWidth<=700
    if(mode==='orbit'){
      camera.position.copy(geographic(.33,1.30)).multiplyScalar(mobile?4.2/camera.aspect:4.63)
      if(mobile)camera.setViewOffset(innerWidth,innerHeight,0,-.08*innerHeight,innerWidth,innerHeight)
      if(!mobile)camera.setViewOffset(innerWidth,innerHeight,-innerWidth*.045,innerHeight*.045,innerWidth,innerHeight)
      controls.minDistance=1.15;controls.maxDistance=22
    }else if(mode==='scale'){
      camera.position.set(4,3,6).multiplyScalar(mobile?2.9:1.05)
      if(mobile)camera.setViewOffset(innerWidth,innerHeight,0,-.15*innerHeight,innerWidth,innerHeight)
      controls.target.set(0,1.6,0)
      controls.minDistance=.3;controls.maxDistance=30
      turn.value='0'
      rotate()
    }else {
      controls.minDistance=.36;controls.maxDistance=350
      lab.reset()
    }
    controls.update()
  }
  function show(next:string) {
    mode=next
    for(const b of document.querySelectorAll<HTMLElement>('[data-mode]'))b.setAttribute('aria-pressed',String(b.dataset.mode===mode))
    for(const name of ['assembly','scale','orbit'])$('#'+name).hidden=mode!==name
    lab.group.visible=mode==='assembly'
    rig.scene.visible=mode==='scale'
    trace.visible=mode==='orbit'
    grid.visible=mode==='scale'||(lab.group.visible&&lab.model.pad.visible)
    scene.background=new T.Color(trace.visible?0x030810:0x0c1926)
    $('.help').textContent=lab.group.visible?'Drag to orbit  ·  Scroll to zoom  ·  Select a part':'Drag to orbit  ·  Scroll to zoom'
    run(false)
    reset()
  }
  for(const el of document.querySelectorAll<HTMLElement>('[data-mode]'))el.onclick=()=>show(el.dataset.mode!)
  $('#home').onclick=reset
  $('#guide').onclick=()=>$<HTMLDialogElement>('#manual').showModal()
  $('#backend').textContent=backend
  $('#full').onclick=fullscreen
  if(!document.fullscreenEnabled)$('#full').hidden=true
  let tap:T.Vector2|undefined
  canvas.addEventListener('pointerdown',e=>{
    tap=e.isPrimary&&e.button===0?new T.Vector2(e.clientX,e.clientY):undefined
  })
  canvas.addEventListener('pointercancel',()=>tap=undefined)
  canvas.addEventListener('pointerup',e=>{
    if(mode!=='assembly'||!tap||tap.distanceTo(new T.Vector2(e.clientX,e.clientY))>4)return
    const r=canvas.getBoundingClientRect()
    if(r.width&&r.height)lab.pick(new T.Vector2(2*(tap.x-r.x)/r.width-1,1-2*(tap.y-r.y)/r.height))
    tap=undefined
  })
  canvas.addEventListener('keydown',e=>{
    switch(e.key){
      case 'ArrowLeft':controls.rotateLeft(.15);break
      case 'ArrowRight':controls.rotateLeft(-.15);break
      case 'ArrowUp':controls.rotateUp(.12);break
      case 'ArrowDown':controls.rotateUp(-.12);break
      case '+':case '=':controls.dollyIn(1.18);break
      case '-':controls.dollyOut(1.18);break
      case 'Home':reset();break
      case 'f':fullscreen();break
      default:return
    }
    controls.update()
    e.preventDefault()
  })
  addEventListener('resize',()=>{
    camera.aspect=innerWidth/innerHeight
    camera.updateProjectionMatrix()
    if(mode==='assembly')lab.frame()
    else reset()
  })
  function render(ms:number) {
    if(playing) {
      elapsed+=ms*.1
      let i=idx
      while(i<samples.length-1 && samples[i+1][0]<=elapsed)i++
      if(i!==idx)sample(i)
      if(i===samples.length-1)run(false)
    }
    grid.visible=mode==='scale'||(lab.group.visible&&lab.model.pad.visible)
    grid.position.y=mode==='scale'?0:-4.25
    controls.update()
    // Give thin material layers useful depth precision on a whole-vehicle shot.
    const near=mode==='orbit'?.005:Math.max(.012,Math.min(9,controls.getDistance()*.034))
    if(Math.abs(camera.near-near)>1e-5){
      camera.near=near
      camera.updateProjectionMatrix()
    }
    renderer.render(scene,camera)
  }
  show('assembly')
  seek(0)
  render(0)
  $('#loading').hidden=true
  $('#lab').hidden=false
  window.render_game_to_text=()=>JSON.stringify({
    mode,backend,measured,internal:[canvas.width,canvas.height],eye:vector(camera.position),basis:'east up south (m)',
    selected:lab.selected,view:lab.view.value,spread:lab.spread,
    plane:{axis:lab.axis.value,constant:lab.plane.constant,side:lab.side,normal:vector(lab.plane.normal)},section:lab.sections.stats,
    visible:model.ship.children.filter(c=>c.visible).map(c=>c.userData.part),
    socket:vector(socket.getWorldPosition(new T.Vector3())),playing,time:samples[idx][0],
    position:samples[idx].slice(1,4),frame:'recorded test, inertial XYZ (m)'
  })
  let last=performance.now()
  window.advanceTime=ms=>{render(ms);last=performance.now()}
  document.addEventListener('visibilitychange',()=>{if(document.hidden)run(false);last=performance.now()})
  renderer.setAnimationLoop(now=>{render(Math.max(now-last,0));last=now})
}
initialize().catch(problem)
