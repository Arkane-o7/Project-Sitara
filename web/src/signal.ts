import './signal.css'
import {sound} from './sound'
import {selector as $,options,problem} from './platform'
import {Simulator,designs,canDeploy,type State} from './workshop/vehicle'
import {openScene} from './workshop/scene'
import {symbol} from './symbol'
import {openingEarth} from './opening-earth'
import {preflight} from './workshop/preflight'
import {cardName,classic,firstCard} from './orbital-cover'
import {Archive} from './workshop/programme'
const clock=(t:number)=>[Math.floor(t/60),Math.floor(t%60)].map(v=>String(v).padStart(2,'0')).join(':')

const button=(s:string)=>$<HTMLButtonElement>('#'+s)
const label=(id:string,text:string)=>{
  const el=$('#'+id)
  if(el.textContent!==text)el.textContent=text
}
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
const stages=['Liftoff','Edge of space','Solar wings']
const units=[' m',' km','%']
const targets=[400,100,70]
const tolerance=[135,5,23]
const store='sitara.signal.1'
type Photo={image:string,value:string,label:string,points:number,tick:number}
type Mode='ready'|'flight'|'release'|'unfold'|'result'

async function start(){
  const canvas=$<HTMLCanvasElement>('#view')
  const sim=new Simulator()
  const audio=sound(options,msg=>label('tip',msg.split(' · ')[0]))
  const archive=new Archive()
  const list=[designs[4],...archive.data.craft.filter(c=>c.payload===4)]
  const chooser=$<HTMLSelectElement>('#vehicle')
  list.forEach((c,i)=>chooser.add(new Option(c.name,String(i))))
  $('#preset').hidden=list.length<2
  const [scene,catalog,planet]=await Promise.all([openScene(canvas,'title'),sim.request('parts'),classic?undefined:openingEarth()])
  const gate=preflight(scene)
  if(classic)await scene.prepare()
  scene.catalogue(catalog.catalogue!)
  let mode:Mode='ready',paused=false,busy=false,dirty=true
  let age=0,variant=firstCard,moving=!reduced,coverTime=0
  let s:State,ship=list[0],frames:Photo[]=[],best=0,roll=0
  try{best=Math.max(0,Math.min(300,parseInt(localStorage.getItem(store)??'0')||0))}catch{}
  const points=()=>frames.reduce((v,p)=>v+p.points,0)
  const won=()=>frames.length===3&&frames.every(x=>x.points>0)
  const field=()=>frames.length===0?s.height:frames.length===1?s.height/1000:100*(s.twins?.wing??0)
  const format=(n:number)=>n.toFixed(frames.length===1?1:0)+units[frames.length]
  const flight=()=>mode==='flight'||mode==='unfold'
  const ready=()=>mode==='ready'
  const running=()=>flight()&&!paused
  const rate=()=>mode==='unfold'?(field()>3?.6:1.45):frames.length===0?1:
    frames.length===1?(s.height<82000?14:2):s.height<150000?16:54
  const transition=(next:Mode)=>{
    mode=next
    document.body.dataset.mode=mode
    $('#intro').hidden=!ready()
    $('#covers').hidden=!ready()||classic
    $('#hud').hidden=ready()||mode==='result'
    $('#results').hidden=mode!=='result'
    $('#freeze').hidden=!flight()
    $('#exit').hidden=$('#hud').hidden
    $('#paused').hidden=!paused
    $('#strip').hidden=mode==='release'||mode==='flight'&&frames.length===2
    $('#speaker').hidden=mode==='result'
    label('tip',ready()?'Independent flight simulation':mode==='result'?'':'Drag to orbit · P pause · M sound')
    dirty=true
  }
  const timeStep=()=>running()?rate():0
  let quiet:boolean|undefined
  function controls(){
    if(quiet!==audio.quiet()){
      quiet=audio.quiet()
      button('speaker').replaceChildren(symbol(quiet?'mute':'speaker'),quiet?'Sound off':'Sound on')
      button('speaker').setAttribute('aria-pressed',String(!quiet))
    }
    label('freeze',paused?'Resume':'Pause')
    $('#paused').hidden=!paused
    if($('#hud').hidden)return
    const n=frames.length,away=mode==='flight'&&n===2
    label('time','T+'+clock(s.time)+' · '+Number(timeStep().toFixed(2))+'×')
    label('alt',s.height<1000?Math.round(s.height)+' m':(s.height/1000).toFixed(1)+' km')
    label('speed',Math.round(s.speed)+' m/s')
    label('order',n===2&&mode!=='unfold'?'TO ORBIT':'FRAME '+(n+1)+' / 3')
    label('points',points()+' pts')
    const shoot=$('#target')
    const error=(field()-targets[n])/tolerance[n]
    const hit=!away&&mode!=='release'&&Math.abs(error)<=1
    shoot.classList.toggle('hit',hit)
    const text=away?'Guidance is raising your orbit':mode==='release'?'Orbit confirmed · Release the pair':
      stages[n]+' · Aim for '+targets[n]+units[n]
    label('call',text)
    label('reading',mode==='release'?'Perigee '+Math.round(s.periapsis/1000)+' km':away?
      s.active?'Upper stage burning':s.solids?'Climbing on boosters':'Climbing on the core':
      format(field())+(hit?' · Shoot now':n===2?' open':' altitude'))
    $('#strip').style.setProperty('--pos',Math.min(100,Math.max(0,50+error*12.5))+'%')
    $('#strip').hidden=away||mode==='release'
    label('snap',mode==='release'?'Deploy satellites':away?'Flying to orbit…':hit?'Capture now':'Take photo')
    button('snap').disabled=paused||away
  }
  function draw(){
    controls()
    if(ready()&&planet)scene.cover(planet,age,variant,$('#intro'))
    else scene.draw(s)
    if(running())audio.send(scene.mix(s,rate()))
    else audio.send()
    dirty=false
  }
  let message=0
  function notify(text:string){
    clearTimeout(message)
    label('last',text)
    message=window.setTimeout(()=>label('last',''),1850)
  }
  async function reset(){
    ship=list[Number(chooser.value)]
    frames=[]
    paused=false
    roll=0
    clearTimeout(message);label('last','')
    s=await sim.build(ship)
    if(classic){
      scene.rebuild(ship,s)
      scene.switchTo('chase')
      scene.turn(104,5)
    }
    transition('ready')
    button('lift').disabled=s.twr<=1
    if(button('lift').disabled)label('tip','Too heavy to lift. Pick another design or add engines.')
    $('#loading').hidden=true
    draw()
  }
  async function request(line:string){
    const response=await sim.request(line)
    if(response.result)throw Error(response.message)
    s=response.state
  }
  function result(reason=''){
    paused=false
    transition('result')
    best=Math.max(best,points())
    try{localStorage.setItem(store,String(best))}catch{}
    label('headline',won()?'First signal received':reason||'Missed the window')
    label('tally',points()+' / 300 points · Best '+best+' · '+frames.filter(x=>x.points).length+' of 3 on target')
    const album=$('#album')
    album.replaceChildren()
    for(const [i,name] of stages.entries()){
      const f=frames[i]
      const cell=f?.image?document.createElement('a'):document.createElement('div')
      if(cell instanceof HTMLAnchorElement){
        cell.href=f.image
        cell.download='SITARA-'+name.replaceAll(' ','-')+'.jpg'
        cell.title='Save photograph'
        const img=new Image()
        img.alt=name+' at T+'+clock(f.tick/20)
        img.src=f.image
        cell.append(img)
      }else{
        const empty=document.createElement('span')
        empty.className='miss'
        empty.textContent='Missed'
        cell.append(empty)
      }
      const title=document.createElement('span'),value=document.createElement('small')
      title.textContent=name+' · '+(f?.points||0)+' pts'
      value.textContent=f?.value||'Aim for '+targets[i]+units[i]
      cell.append(title,value)
      album.append(cell)
    }
    label('keepsake',frames.some(x=>x.image)?'Select a photo to save it. Try your own design with a Twin satellites payload.':'Tap the shutter while the marker is in the green band.')
    $('#headline').focus({preventScroll:true})
    draw()
  }
  function stamp(capture:boolean){
    const i=frames.length
    if(i>=3)return
    let image=''
    if(capture){
      draw()
      const frame=document.createElement('canvas')
      frame.width=canvas.width;frame.height=canvas.height
      frame.getContext('2d')!.drawImage(canvas,0,0)
      image=frame.toDataURL('image/jpeg',.94)
      if(!reduced)$('#flash').animate([{opacity:.35},{opacity:0}],{duration:220})
    }
    const miss=Math.abs(field()-targets[i])/tolerance[i]
    const points=capture&&miss<=1?100-Math.round(55*miss):0
    frames.push({points,image,value:capture?format(field()):'',tick:s.tick,label:stages[i]})
    notify(stages[i]+' · '+(points?'+'+points+' pts':'Missed'))
    if(frames.length===3){result();return}
    if(i===0){scene.switchTo('chase');scene.turn(10,33)}
    else scene.switchTo('mounted')
    dirty=true
  }
  function check(){
    if(s.phase==='breakup'||s.phase==='impact'){result(s.phase==='breakup'?'Vehicle lost':'Surface impact');return}
    if(mode==='flight'){
      while(frames.length<2&&field()>targets[frames.length]+tolerance[frames.length])stamp(false)
      if(frames.length===2){
        if(canDeploy(s,ship)){transition('release');scene.switchTo('chase');roll=0}
        else if(s.time>1200||s.inserted){result('Orbit too low');return}
        else if(s.active>0&&scene.mode()==='mounted')scene.switchTo('chase')
      }
    }else if(mode==='unfold'&&field()>targets[2]+tolerance[2])stamp(false)
  }
  async function act(){
    if(ready()){
      if(button('lift').disabled)return
      void audio.enable()
      if(!await gate.request()||document.hidden&&!options.has('manual'))return
      scene.rebuild(ship,s)
      previous=performance.now()
      await request('go')
      transition('flight')
      scene.switchTo('chase')
      scene.turn(32,8)
      canvas.focus({preventScroll:true})
    }else if(mode==='release'){
      await request('deploy')
      transition('unfold')
      scene.switchTo('chase')
    }else if(!paused&&(mode==='unfold'||frames.length<2&&flight()))stamp(true)
    draw()
  }
  async function step(seconds:number){
    if(!running())return
    roll+=seconds*20
    const n=Math.min(24000,Math.floor(roll+1e-8))
    roll-=n
    if(n>0){await request('step '+n);check();dirty=true}
  }
  let previous=performance.now(),todo:undefined|(()=>Promise<void>)
  function dispatch(fn:()=>Promise<void>){
    if(busy){todo=fn;return}
    busy=true
    void fn().catch(e=>{paused=true;problem(e)}).finally(()=>{
      busy=false
      if(todo){const fn=todo;todo=undefined;dispatch(fn)}
    })
  }
  function action(){dispatch(act)}
  function replay(){dispatch(async()=>{await reset();button('lift').focus({preventScroll:true})})}
  function pause(){
    if(!flight())return
    paused=!paused;previous=performance.now()
    draw()
  }
  function coverButtons(){
    label('edition',String(variant).padStart(2,'0')+' / 10')
    label('picture',cardName(variant))
    button('artMotion').replaceChildren(symbol(moving?'pause':'play'))
    button('artMotion').setAttribute('aria-label',moving?'Pause animation':'Play animation')
    button('nextScene').setAttribute('aria-label',cardName(variant)+'. Next opening scene')
    dirty=true
  }
  button('nextScene').onclick=()=>{
    variant=variant%10+1
    const url=new URL(location.href)
    url.searchParams.set('opening',String(variant))
    history.replaceState(history.state,'',url)
    const missions=$<HTMLAnchorElement>('#missions')
    const other=new URL(missions.href)
    other.searchParams.set('opening',String(variant))
    missions.href=other.href
    coverButtons()
  }
  button('artMotion').onclick=()=>{moving=!moving;coverButtons()}
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',e=>{moving=!e.matches;coverButtons()})
  coverButtons()
  button('retry').onclick=button('exit').onclick=replay
  button('freeze').onclick=pause
  button('speaker').onclick=()=>{audio.toggle();controls()}
  button('lift').onclick=button('snap').onclick=action
  chooser.onchange=()=>dispatch(reset)
  const view=()=>{scene.switchTo(scene.mode()==='mounted'?'chase':'mounted');dirty=true}
  const zoom=(d:number)=>{scene.dolly(d);dirty=true}
  button('lens').onclick=view
  button('minus').onclick=()=>zoom(.14)
  button('plus').onclick=()=>zoom(-.14)
  window.addEventListener('keydown',e=>{
    if(e.target===chooser||e.ctrlKey||e.metaKey||e.altKey||e.repeat)return
    const k=e.key.toLowerCase()
    if(k==='m'){e.preventDefault();audio.toggle();controls()}
    else if(k==='r'){e.preventDefault();replay()}
    else if(k==='p'){e.preventDefault();pause()}
    else if(k===' '||k==='f'){
      if(k===' '&&document.activeElement?.matches('button:not(#snap,#lift),a')&&document.activeElement.matches(':focus-visible'))return
      e.preventDefault()
      if(paused)pause()
      else if(mode==='result')replay()
      else action()
    }else if(!ready()&&mode!=='result'){
      if(k==='c')view()
      if(k==='-'||k==='+'||k==='=')zoom(k==='-'?.15:-.15)
      if(k.startsWith('arrow')){
        scene.turn(k==='arrowleft'?10:k==='arrowright'?-10:0,k==='arrowup'?9:k==='arrowdown'?-9:0)
        dirty=true
      }
    }
  })
  let held:{x:number,y:number}|undefined
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);held={x:e.clientX,y:e.clientY}}
  canvas.onpointermove=e=>{
    if(!held)return
    scene.turn(e.clientX-held.x,e.clientY-held.y)
    held.x=e.clientX;held.y=e.clientY
    dirty=true
  }
  canvas.onlostpointercapture=()=>held=undefined
  canvas.onwheel=e=>{e.preventDefault();zoom(Math.sign(e.deltaY)*.07)}
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&running())pause()
    previous=performance.now()
  })
  addEventListener('resize',()=>dirty=true)
  const live=!options.has('manual')
  function loop(now:number){
    const elapsed=Math.min(.15,Math.max(0,(now-previous)/1000))
    previous=now
    if(live&&ready()&&moving&&!classic&&!document.hidden){
      age+=elapsed
      if(now-coverTime>1000/30-1){dirty=true;coverTime=now}
    }
    if(dirty)draw()
    if(live&&!busy&&running())dispatch(()=>step(elapsed*rate()))
    requestAnimationFrame(loop)
  }
  await reset()
  gate.warm()
  window.advanceTime=async(ms:number)=>{
    while(busy)await new Promise(r=>setTimeout(r,1))
    if(!live&&ms>0){
      if(ready()&&moving)age+=ms/1000
      await step(ms/1000)
    }
    draw()
  }
  window.render_game_to_text=()=>JSON.stringify({mode,paused,tick:s.tick,height:s.height,low:s.periapsis,backend:scene.backend,
    art:ready()&&!classic?scene.art():undefined,wing:s.twins?.wing,frames:frames.map(({image,...f})=>({...f,size:image.length})),best,score:points(),win:won(),rate:timeStep()})
  requestAnimationFrame(loop)
}
start().catch(problem)
