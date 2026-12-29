import './studio.css'
import {selector as $} from '../platform'
import {openWorld} from '../world'
import type {Pilot} from '../pilot'
import {screen,icon} from './screen'
import {compose,fly,mode,preset,wrap} from './lens'
import {rail} from './rail'
import {rehearsal,reopen} from './replay'
import {clamp,keyed,library,mounts,onAir,saveProject,tickHz,upsert,type Lens,type Mount,type Project,type Target} from './project'

const input=(name:string)=>$<HTMLInputElement>('#film'+name)
const select=(name:string)=>$<HTMLSelectElement>('#film'+name)
const button=(name:string)=>$<HTMLButtonElement>('#film'+name)
const download=(blob:Blob,name:string)=>{
  const url=URL.createObjectURL(blob),link=document.createElement('a')
  link.download=name
  link.href=url
  link.click()
  setTimeout(()=>URL.revokeObjectURL(url),30000)
}

export async function openStudio(canvas:HTMLCanvasElement,pilot:Pilot){
  const loading=$('#loading')
  loading.textContent='Preparing the launch recording…'
  const [world,first]=await Promise.all([openWorld(canvas),rehearsal(pilot)])
  await world.enter()
  const root=screen(canvas)
  const shell=$('#filmStage'),message=$('#filmStatus')
  let replay=first,project=replay.project,frame=replay.frame
  let lens=keyed(onAir(project),project.tick)
  let draft=false,playing=false,opening=false,seeking=false,desired=project.tick
  let presented='',origin=0,start=0
  const timeline=rail(jump)
  const panel=$<HTMLDialogElement>('#filmLibraryPanel')
  const rate=select('Rate')
  const title=input('Title')
  const status=(text:string,error=false)=>{
    message.textContent=text
    message.dataset.error=String(error)
  }
  const report=(e:unknown)=>{
    pause()
    status(e instanceof Error?e.message:String(e),true)
  }
  const dirty=()=>{
    if(root.dataset.saved!=='false'||message.dataset.error==='true')status('Unsaved')
    root.dataset.saved='false'
  }
  const track=()=>onAir(project)
  const atKey=()=>track().keys.find(k=>k.tick===project.tick)
  function controls(){
    const set=(name:string,x:number)=>{
      const el=input(name)
      if(document.activeElement!==el)el.value=String(+x.toFixed(3))
    }
    select('Mount').value=lens.mount
    select('Target').value=lens.target
    for(const k of ['focal','pan','tilt','roll'] as const)set(k[0].toUpperCase()+k.slice(1),lens[k])
    ;['East','North','Height'].forEach((s,i)=>set(s,lens.pos[i]))
    $('#filmPosition').hidden=lens.mount!=='free'
    const guide=lens.mount==='free'?'Drag to aim. W A S D to fly, R F to rise or descend.':'Drag to aim. Scroll or pinch to change the lens.'
    $('#filmGuide').textContent=draft?'Add a key to keep this framing when you scrub.':guide
    $('#keyPose span').textContent=atKey()?'Update key':'Add key'
    button('Drop').disabled=!atKey()
    $('#filmGlass').textContent=mounts[lens.mount]+'  ·  '+(+lens.focal.toFixed(1))+' mm'
    $('#filmActive').textContent=track().name
    $('#filmStats').textContent=canvas.width+' × '+canvas.height+'   /   '+world.backend
  }
  function draw(){
    const camera=mode(lens.mount)
    if(world.cameras.mode!==camera)world.set(camera)
    world.draw(frame.state,false,frame.state.world)
    if(world.cameras.mode!==camera)status('This mount is unavailable. Showing the chase camera.',true)
    presented=frame.state.tick
  }
  function refresh(){
    draw()
    timeline.update()
    controls()
  }
  function resize(){
    const aspect=project.frame.width/project.frame.height
    const width=Math.min(shell.clientWidth,shell.clientHeight*aspect)
    if(width<1)return
    canvas.style.width=width+'px'
    canvas.style.height=width/aspect+'px'
    world.cameras.receiverAspect=aspect
    world.resize()
    timeline.rebuild()
    refresh()
  }
  function edit(){
    pause()
    if(!track().keys.length)track().pose=structuredClone(lens)
    draft=!!track().keys.length
    dirty()
    draw()
    controls()
  }
  world.cameras.composition={
    frame:(f,c)=>compose(f,c,lens,project.frame.sensor),
    move:(x,y)=>{
      const perPixel=world.cameras.camera.fov/canvas.clientHeight
      lens.pan=wrap(lens.pan+x*perPixel)
      lens.tilt=clamp(lens.tilt+y*perPixel,-90,90)
      edit()
    },
    magnify:ratio=>{
      lens.focal=clamp(lens.focal/ratio,8,5000)
      edit()
    }
  }
  function addKey(){
    pause()
    upsert(track().keys,{...structuredClone(lens),tick:project.tick,curve:atKey()?.curve??'linear'})
    draft=false
    dirty()
    timeline.rebuild()
    controls()
  }
  $('#keyPose').onclick=addKey
  button('Drop').onclick=()=>{
    pause()
    const t=track()
    t.keys=t.keys.filter(k=>k.tick!==project.tick)
    if(!t.keys.length)t.pose=structuredClone(lens)
    lens=keyed(t,project.tick)
    draft=false
    dirty()
    timeline.rebuild()
    refresh()
  }
  select('Mount').onchange=()=>{
    lens=preset(select('Mount').value as Mount,frame.state)
    edit()
  }
  button('Reset').onclick=()=>{lens=preset(lens.mount,frame.state);edit()}
  select('Target').onchange=()=>{lens.target=select('Target').value as Target;edit()}
  function bind(name:string,action:(v:number)=>void){
    const el=input(name)
    el.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();el.blur()}}
    el.onchange=()=>{
      if(Number.isFinite(el.valueAsNumber)){
        action(clamp(el.valueAsNumber,Number(el.min),Number(el.max)))
        edit()
      }else controls()
    }
  }
  for(const k of ['focal','pan','tilt','roll'] as const)bind(k[0].toUpperCase()+k.slice(1),v=>lens[k]=v)
  ;['East','North','Height'].forEach((s,i)=>bind(s,v=>lens.pos[i]=v))
  canvas.addEventListener('keydown',event=>{
    if(event.ctrlKey||event.altKey||event.metaKey)return
    if(fly(lens,event.key.toLowerCase(),world,frame.state,event.shiftKey?8:1)){
      event.preventDefault()
      edit()
    }
  })
  function pause(){
    if(!playing)return
    playing=false
    button('Play').innerHTML=icon('play')
    button('Play').setAttribute('aria-label','Play')
  }
  async function seek(){
    if(seeking||opening)return
    seeking=true
    root.dataset.seeking='true'
    try{
      while(project.tick!==desired){
        const target=desired
        const next=await replay.seek(target)
        if(target!==desired)continue
        frame=next
        project.tick=target
        lens=keyed(track(),target)
        draft=false
        dirty()
        refresh()
      }
    }catch(e){desired=project.tick;report(e)}
    finally{seeking=false;root.dataset.seeking='false'}
  }
  function jump(tick:number){
    pause()
    if(opening)return
    desired=clamp(Math.round(tick),0,project.source.end)
    void seek()
  }
  function animate(now:number){
    if(!playing)return
    if(!seeking){
      desired=Math.min(project.source.end,start+Math.floor(Math.max(0,now-origin)*tickHz*Number(rate.value)/1000))
      if(desired!==project.tick)void seek()
      if(desired===project.source.end)pause()
    }
    if(playing)requestAnimationFrame(animate)
  }
  function play(){
    if(playing){pause();return}
    if(opening||seeking)return
    start=project.tick===project.source.end?0:project.tick
    origin=performance.now()
    playing=true
    button('Play').innerHTML=icon('pause')
    button('Play').setAttribute('aria-label','Pause')
    requestAnimationFrame(animate)
  }
  button('Play').onclick=play
  rate.onchange=()=>{start=project.tick;origin=performance.now()}
  button('Next').onclick=()=>jump(desired+1)
  button('Prev').onclick=()=>jump(desired-1)
  addEventListener('keydown',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey||panel.open||e.defaultPrevented)return
    if((e.target as Element)?.closest('input,select,button,a'))return
    if(e.key===' '){if(!e.repeat)play()}
    else if(e.key===','||e.key==='.')jump(desired+(e.key===','?-1:1))
    else if(e.key.toLowerCase()==='k'){if(!e.repeat)addKey()}
    else return
    e.preventDefault()
  })
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
  function save(copy=false){
    pause()
    if(opening||seeking){status('Wait for the frame to settle.');return}
    try{
      if(draft)addKey()
      const next=copy?{...project,saved:0,id:crypto.randomUUID(),name:project.name.slice(0,57)+' · Copy'}:project
      saveProject(next)
      if(copy){
        Object.assign(project,next)
        title.value=project.name
      }
      root.dataset.saved='true'
      status('Saved locally')
    }catch(e){report(e)}
  }
  title.oninput=()=>{project.name=title.value.trim();dirty()}
  title.onchange=()=>{project.name=project.name||'Untitled film';title.value=project.name}
  button('Save').onclick=()=>save()
  button('Copy').onclick=()=>{panel.close();save(true)}
  button('Close').onclick=()=>panel.close()
  async function open(next:Project){
    if(opening||seeking)return
    opening=true
    panel.close()
    status('Opening…')
    try{
      const loaded=await reopen(next)
      const prior=replay
      replay=loaded
      frame=loaded.frame
      project=next
      desired=next.tick
      title.value=project.name
      lens=keyed(track(),project.tick)
      draft=false
      timeline.load(replay)
      resize()
      prior.close()
      root.dataset.saved='true'
      status('Saved locally')
    }catch(e){report(e)}
    finally{opening=false}
  }
  button('Library').onclick=()=>{
    pause()
    try{
      const {projects,unreadable}=library()
      const list=$('#filmProjects')
      list.replaceChildren()
      if(!projects.length)list.textContent='No saved films here yet.'
      for(const p of projects){
        const row=document.createElement('button')
        row.textContent=p.name+' · Tick '+p.tick
        row.dataset.open=p.id
        row.onclick=()=>void open(p)
        list.append(row)
      }
      if(unreadable)list.append('Unreadable films kept in storage · '+unreadable)
      panel.showModal()
    }catch(e){report(e)}
  }
  button('Still').onclick=()=>{
    pause()
    if(seeking||opening){status('Wait for the frame to settle.');return}
    const id=String(project.tick).padStart(8,'0')
    draw()
    canvas.toBlob(blob=>{
      if(!blob){status('Could not read this frame.',true);return}
      download(blob,'Sitara-'+id+'.png')
      status('PNG ready')
    },'image/png')
  }
  title.value=project.name
  timeline.load(replay)
  resize()
  new ResizeObserver(resize).observe(shell)
  window.render_game_to_text=()=>JSON.stringify({
    mode:'film',backend:world.backend,state:frame.state,events:frame.events,presented,
    eye:world.cameras.camera.position.toArray(),optics:world.cameras.optics(),plume:world.plume(),
    film:{...lens,keys:track().keys,tick:project.tick,playing,seeking,draft,camera:track().id,source:project.source}
  })
  window.advanceTime=async ms=>{pause();desired=clamp(project.tick+Math.round(ms*tickHz/1000),0,project.source.end);await seek()}
  addEventListener('pagehide',e=>{pause();if(!e.persisted)replay.close()})
  document.title='Sitara · Director'
  loading.hidden=true
}
