import './studio.css'
import {low,options,selector as $} from '../platform'
import {openWorld} from '../world'
import type {Pilot,Snapshot} from '../pilot'
import {exportPanel} from './output/panel'
import {screen,icon} from './screen'
import {Frame} from '../coordinates'
import {peninsula} from './overflight'
import {surface} from './surface'
import {screeningPlan} from './prepare'
import {screening} from './screening'
import {workView} from './ground'
import {available,compose,contextMount,crewShot,fly,preset,selectCamera,wrap} from './lens'
import {rail} from './rail'
import {rehearsal,reopen,type Take} from './replay'
import {label} from '../telemetry'
import {scenes as catalog} from './scenes'
import {picker,type Draft} from './picker'
import {variants} from './branch-panel'
import {shots} from './shots'
import {clamp,decodeProject,library,mounts,saveNewFilms,saveProject,tickHz,type Lens,type Mount,type Project,type Target} from './project'
import {Edit} from './edit'
import {sequence,button,input,select} from './sequence'
import {timeMap} from './time-map'
import type {Program} from './reel'
import {reelPanel} from './reel-panel'
import {listen} from './listen'
import {lookOf,looks} from './grade'
import {opticalPass} from './optics'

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
  // Resolve trusted scene IDs only. A link never selects a local save or
  // plays automatically. Long exercises keep a cancellable launch fallback.
  const scene=catalog.find(([id])=>id===options.get('film'))
  const seconds=Number(options.get('preroll'))
  const steps=Math.round(seconds*tickHz)
  const lead=scene&&Number.isSafeInteger(steps)&&steps>0?steps:0
  const short=scene?.[0]==='launch'||scene?.[0]==='stage'
  const [world,first]=await Promise.all([
    openWorld(canvas,pilot),rehearsal(pilot,scene?.[0]==='stage'?scene:undefined,short?lead:0)
  ])
  await world.enter()
  const root=screen(canvas)
  const optics=opticalPass(world.renderer,world.cameras.camera,low)
  let distance=0,rendering=false
  let shot:Lens|undefined
  let lost=false
  const onDeviceLost=world.renderer.onDeviceLost.bind(world.renderer)
  world.renderer.onDeviceLost=info=>{lost=true;onDeviceLost(info)}
  canvas.addEventListener('webglcontextlost',()=>{lost=true})
  const requireDevice=()=>{
    if(lost)throw Error('Graphics device lost. Reopen the film and resume the render.')
  }
  const shell=$('#filmStage'),message=$('#filmStatus')
  let replay=first,project=replay.project,frame=replay.frame
  let edit=new Edit(project),clock=timeMap(project)
  let playing=false,opening=false,seeking=false,desired=project.tick
  let presented='',origin=0,start=0
  let deviceOrigin:number|undefined
  let rolling:{reel:Program;index:number;cuing:boolean}|undefined
  let playbackFrame=0
  const timeline=rail(jump,()=>edit)
  const editor=sequence({edit:()=>edit,stamp:timeline.stamp,change,review,
    newCamera:duplicate=>change(e=>{
      const mounts:Mount[]=['free','range','onboard','left','chase']
      const mount=contextMount(frame.state)??mounts[project.cameras.length%mounts.length]
      e.add(preset(mount,frame.state),duplicate)
      $('#filmInspector').scrollTop=0
    })
  })
  shots({edit:()=>edit,change,pause,events:()=>replay.events,state:()=>frame.state})
  const panel=$<HTMLDialogElement>('#filmLibraryPanel')
  const rate=select('Rate')
  const title=input('Title')
  const status=(text:string,error=false)=>{
    message.textContent=text
    message.dataset.error=String(error)
  }
  const viewing=screening(root,canvas,{
    allowed:()=>!rendering&&!opening,playing:()=>playing,play,pause
  })
  const audio=listen({world,edit:()=>edit,pause,change,notice:status})
  const report=(e:unknown)=>{
    pause()
    status(e instanceof Error?e.message:String(e),true)
  }
  const dirty=()=>{
    if(root.dataset.saved!=='false'||message.dataset.error==='true')status('Unsaved')
    root.dataset.saved='false'
  }
  function controls(){
    const {track,lens,draft,key}=edit
    editor.update()
    const set=(name:string,x:number)=>{
      const el=input(name)
      if(document.activeElement!==el)el.value=String(+x.toFixed(3))
    }
    const mount=select('Mount')
    const label=(m:Mount)=>workView(m,frame.state)?.label??mounts[m]
    for(const opt of mount.options){
      const m=opt.value as Mount
      opt.disabled=!available(m,frame.state)
      const text=label(m)
      if(opt.textContent!==text)opt.textContent=text
    }
    mount.value=lens.mount
    select('Target').disabled=!!crewShot(frame.state)
    select('Target').value=lens.target
    $('#filmSurface').hidden=lens.target!=='surface'||!!crewShot(frame.state)
    if(lens.target==='surface'){
      input('Level').checked=!!lens.level
      set('Latitude',lens.latitude??peninsula.latitude)
      set('Longitude',lens.longitude??peninsula.longitude)
      const fix=surface(new Frame(frame.state),lens,world.cameras.camera.position)
      const info=$('#filmGroundInfo')
      info.dataset.hidden=String(fix.hidden)
      info.textContent=(fix.hidden?'Below horizon':(fix.range/1000).toFixed(1)+' km')+
        ' · Sun '+fix.day.toFixed(1)+'°'
    }
    for(const k of ['focal','pan','tilt','roll'] as const)set(k[0].toUpperCase()+k.slice(1),lens[k])
    ;['East','North','Height'].forEach((s,i)=>set(s,lens.pos[i]))
    select('Sensor').value=String(project.frame.sensor)
    set('Exposure',lens.exposure??0)
    set('Warmth',lens.warmth??0)
    set('Saturation',lens.saturation??100)
    set('Contrast',lens.contrast??100)
    const choice=select('GradePreset'),bypass=lens.gradeMix===0
    choice.value=lookOf(lens)
    $('#filmLookNote').textContent=bypass?'Bypassed':choice.selectedOptions[0]?.textContent??''
    button('GradeToggle').textContent=bypass?'Restore grade':'Bypass grade'
    button('GradeToggle').disabled=choice.value==='neutral'&&!bypass
    button('GradeToggle').setAttribute('aria-pressed',String(bypass))
    set('Focus',lens.focus)
    input('Focus').disabled=!lens.iris
    select('Iris').value=String(lens.iris)
    $('#filmIrisNote').textContent=lens.iris?'ƒ/'+(+lens.iris.toFixed(1)):'Deep'
    $('#filmPlane').textContent=lens.iris?'Focused at '+distance.toLocaleString('en',{maximumFractionDigits:2})+' m · 0 follows the subject.':'Choose an aperture to pull focus.'
    const wet=lens.mount==='swimmer'
    const position=$('#filmPosition')
    position.hidden=lens.mount!=='free'&&!wet
    if(!position.hidden&&position.dataset.mount!==lens.mount){
      position.dataset.mount=lens.mount
      const labels=wet?['Side','Ahead','Above']:['Rail E','Rail N','Height']
      position.querySelectorAll('.film-field-name').forEach((label,i)=>label.textContent=labels[i])
    }
    button('SwitchSide').hidden=!wet
    const crossing=wet&&!draft&&edit.crossesSwimmer
    $('#filmGuide').dataset.crossing=String(crossing)
    const guide=crossing?'The camera crosses the swimmer’s line. Match Side signs or choose Hold on the preceding key to avoid passing through the capsule.':
      wet?'Offsets in metres. Ahead points toward the capsule. Keep Side signs alike for a continuous shot.':
      lens.mount==='free'?'Drag to aim. W A S D to fly, R F to rise or descend.':'Drag to aim. Scroll or pinch to change the lens.'
    $('#filmGuide').textContent=draft?'Add a key to keep this framing when you scrub.':guide
    $('#keyPose span').textContent=key?'Update key':'Add key'
    button('Drop').disabled=!key
    $('#filmGlass').textContent=label(lens.mount)+'  ·  '+(+lens.focal.toFixed(1))+' mm'
    $('#filmActive').textContent=(rolling?'Reel · ':edit.preview?'Preview · ':'')+track.name
    $('#filmActive').dataset.preview=String(!!edit.preview)
    $('#filmStats').textContent=canvas.width+' × '+canvas.height+'   /   '+world.backend
  }
  function expose(lens:Lens,draw:()=>void){
    const renderer=world.renderer,before=renderer.toneMappingExposure
    renderer.toneMappingExposure=2**(lens.exposure??0)
    try{draw()}finally{renderer.toneMappingExposure=before}
  }
  function resolve(lens:Lens,draw:()=>void){
    optics.grade(lens)
    expose(lens,draw)
  }
  function paint(state:Snapshot,lens:Lens,preparing=false){
    if(rendering)requireDevice()
    if(!available(lens.mount,state)){
      if(rendering||preparing)throw Error('Missing '+mounts[lens.mount]+' at tick '+state.tick+'. Check the cut.')
      if(rolling)pause()
      const fallback=contextMount(state)??'chase'
      status('Mount unavailable · Showing '+mounts[fallback],true)
      lens=preset(fallback,state)
    }
    const camera=selectCamera(world,lens.mount)
    shot=lens
    try{expose(lens,()=>world.draw(state,false,state.world))}
    finally{shot=undefined}
    if(world.cameras.mode!==camera){
      if(rendering||preparing)throw Error('Requested mount is unavailable at tick '+state.tick+'. Check the cut.')
      if(rolling)pause()
      status('This mount is unavailable. Showing the chase camera.',true)
    }
  }
  function draw(){
    if(rendering)return
    paint(frame.state,edit.lens)
    presented=frame.state.tick
    audio.send(frame.state,playing&&!rolling?.cuing?edit.speed.rate*Number(rate.value):0)
  }
  function refresh(){
    draw()
    if(viewing.active())return
    timeline.update()
    controls()
  }
  function guides(){
    const node=$('#filmMarks')
    const format=select('Guides').value
    const w=canvas.clientWidth,h=canvas.clientHeight
    node.hidden=format==='off'
    node.style.width=w+'px'
    node.style.height=h+'px'
    node.dataset.guide=format
    node.style.setProperty('--scope-x',Math.max(0,(w-h*2.39)/2)+'px')
    node.style.setProperty('--scope-y',Math.max(0,(h-w/2.39)/2)+'px')
  }
  select('Guides').onchange=guides
  function resize(){
    if(rendering)return
    const aspect=project.frame.width/project.frame.height
    const width=Math.min(shell.clientWidth,shell.clientHeight*aspect)
    if(width<1)return
    canvas.style.width=width+'px'
    canvas.style.height=width/aspect+'px'
    world.cameras.receiverAspect=aspect
    world.resize()
    guides()
    timeline.rebuild()
    // Entering the screening changes layout while the worker can still
    // be seeking. cueClip will draw the selected camera with its own tick.
    // Drawing now could combine a launch lens with the previous orbit.
    if(!rolling?.cuing)refresh()
  }
  function rebuild(){
    clock=timeMap(project)
    timeline.rebuild()
    editor.rebuild()
    const n=project.reel?.length??0
    $('#filmReelCount').textContent=n?n+(n===1?' clip':' clips'):''
    if(document.activeElement!==title)title.value=project.name
  }
  function review(id:number|null,tick?:number,locked=false){
    pause()
    if(opening||seeking)return
    edit.watch(id,locked)
    rebuild()
    if(tick!==undefined&&tick!==project.tick)jump(tick)
    else refresh()
  }
  function change(work:(e:Edit)=>void){
    pause()
    if(opening||seeking){status('Wait for the frame to settle.');return}
    try{
      work(edit)
      dirty()
      rebuild()
      if(String(edit.tick)!==presented){
        desired=edit.tick
        void seek(true)
      }else refresh()
    }catch(e){report(e)}
  }
  function aim(work:(l:Lens)=>void,group=''){
    pause()
    if(opening||seeking)return
    const next=structuredClone(edit.lens)
    work(next)
    edit.aim(next,group)
    dirty()
    draw()
    controls()
  }
  world.cameras.composition={
    frame:(f,c,d)=>{distance=compose(f,c,shot??edit.lens,project.frame.sensor,d)},
    finish:(draw,contact)=>optics(draw,shot??edit.lens,project.frame.sensor,distance,contact),
    move:(x,y)=>aim(l=>{
      const perPixel=world.cameras.camera.fov/canvas.clientHeight
      l.pan=wrap(l.pan+x*perPixel)
      l.tilt=clamp(l.tilt+y*perPixel,-90,90)
    },'drag'),
    magnify:ratio=>aim(l=>l.focal=clamp(l.focal/ratio,8,5000),'zoom')
  }
  const addKey=()=>change(e=>e.addKey())
  $('#keyPose').onclick=addKey
  button('SwitchSide').onclick=()=>change(e=>e.switchSide())
  button('Drop').onclick=()=>change(e=>e.dropKey())
  button('Undo').onclick=()=>change(e=>e.undo())
  button('Redo').onclick=()=>change(e=>e.undo(true))
  select('Mount').onchange=()=>change(e=>e.aim(preset(select('Mount').value as Mount,frame.state)))
  button('Reset').onclick=()=>change(e=>e.aim(preset(e.lens.mount,frame.state)))
  select('Target').onchange=()=>aim(l=>l.target=select('Target').value as Target)
  function bind(name:string,action:(l:Lens,v:number)=>void){
    const el=input(name)
    el.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();el.blur()}}
    el.onchange=()=>{
      if(Number.isFinite(el.valueAsNumber)){
        const n=clamp(el.valueAsNumber,Number(el.min),Number(el.max))
        el.value=String(n)
        aim(l=>action(l,n))
      }else controls()
    }
  }
  for(const k of ['focal','pan','tilt','roll'] as const)bind(k[0].toUpperCase()+k.slice(1),(l,v)=>l[k]=v)
  ;['East','North','Height'].forEach((s,i)=>bind(s,(l,v)=>l.pos[i]=v))
  input('Level').onchange=()=>aim(l=>l.level=input('Level').checked)
  bind('Latitude',(l,v)=>l.latitude=v)
  bind('Longitude',(l,v)=>l.longitude=v)
  select('Sensor').onchange=()=>change(e=>{e.remember();project.frame.sensor=Number(select('Sensor').value)})
  select('Iris').onchange=()=>aim(l=>l.iris=Number(select('Iris').value))
  bind('Focus',(l,v)=>l.focus=v)
  bind('Exposure',(l,v)=>l.exposure=v)
  for(const key of ['warmth','saturation','contrast'] as const)
    bind(key[0].toUpperCase()+key.slice(1),(l,v)=>{l[key]=v;l.gradeMix=100})
  button('GradeToggle').onclick=()=>aim(l=>l.gradeMix=l.gradeMix===0?100:0)
  select('GradePreset').onchange=()=>{
    const value=select('GradePreset').value
    if(Object.hasOwn(looks,value))aim(l=>Object.assign(l,looks[value as keyof typeof looks],{gradeMix:100}))
  }
  canvas.addEventListener('keydown',event=>{
    if(event.ctrlKey||event.altKey||event.metaKey)return
    const next=structuredClone(edit.lens)
    if(fly(next,event.key.toLowerCase(),world,frame.state,event.shiftKey?8:1)){
      event.preventDefault()
      aim(l=>l.pos=next.pos,'fly')
    }
  })
  function pause(){
    const cuing=root.dataset.clean==='cue'
    viewing.leave()
    if(!playing)return
    playing=false
    cancelAnimationFrame(playbackFrame)
    if(rolling){
      rolling=undefined
      $('#filmActive').textContent=(edit.preview?'Preview · ':'')+edit.track.name
      status(root.dataset.saved==='true'?'Saved locally':'Unsaved')
    }
    if(cuing)refresh()
    audio.send(frame.state,0)
    button('Play').innerHTML=icon('play')
    button('Play').setAttribute('aria-label','Play')
  }
  async function seek(preserve=false){
    if(seeking||opening)return
    seeking=true
    root.dataset.seeking='true'
    try{
      while(Number(presented)!==desired){
        const target=desired
        const next=await replay.seek(target)
        if(target!==desired)continue
        frame=next
        const id=edit.track.id
        if(!preserve||edit.tick!==target)edit.seek(target)
        if(id!==edit.track.id)timeline.rebuild()
        preserve=false
        dirty()
        refresh()
        // The ignition shader can finish several frames after its requested
        // time. The first acoustic pulse starts at presentation, so anchor
        // the following shots to that same instant instead of catching up.
        if(playing&&frame.state.releaseTick===frame.state.tick)restartClock()
      }
    }catch(e){edit.seek(Number(presented));desired=edit.tick;rebuild();report(e)}
    finally{seeking=false;root.dataset.seeking='false'}
  }
  function jump(tick:number){
    pause()
    if(opening)return
    desired=clamp(Math.round(tick),0,project.source.end)
    void seek()
  }
  function restartClock(){
    start=project.tick===project.source.end?0:clock.seconds(project.tick)
    origin=performance.now()
    deviceOrigin=audio.seconds()
  }
  // A discontinuity in a reel can span hours of simulation. Stay silent
  // until the first pose has settled and start this shot's clock there.
  async function cueClip(index:number){
    const run=rolling!
    run.cuing=true
    audio.send(frame.state,0)
    run.index=index
    const span=run.reel.spans[index]
    edit.watch(span.camera??null,true)
    timeline.rebuild()
    desired=span.start
    if(project.tick===desired)refresh()
    else await seek()
    if(rolling!==run||!playing)return
    status('Clip '+(index+1)+' / '+run.reel.spans.length)
    restartClock()
    run.cuing=false
    viewing.ready()
    audio.send(frame.state,edit.speed.rate*Number(rate.value))
  }
  function animate(now:number){
    if(!playing)return
    if(!seeking&&!rolling?.cuing){
      // A device can consume samples at a different pace from rAF.
      // Follow rendered audio time after the worklet starts. Rebase on
      // the last displayed tick if the browser suspends or resumes it.
      const device=audio.seconds()
      if((deviceOrigin===undefined)!==(device===undefined))restartClock()
      const elapsed=device!==undefined&&deviceOrigin!==undefined?device-deviceOrigin:(now-origin)/1000
      desired=Math.floor(clock.source(start+Math.max(0,elapsed)*Number(rate.value)))
      const span=rolling?.reel.spans[rolling.index]
      if(span)desired=Math.min(desired,span.end)
      // Never step over a switch on a late preview frame. The first
      // ignition packet starts the audio clock at the solved event.
      if(desired>project.tick+1){
        for(const marks of [replay.events,span?.camera?[]:project.cuts,project.speeds]){
          const marker=marks.find(k=>Number(k.tick)>project.tick&&Number(k.tick)<desired)
          if(marker)desired=Number(marker.tick)
        }
      }
      if(rolling&&span&&desired===span.end){
        if(project.tick!==span.end-1){desired=span.end-1;void seek()}
        else if(rolling.index+1<rolling.reel.spans.length)void cueClip(rolling.index+1)
        else{desired=project.tick;pause();status('Reel ended')}
      }else{
        if(desired!==project.tick)void seek()
        if(desired===project.source.end)pause()
      }
    }
    if(playing)playbackFrame=requestAnimationFrame(animate)
  }
  // One bounded plan per take. The worker can move during preparation,
  // but the visible frame, edit, project time and listener stay untouched.
  const prepared=new WeakMap<typeof replay,string>()
  async function startScreening(run:NonNullable<typeof rolling>,clean:boolean){
    try{
      if(clean){
        const plan=screeningPlan(project,run.reel,replay.events)
        const key=JSON.stringify(plan)
        if(prepared.get(replay)!==key){
          audio.send(frame.state,0)
          viewing.progress(0,plan.length)
          for(const [i,{tick,lens}] of plan.entries()){
            await new Promise(requestAnimationFrame)
            if(rolling!==run)return
            const {state}=await replay.seek(tick)
            if(rolling!==run)return
            paint(state,lens,true)
            viewing.progress(i+1,plan.length)
          }
          prepared.set(replay,key)
        }
      }
      edit.watch(null)
      rebuild()
      await cueClip(0)
    }catch(e){if(rolling===run)report(e)}
  }
  function play(reel?:Program,clean=false){
    if(playing){pause();return}
    if(opening||seeking)return
    restartClock()
    playing=true
    audio.enable()
    if(reel){
      rolling={reel,index:0,cuing:true}
      if(clean)viewing.enter(true)
      else button('Play').focus({preventScroll:true})
      void startScreening(rolling,clean)
    }else audio.send(frame.state,edit.speed.rate*Number(rate.value))
    button('Play').innerHTML=icon('pause')
    button('Play').setAttribute('aria-label','Pause')
    playbackFrame=requestAnimationFrame(animate)
  }
  button('Play').onclick=()=>play()
  const openReel=reelPanel({edit:()=>edit,frame:()=>frame.state,events:()=>replay.events,ready:()=>!opening&&!seeking&&!rendering,
    pause,change,warn:text=>status(text,true),stamp:timeline.stamp,review,play})
  rate.onchange=restartClock
  button('Next').onclick=()=>jump(desired+1)
  button('Prev').onclick=()=>jump(desired-1)
  addEventListener('keydown',e=>{
    if(document.querySelector('#filmEditor dialog[open]')||e.defaultPrevented||e.altKey)return
    if(viewing.keyboard(e)||viewing.active())return
    if(e.metaKey||e.ctrlKey){
      if((e.target as Element)?.closest('input,textarea'))return
      const key=e.key.toLowerCase()
      if(key==='z'||key==='y'){
        e.preventDefault()
        button(key==='y'||e.shiftKey?'Redo':'Undo').click()
      }
      if(key==='s'){e.preventDefault();save()}
      return
    }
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
      if(edit.draft)addKey()
      project.preview=edit.preview
      const next=copy?{...project,saved:0,id:crypto.randomUUID(),name:project.name.slice(0,57)+' · Copy'}:project
      saveProject(next)
      if(copy){
        Object.assign(project,next)
        title.value=project.name
      }
      edit.separate()
      root.dataset.saved='true'
      status('Saved locally')
    }catch(e){report(e)}
  }
  title.oninput=()=>{edit.remember('title');project.name=title.value.trim();dirty();editor.update()}
  title.onchange=()=>{project.name=project.name||'Untitled film';title.value=project.name}
  button('Save').onclick=()=>save()
  button('Copy').onclick=()=>{panel.close();save(true)}
  button('Close').onclick=()=>panel.close()
  const file=input('File')
  button('Import').onclick=()=>file.click()
  button('Download').onclick=()=>{
    panel.close()
    try{
      if(edit.draft)addKey()
      const contents=JSON.stringify({...project,preview:edit.preview})
      decodeProject(contents)
      const safe=project.name.replace(/[^A-Za-z0-9_-]+/g,'-').replace(/^-+|-+$/g,'')
      download(new Blob([contents],{type:'application/json'}),(safe||'Sitara')+'.sitara-film')
      status('Film file ready')
    }catch(e){report(e)}
  }
  file.onchange=async()=>{
    const next=file.files?.[0]
    file.value=''
    if(!next)return
    panel.close()
    try{
      if(next.size>20*1024*1024)throw Error('Choose a film file under 20 MiB.')
      const data=decodeProject(await next.text())
      await open({project:{...data,id:crypto.randomUUID(),saved:0}})
    }catch(e){report(e)}
  }
  const scenes=picker({
    current:()=>replay,stamp:timeline.stamp,pause,ready:()=>!opening&&!seeking&&!rendering,
    jump:tick=>review(null,tick),open,report
  })
  variants({edit:()=>edit,current:()=>replay,saved:()=>root.dataset.saved==='true',stamp:timeline.stamp,open,report})
  async function open(take:Take,draft?:Draft){
    if(opening||seeking)return
    opening=true
    panel.close()
    status('Opening…')
    try{
      const loaded=await reopen(take,scenes.begin(take))
      if(!loaded){status('Cancelled · Take unchanged');return}
      const prior=replay,next=loaded.project
      if('fork' in take){
        const {saveBase,base}=take.fork
        try{
          saveNewFilms(saveBase?[base,next]:[next])
        }catch(e){
          loaded.close()
          if(e instanceof DOMException&&e.name==='QuotaExceededError')
            throw Error('Not enough browser storage for another film. The original is unchanged.')
          throw e
        }
        if(saveBase&&base.id===project.id){
          project.saved=base.saved
          root.dataset.saved='true'
        }
      }
      scenes.store({edit,saved:root.dataset.saved==='true'},next.id)
      replay=loaded
      frame=loaded.frame
      project=next
      desired=next.tick
      title.value=project.name
      edit=draft?.edit??new Edit(project)
      timeline.load(replay)
      editor.tab(false)
      rebuild()
      resize()
      prior.close()
      const saved=draft?.saved??!!next.saved
      root.dataset.saved=String(saved)
      const last=loaded.events.at(-1)
      const end=last?label(last):'Flight ready'
      status('fork' in take?'Branch '+next.source.branch+' saved · '+end:saved?'Saved locally':'Unsaved')
    }catch(e){report(e)}
    finally{opening=false;scenes.finish()}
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
        row.textContent=p.name+' · Tick '+p.tick+(p.origin?' · From B'+p.origin.branch:'')
        row.dataset.open=p.id
        row.onclick=()=>void open({project:p})
        list.append(row)
      }
      if(unreadable)list.append('Unreadable films kept in storage · '+unreadable)
      panel.showModal()
    }catch(e){report(e)}
  }
  exportPanel({
    edit:()=>edit,pause,muted:()=>audio.report().muted,ready:()=>!opening&&!seeking&&!rendering,backend:world.backend,download,
    warn:message=>status(message,true),
    commit:p=>{
      if(JSON.stringify(project.output)===JSON.stringify(p.output)&&JSON.stringify(project.frame)===JSON.stringify(p.frame))return
      edit.remember()
      project.frame=p.frame
      project.output=p.output
      dirty()
    },
    begin:({project:p,format})=>{
      rendering=true
      world.cameras.receiverAspect=p.frame.width/p.frame.height
      if(format!=='audio')world.outputSize(p.frame.width,p.frame.height)
      const listen=(state:Snapshot,lens:Lens,source:Project['listener'])=>{
        if(source==='camera'){
          if(!available(lens.mount,state))return undefined
          selectCamera(world,lens.mount)
        }
        shot=lens
        try{return world.microphone(state,1,source,true)}
        finally{shot=undefined}
      }
      return {canvas,renderer:world.renderer,events:replay.events,seek:replay.seek,paint,resolve,requireDevice,listen}
    },
    finish:()=>{rendering=false;world.outputSize();resize()}
  })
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
  rebuild()
  resize()
  new ResizeObserver(resize).observe(shell)
  window.render_game_to_text=()=>JSON.stringify({
    mode:'film',...(options.has('probe')?{actors:world.rescue(),lightAtSea:world.lightAtSea(),cabin:world.cabin(),lightingCache:world.lightingCache()}:{}),audio:audio.report(),backend:world.backend,state:frame.state,events:frame.events,presented,
    eye:world.cameras.camera.position.toArray(),optics:world.cameras.optics(),plume:world.plume(),
    film:{...edit.lens,keys:edit.track.keys,tick:project.tick,playing,seeking,draft:edit.draft,camera:edit.track.id,
      reel:project.reel,clip:rolling?.index,cuing:rolling?.cuing,focusPlane:distance,frame:project.frame,preview:edit.preview,cameras:project.cameras,cuts:project.cuts,speeds:project.speeds,seconds:clock.seconds(edit.tick),source:project.source}
  })
  window.advanceTime=async ms=>{pause();desired=clamp(project.tick+Math.round(ms*tickHz/1000),0,project.source.end);await seek()}
  addEventListener('pagehide',e=>{pause();if(!e.persisted){replay.close();audio.close()}})
  document.title='Sitara · Director'
  loading.hidden=true
  const initial=replay
  if(scene&&!short)await open({scene,lead})
  // Only prepare a template on the new rehearsal that was requested.
  // Never append to a local save, a cancelled load or the fallback take.
  if(scene&&(short||initial!==replay)&&options.get('reel')==='flight')openReel(true,scene[0]==='india'||scene[0]==='longpass')
}
