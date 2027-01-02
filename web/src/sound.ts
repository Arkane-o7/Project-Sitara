import receiver from './receiver.mjs?worker&url'
import {breeze,fields,flow,defaults,stations,link} from './acoustics'
import {instruments,type Cue} from './flight-sounds'
import {roomTone,type Room} from './room-tone'
import {symbol} from './symbol'

export function caption(p:Float64Array) {
  if(p[1]>1)return 'Time accelerated · Sound suspended'
  if(p[28]){
    if(stations.some(i=>p[i]>0))return 'Air flowing through the suits'
    if(stations.some(i=>p[i+1]>0))return 'Portable ventilation fans'
    return 'Breathing in the suit room'
  }
  if(p[4]){
    if(p[link])return p[link]===2?'Radio · Readback requested':'Radio · Carrier acquired'
    if(p[8] && p[0]-p[7]<1)return ['', 'Restraint clicks', 'Hatch latch moves', 'Relay clicks', 'Engine cutoff · Structure settles'][p[8]]
    if(p[6]>.6)return 'Airflow rattles the cabin'
    return p[5]?'Vibration through the seat':'Ventilation and breathing'
  }
  if (p[14]>=0 && p[2]<p[14])return 'Ignition seen · Sound in '+(p[14]-p[2]).toFixed(1)+' s'
  if (p[14]>=0 && p[2]<p[14]+1.5)return 'Ignition reaches microphone  +'+p[14].toFixed(2)+' s'
  // Wind and maximum configured swell (3) together top out at 2.88.
  if(p[breeze]>2.9)return 'Splashdown · Water rushes past the capsule'
  if(p[flow]>.012)return 'Air rushing past the chase microphone'
  if(p[17]>.001)return 'Engine rumble'
  if(p[10]>.015 && p[2]<0)return 'Venting · Wind across the pad'
  return ''
}

export function sound(options:URLSearchParams,notice:(message:string)=>void){
  const meter=options.has('probe')&&options.has('meter')
  const isolate=meter&&options.has('isolated')
  const settings=[...defaults]
  const key='sitara.mix.1'
  let captions=true,muted=false
  try {
    const item=JSON.parse(localStorage.getItem(key)??'null')
    if(item && Array.isArray(item.mix) && item.mix.length===settings.length &&
        item.mix.every((v:number)=>Number.isFinite(v)&&v>=0&&v<=1)) {
      settings.splice(0,settings.length,...item.mix)
      captions=item.captions!==false;muted=!!item.muted
    }
  }catch{/* Settings are optional in private windows. */}
  if(options.has('mute'))muted=true
  const label=document.querySelector<HTMLElement>('#caption')!
  const announce=document.querySelector<HTMLElement>('#announce')!
  const previous=new Float64Array(fields+defaults.length)
  const next=new Float64Array(previous.length)
  let context:AudioContext|undefined, node:AudioWorkletNode|undefined
  let output:GainNode|undefined,controls:ReturnType<typeof instruments>|undefined
  let room:Room|undefined,tone:ReturnType<typeof roomTone>|undefined
  function mixRoom(){
    if(!context||!output||isolate)return
    if(room)tone??=roomTone(context,output)
    tone?.(room,settings[0]*settings[6]*(settings[8] ? .55 : 1))
  }
  function ambience(place?:Room){
    if(place===room)return
    room=place
    mixRoom()
  }
  const buttons:HTMLButtonElement[]=[]
  const handlers=new AbortController()
  let summary:HTMLElement|undefined
  let starting=false,seek=true,ready=false,problem='',rate=0,stats:unknown
  const quiet=()=>muted||!settings[0]
  const connected=()=>!quiet()&&context?.state==='running'
  function sync(){
    const off=quiet()
    const active=connected()
    if(summary)summary.textContent=problem||(ready&&context?.state==='running'?'Stereo output · '+(rate/1000)+' kHz':
      starting?'Connecting audio…':'Play a test sound to connect audio.')
    for(const button of buttons){
      button.title=active?'Mute sound':'Turn sound on'
      button.setAttribute('aria-label',button.title)
      button.setAttribute('aria-pressed',String(active))
      button.replaceChildren(symbol(active?'speaker':'mute'))
    }
    if(output&&context){
      output.gain.setTargetAtTime(off||document.hidden?0:1,context.currentTime,.004)
      mixRoom()
      controls?.level(settings[0]*settings[5]*(settings[8] ? .55 : 1))
    }
  }
  document.addEventListener('visibilitychange',sync,{signal:handlers.signal})
  const fail=()=>{
    problem=output?'Flight audio unavailable. Controls still work. Retry in Sound.':'Audio unavailable. Captions remain available in Sound.'
    notice(problem)
    node?.disconnect()
    node=undefined
    ready=false
    sync()
  }
  async function enable(){
    // A resume requested outside an input event may still be pending. Retry
    // on the next real gesture without constructing a second worklet.
    if(starting&&context&&context.state!=='running')void context.resume().catch(()=>{})
    if(starting)return
    starting=true
    try{
      context??=new AudioContext({latencyHint:'interactive'})
      if(!output){
        context.onstatechange=sync
        output=context.createGain()
        output.gain.value=quiet()||document.hidden?0:1
        output.connect(context.destination)
        controls=instruments(context,output)
        sync()
      }
      if(context.state!=='running')await context.resume()
      sync()
      if(node)return
      const [,module]=await Promise.all([
        context.audioWorklet.addModule(receiver),
        fetch('/mixer.wasm').then(async r=>{
          if(!r.ok)throw Error('Mixer missing')
          return WebAssembly.compile(await r.arrayBuffer())
        })
      ])
      node=new AudioWorkletNode(context,'sitara-receiver',{
        numberOfInputs:0,numberOfOutputs:1,outputChannelCount:[2],
        processorOptions:{module,meter}
      })
      node.port.onmessage=({data})=>{
        if(data.ready){ready=true;rate=data.rate;sync()}
        if(data.meter)stats=data.meter
      }
      node.onprocessorerror=fail
      node.connect(output)
      node.port.postMessage({params:previous,seek:true})
      problem=''
      seek=true
    }catch{fail()}
    finally{starting=false}
  }
  function save(){
    sync()
    try{localStorage.setItem(key,JSON.stringify({mix:settings,muted,captions}))}catch{}
  }
  function cue(kind:Cue){
    if(quiet()||document.hidden||isolate||!settings[5])return
    if(!context||context.state!=='running')void enable()
    controls?.play(kind)
  }
  function toggle(){
    muted=connected()
    if(!muted&&!settings[0])settings[0]=defaults[0]
    save()
    if(!muted){void enable();cue('count')}
    notice(muted?'Sound off':'Sound on')
  }
  // Only the interactive clients install controls. Film preview listeners
  // can share the page without registering a second set of input handlers.
  function interactive(){
    buttons.push(...document.querySelectorAll<HTMLButtonElement>('[data-game-sound]'))
    for(const button of buttons)button.onclick=toggle
    sync()
    const signal=handlers.signal
    document.addEventListener('click',e=>{
      if(!e.isTrusted||!(e.target instanceof Element))return
      const button=e.target.closest('button:enabled')
      if(button&&!button.matches('[data-game-sound],#speaker,.kitPart,#bayRemove,#snap,[data-test-sound]'))cue('press')
    },{capture:true,signal})
    const resume=(e:Event)=>{
      if(!e.isTrusted||quiet()||document.hidden||context?.state==='running')return
      if(e.target instanceof Element&&e.target.closest('[data-game-sound],#speaker'))return
      if(e instanceof KeyboardEvent&&(e.repeat||e.ctrlKey||e.altKey||e.metaKey||['Tab','Shift','Alt','Control','Meta'].includes(e.key)))return
      void enable()
    }
    document.addEventListener('pointerdown',resume,{signal})
    document.addEventListener('keydown',resume,{signal})
    document.addEventListener('touchend',resume,{signal,passive:true})
  }
  function send(p?:Float64Array,gains?:readonly number[]){
    const quiet=muted || settings[0]===0
    let title=captions&&p?caption(p):''
    if(captions&&room==='standby')title='Pad ventilation · Ready for countdown'
    if(quiet)title=title?'Muted · '+title:'Muted'
    if(label.textContent!==title){
      label.textContent=title;label.hidden=!title
      const description=title.replace(/Sound in .+ s$/,'Waiting for sound')
      if(announce.textContent!==description)announce.textContent=description
    }
    if(p){
      next.set(p)
      // Lift the quiet outdoor pad channels before the mixer's limiter.
      // Fade back to the flight balance across the ignition transient.
      if(!p[4]&&!p[28]&&p[10]>0&&!isolate){
        const pad=Math.max(0,1-Math.max(0,p[2])*2)
        next[10]*=1+pad*2.4
        next[breeze]*=1+pad*.7
      }
    }
    else next.fill(0)
    next.set(settings,fields)
    if(gains)for(let i=0;i<settings.length;i++)next[fields+i]=Math.min(1,next[fields+i]*(gains[i]??1))
    if(muted || !p || document.hidden)next[fields]=0
    // The meter isolates the launch transient. Holds and boarding advance
    // world time, so key the quiet window to SI_S_MET (negative prelaunch).
    if(isolate && p && p[2]<8){next[10]=0;next[fields+6]=0}
    let changed=seek
    for(let i=0;i<next.length && !changed;i++)changed=next[i]!==previous[i]
    if(changed) {
      previous.set(next)
      if(node){node.port.postMessage({params:next,seek});seek=false}
    }
  }
  const panel=(parent:HTMLElement)=>{
    summary=document.createElement('p')
    sync()
    parent.append(summary)
    const test=document.createElement('button')
    test.type='button'
    test.dataset.testSound=''
    test.textContent='Test sound'
    test.onclick=()=>{
      if(quiet()||!settings[5]){
        summary!.textContent=muted?'Unmute to hear the test.':'Raise Master and Interface to hear the test.'
        return
      }
      cue('stage')
    }
    parent.append(test)
    const control=(name:string,checked:boolean,action:(on:boolean)=>void)=>{
      const line=document.createElement('label')
      const input=document.createElement('input')
      line.className='level'
      line.append(name,input)
      input.type='checkbox'
      input.checked=checked
      input.onchange=()=>{action(input.checked);save()}
      parent.append(line)
    }
    control('Mute',muted,v=>{muted=v;if(!v)void enable()})
    const groups=['Master','Airborne','Structure','Breathing','Radio','Interface','Ambience']
    groups.forEach((name,i)=>{
      if(!name)return
      const line=document.createElement('label')
      const input=document.createElement('input')
      const number=document.createElement('output')
      line.className='level'
      input.type='range'
      input.min='0';input.max='100';input.step='1'
      input.value=String(Math.round(100*settings[i]))
      input.setAttribute('aria-label',name)
      number.textContent=input.value+'%'
      input.oninput=()=>{
        settings[i]=input.valueAsNumber/100
        number.textContent=input.value+'%'
        save()
      }
      line.append(name,input,number)
      parent.append(line)
    })
    control('Quiet mix',!!settings[8],v=>settings[8]=+v)
    control('Mono',!!settings[9],v=>settings[9]=+v)
    control('Sound captions',captions,v=>captions=v)
    if(problem) {
      const retry=document.createElement('button')
      retry.textContent='Retry audio'
      retry.onclick=()=>{void enable()}
      parent.append(retry)
    }
  }
  // Tap only this game's stereo bus after gain and mute. Leave the
  // existing output graph intact, even if recording fails midway.
  function capture(){
    const source=output
    if(!source||!context||context.state!=='running'||!ready)return
    const bus=context.createMediaStreamDestination()
    source.connect(bus)
    return {
      stream:bus.stream,
      close:()=>{
        if(output===source)source.disconnect(bus)
        bus.stream.getTracks().forEach(track=>track.stop())
      }
    }
  }
  return {enable,toggle,panel,send,ambience,connected,capture,quiet,interactive,cue,reset:()=>{seek=true},
    seconds:()=>ready&&context?.state==='running'?context.currentTime:undefined,
    report:()=>({ready,problem,rate,muted,captions,mix:settings,stats,pose:Array.from(previous.slice(0,fields))}),
    close:()=>{handlers.abort();node?.disconnect();if(context)context.onstatechange=null;void context?.close()}}
}
