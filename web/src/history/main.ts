import './history.css'
import {options,problem} from '../platform'
import {sound} from '../sound'
import {cameraFiles} from '../workshop/capture'
import {$,button,contents,input,panel,pressed,row,select,tag,tell,text,action} from '../workshop/elements'
import {open,type Mode} from './scene'
import {begin,add,ended,historyLines,Pilot,Archive,type Journal,type State,type Year} from './pilot'
import {label,instruments,brief,control,report} from './instruments'

async function start(){
  const canvas=$<HTMLCanvasElement>('#view')
  const sim=new Pilot(),archive=new Archive()
  const [view]=await Promise.all([open(canvas),archive.read(sim)])
  const audio=sound(options,tell)
  audio.interactive()
  const files=cameraFiles(canvas,audio,()=>'Sitara-'+s.year+'-'+s.tick,draw)
  const manual=options.has('manual')
  const focus=()=>canvas.focus({preventScroll:true})
  const guided=()=>input('guide').checked
  const speed=()=>Number(select('speed').value)
  let s:State,journal:Journal|undefined
  let flying=false,paused=true,photo=false,hidden=false
  let frame=performance.now(),debt=0,lastSave=0,dirty=true
  let chain=Promise.resolve(),pending=0
  const chapter=()=>s.year===2018||archive.passed.includes(2018)
  const running=()=>flying&&!paused&&!photo&&!ended(s)&&!panel.open&&!document.hidden
  const sync=()=>{frame=performance.now();debt=0;audio.reset()}
  function queue(run:()=>Promise<void>){
    pending++
    chain=chain.then(run).catch(e=>{
      paused=true
      audio.send()
      console.error(e)
      tell(String(e))
    }).finally(()=>{pending--})
    return chain
  }
  function draw(){
    audio.ambience(flying?undefined:'console')
    view.draw(s,!flying,photo||hidden)
    audio.send(running()?view.mix(s,speed()):undefined)
    dirty=false
  }
  function display(){
    $('#collection').hidden=flying
    $('#instruments').hidden=$('#media').hidden=$('#flightPause').hidden=select('speed').hidden=!flying
    $('#compose').hidden=!photo
    document.body.classList.toggle('flying',flying)
    document.body.classList.toggle('composing',photo)
    document.body.classList.toggle('clean',hidden)
    text('date',(s.year===2018?'5 Jul 2018':'21 Oct 2023')+'  ·  '+label(s.year))
    if(flying)instruments(s,paused)
    else{
      text('progress',archive.passed.length+' of 2 complete')
      for(const year of [2018,2023] as const){
        const id=year.toString().slice(-2)
        pressed(button('select'+id),s.year===year)
        text('result'+id,archive.passed.includes(year)?'✓ Complete':archive.current(year)?'In flight':
          year===2023&&!archive.passed.includes(2018)?'Practice':'Chapter '+(year===2018?'1':'2'))
      }
      const active=archive.current(s.year)
      button('resumeTrial').hidden=!active
      button('notes').hidden=!archive.passed.includes(s.year)
      button('startTrial').firstChild!.textContent=active?'New flight ':'Launch '
      select('wind').value=String(journal?.wind??-s.windSetting)
      text('assignment',s.year===2018?'Escape from the stand. Release the capsule near the top of the arc and open both parachutes on descent.':
        'Fly the liquid stage. Escape at Mach 1.2, separate and land under three parachutes.'+(chapter()?'':' Finish 2018 first for credit.'))
      $('#archiveProblem').hidden=!archive.problem
      text('archiveProblem',archive.problem)
    }
    draw()
  }
  function save(){
    if(!journal||!flying)return
    const last=archive.problem
    archive.keep(journal,s)
    lastSave=s.tick
    if(last!==archive.problem)tell(archive.problem)
  }
  function close(){
    panel.close()
    sync()
    focus()
    dirty=true
  }
  function show(title:string){
    hidden=false
    document.body.classList.remove('clean')
    text('panelTitle',title)
    audio.send()
    contents.replaceChildren()
    if(!panel.open)panel.showModal()
    button('back').focus()
    panel.scrollTop=0
  }
  function help(soundOnly=false){
    show(soundOnly?'Flight sound':'How to fly')
    if(!soundOnly)brief(s.year)
    contents.append(tag('h3','Sound'))
    audio.panel(contents)
    if(!flying&&!soundOnly&&(archive.passed.length||archive.data.active.length)){
      const clear=action('Reset history',()=>{
        show('Reset historical flights?')
        const confirm=action('Clear history',()=>{
          archive.reset()
          void queue(()=>choose(2018))
        },'bright')
        confirm.id='confirmClear'
        contents.append(tag('p','Remove both historical flight notes and your current escape tests from this profile. Career, saved rockets and other flights will stay.'),
          row(action('Keep history',close),confirm))
      })
      clear.id='clearNotes'
      contents.append(tag('h3','Saved flights'),row(clear))
    }
  }
  function reportView(state=s,note=false){
    const pad=state.year===2018
    show(note?'Flight note · '+state.year:!ended(state)?'Flight log':
      state.won?(chapter()?'Test complete':'Practice complete'):
      state.phase==='impact'?'Hard impact':state.inWater?'Missed a cue':'Landfall')
    const buttons=row()
    if(!note){
      const retry=action(ended(state)?'Try again':'Start over',()=>{
        if(ended(state))void queue(()=>choose(state.year,journal!.wind))
        else restart()
      })
      retry.id='retry'
      buttons.append(retry)
      if(ended(state)){
        const year:Year=state.won?(pad?2023:2018):state.year
        const next=action(state.won?(pad?'Fly TV-D1':chapter()?'All flights':'Fly pad abort'):'Change conditions',
          ()=>void queue(()=>choose(year)),'bright')
        next.id='continue'
        buttons.prepend(next)
      }
      contents.append(buttons)
    }
    report(state)
    if(!note&&!ended(s))contents.append(tag('p','Back returns to flight. History in the top bar keeps this flight for later.'))
  }
  async function notes(){
    const flight=archive.data.notes.find(j=>j.year===s.year)
    if(!flight||flying)return
    show('Opening flight note…')
    const entry=await sim.send(historyLines(flight))
    await sim.send(begin(s.year,-s.windSetting))
    if(panel.open&&$('#panelTitle').textContent==='Opening flight note…')reportView(entry,true)
  }
  function restart(){
    show('Start a new flight?')
    contents.append(tag('p','Starting again replaces the saved '+label(s.year)+' flight. Your completed notes will stay.'),
      row(action('Keep flight',close),action('Replace flight',()=>{
        const wind=flying?journal!.wind:Number(select('wind').value)
        void queue(()=>launch(undefined,wind))
      },'bright')))
    contents.querySelector('button:last-child')!.id='replace'
  }
  const mode=()=>select('camera').value as Mode
  function camera(next:Mode){
    select('camera').value=next
    view.reset(next)
    if(photo)lens(view.optics())
    sync()
    dirty=true
  }
  async function choose(year:Year,wind=archive.current(year)?.wind??(year===2018?8:0)){
    if(flying&&!ended(s))save()
    if(panel.open)close()
    files.stop()
    flying=photo=hidden=false
    paused=true
    journal=undefined
    camera('follow')
    s=await sim.send(begin(year,wind))
    display()
  }
  async function launch(stored?:Journal,wind=Number(select('wind').value)){
    if(panel.open)close()
    files.stop()
    select('speed').value='1'
    const next=stored?structuredClone(stored):{year:s.year,wind,tick:0,commands:['fire']}
    s=await sim.send(historyLines(next))
    journal=next
    flying=true
    hidden=photo=false
    paused=!!stored
    camera('follow')
    save()
    focus()
    display()
  }
  function startFlight(resume=false){
    void audio.enable()
    const active=archive.current(s.year)
    if(active&&!resume){restart();return}
    if(!resume||active)void queue(()=>launch(resume?active:undefined))
  }
  function pause(stop=!paused){
    if(!flying||photo||ended(s)||panel.open)return
    paused=stop
    if(paused)save()
    sync()
    focus()
    display()
  }
  async function send(line:string){
    if(!flying||!journal||ended(s))return
    s=await sim.send(line)
    add(journal,line,s)
    if(ended(s)){
      paused=true
      hidden=false
      files.stop()
      save()
      reportView()
    }else if(!line.startsWith('step ')&&!line.startsWith('watch ')||s.tick-lastSave>=20||paused)save()
  }
  function apply(){
    focus()
    void queue(async()=>{
      const c=control(s)
      if(!c?.open||!flying||photo||panel.open)return
      await send(c.line)
      paused=false
      sync()
      display()
    })
  }
  function trim(n:number){
    focus()
    void queue(async()=>{
      if(s.phase!=='boost'||photo||panel.open)return
      const target=n===0?0:Math.max(-16,Math.min(16,s.trim+n))
      if(target!==s.trim)await send('trim '+target)
      display()
    })
  }
  function skip(){
    focus()
    void queue(async()=>{
      if(!flying||s.cue||ended(s)||photo||panel.open)return
      paused=true
      sync()
      await send('watch 20000')
      display()
    })
  }
  async function advance(seconds:number,checkpoint=false){
    if(!running())return
    debt+=seconds*speed()*20
    while(debt>=1-1e-9&&running()){
      const n=Math.min(20000,Math.floor(debt+1e-9))
      const watch=guided()&&!s.cue
      await send((watch?'watch ':'step ')+n)
      debt-=n
      if(watch&&s.cue){
        paused=true
        hidden=false
        sync()
        save()
      }
    }
    if(checkpoint)save()
    display()
  }
  function lens(v:number){
    input('lens').value=String(Math.max(8,Math.min(102,Math.round(v))))
    const field=input('lens').valueAsNumber
    view.setLens(field)
    text('field',field+'°')
    dirty=true
  }
  function compose(){
    if(!flying||panel.open)return
    photo=!photo
    hidden=false
    if(photo){save();lens(view.optics())}
    else view.setLens(0)
    sync()
    focus()
    display()
  }
  button('select18').onclick=()=>void queue(()=>choose(2018))
  button('select23').onclick=()=>void queue(()=>choose(2023))
  select('wind').onchange=()=>void queue(()=>choose(s.year,Number(select('wind').value)))
  button('startTrial').onclick=()=>startFlight()
  button('resumeTrial').onclick=()=>startFlight(true)
  button('notes').onclick=()=>void queue(notes)
  button('flightPause').onclick=()=>pause()
  button('library').onclick=()=>{if(flying)void queue(()=>choose(s.year))}
  button('help').onclick=()=>{void audio.enable();help()}
  button('back').onclick=close
  panel.oncancel=e=>{e.preventDefault();close()}
  button('log').onclick=()=>reportView()
  button('command').onclick=apply
  button('nextCue').onclick=skip
  button('pitchUp').onclick=()=>trim(-1)
  button('centre').onclick=()=>trim(0)
  button('pitchDown').onclick=()=>trim(1)
  select('speed').onchange=()=>{sync();focus();dirty=true}
  select('camera').onchange=()=>{camera(mode());focus()}
  button('photo').onclick=button('resumeView').onclick=compose
  button('saveImage').onclick=files.photo
  input('lens').oninput=()=>lens(input('lens').valueAsNumber)
  button('record').onclick=()=>{files.toggle();focus()}
  const dolly=(step:number)=>{
    if(photo)lens(input('lens').valueAsNumber*Math.exp(step))
    else view.dolly(step)
    dirty=true
  }
  const previous=new Map<number,{x:number,y:number}>()
  const pinch=()=>{
    const [a,b]=[...previous.values()]
    return Math.max(2,Math.hypot(a.x-b.x,a.y-b.y))
  }
  canvas.onpointerdown=e=>{
    if(flying){
      canvas.setPointerCapture(e.pointerId)
      previous.set(e.pointerId,{x:e.clientX,y:e.clientY})
    }
  }
  canvas.onpointermove=e=>{
    const p=previous.get(e.pointerId)
    if(!p||!flying)return
    const span=previous.size===2?pinch():0
    const dx=e.clientX-p.x,dy=e.clientY-p.y
    p.x=e.clientX;p.y=e.clientY
    if(span)dolly(Math.log(span/pinch()))
    else view.turn(dx,dy)
    dirty=true
  }
  canvas.onlostpointercapture=e=>{previous.delete(e.pointerId)}
  canvas.onwheel=e=>{
    if(!flying||e.ctrlKey)return
    e.preventDefault()
    dolly(Math.max(-.5,Math.min(.5,e.deltaY*.0015)))
  }
  window.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.metaKey||e.ctrlKey||e.altKey||panel.open)return
    const k=e.key.toLowerCase()
    const el=e.target as HTMLElement
    if(k==='escape'&&photo){e.preventDefault();compose();return}
    if(el.matches('select,input')||el.matches('button,a')&&(k==='enter'||k===' '))return
    if(e.repeat&&!['w','s','arrowright','arrowdown','arrowleft','arrowup','+','-','='].includes(k))return
    if(k==='?'||k==='f7'){void audio.enable();help(k==='f7')}
    else if(k==='m')audio.toggle()
    else if(/^[1-4]$/.test(k)&&(flying||pending)){
      select('speed').selectedIndex=Number(k)-1
      if(flying)sync()
    }
    else if(!flying){
      if(k!=='enter')return
      startFlight(!!archive.current(s.year))
    }
    else if(k==='f2')compose()
    else if(k==='arrowright')view.turn(14,0)
    else if(k==='arrowleft')view.turn(-14,0)
    else if(k==='arrowdown')view.turn(0,14)
    else if(k==='arrowup')view.turn(0,-14)
    else if(k==='+'||k==='=')dolly(-.1)
    else if(k==='-')dolly(.1)
    else if(photo){
      if(k!=='enter')return
      files.photo()
    }
    else if(k==='escape'){
      if(hidden){hidden=false;display()}
      else if(ended(s))reportView()
      else pause()
    }
    else if(k==='f3')files.toggle()
    else if(k==='u'){hidden=!hidden;display()}
    else if(k==='v'){
      const cameraSelect=select('camera')
      cameraSelect.selectedIndex=(cameraSelect.selectedIndex+1)%cameraSelect.length
      camera(mode())
    }
    else if(k==='r')camera(mode())
    else if(k===' ')pause()
    else if(k==='enter'){if(ended(s))reportView();else apply()}
    else if(k==='n')skip()
    else if(k==='l')reportView()
    else if(k==='s'||k==='w'||k==='g')trim(k==='s'?-1:k==='w'?1:0)
    else return
    e.preventDefault()
    dirty=true
  })
  function loop(now:number){
    if(!pending){
      const dt=Math.max(0,Math.min(.25,(now-frame)*.001))
      frame=now
      if(!manual&&running()){
        if(debt+20*dt*speed()>=1)void queue(()=>advance(dt))
        else debt+=dt*speed()*20
      }
      if(dirty)draw()
    }
    requestAnimationFrame(loop)
  }
  window.addEventListener('resize',()=>{dirty=true})
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&flying){
      paused=true
      save()
      files.stop()
      audio.send()
      instruments(s,true)
    }
    sync()
  })
  window.addEventListener('pagehide',e=>{
    save()
    files.stop()
    if(!e.persisted)audio.close()
  })
  window.addEventListener('storage',e=>{
    if(e.key!==null&&e.key!=='sitara.trials.1')return
    archive.suspend()
    tell(archive.problem)
  })
  const home=$<HTMLAnchorElement>('#home')
  for(const key of ['quality','backend','mute']){
    if(!options.has(key))continue
    const url=new URL(home.href)
    url.searchParams.set(key,options.get(key)!)
    home.href=url.href
  }
  await choose(archive.data.active.at(-1)?.year??2018)
  $('#loading').hidden=true
  $('main').hidden=false
  window.advanceTime=async(ms:number)=>{
    if(!Number.isFinite(ms)||ms<0||ms>3600000)throw Error('Choose a duration up to one hour.')
    await queue(async()=>{
      if(running())await advance(ms*.001,true)
      else draw()
      frame=performance.now()
    })
  }
  window.render_game_to_text=()=>JSON.stringify({state:s,flying,paused,photo,hidden,recording:files.active(),
    scene:view.stats(),chapter:chapter(),passed:archive.passed,rate:speed(),guided:guided(),sound:audio.report(),
    report:panel.open?contents.innerText:undefined,coordinates:'Inertial SI at each launch epoch. Body +Z toward nose.'})
  requestAnimationFrame(loop)
}
void start().catch(problem)
