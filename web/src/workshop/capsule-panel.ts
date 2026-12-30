import {$,action,button,contents,panel,pressed,tag,text} from './elements'
import {returnMap} from './return-map'
import {capsuleAdvice} from './capsule-advice'
import {canPlan,isBurning,type State,type Simulator} from './vehicle'

export function returnPanel(sim:Simulator,earth:HTMLImageElement,predict:(s?:State)=>void,commit:(line:string)=>Promise<void>){
  panel.classList.add('charting','moonPlan','homePlan')
  const map=returnMap(earth)
  const grid=tag('div','','burnGrid'),bar=tag('div','','presets')
  const summary=tag('div','','moonSummary')
  const note=tag('p')
  note.id='planAdvice'
  note.setAttribute('role','status')
  const field=(name:string,id:string,lo:number,hi:number,n:number)=>{
    const input=tag('input')
    input.type='number';input.id=id
    input.min=String(lo);input.max=String(hi);input.step='1'
    input.value=String(n);input.required=true
    const label=tag('label',name)
    label.append(input);grid.append(label)
    input.oninput=()=>queue(210)
    return input
  }
  const delay=field('Delay · s','homeDelay',30,7200,45)
  const brake=field('Brake · m/s','homeBrake',1,800,95)
  const angle=field('Bank · °','homeBank',-90,90,0)
  const fields=[delay,brake,angle]
  const args=()=>fields.map(x=>x.valueAsNumber).join(' ')
  const buttons=[['earlyPass','Soon',45],['laterPass','+ 30 min',1800],['latePass','+ 58 min',3500]].map(([key,name,n])=>{
    const b=action(String(name),()=>{delay.value=String(n);queue(0)})
    b.id=String(key)
    bar.append(b)
    return b
  })
  let serial=0,timer=0,lock=false
  const footer=tag('div','','burnFooter')
  const fire=action('Brake now',()=>void act(),'bright')
  fire.id='fireHome'
  footer.append(fire)
  async function act(){
    if(lock||fire.disabled)return
    lock=true
    const items=[...buttons,...fields,fire]
    items.forEach(el=>el.disabled=true)
    try{await commit('home '+args())}
    catch(e){items.forEach(el=>el.disabled=false);note.textContent=String(e);lock=false}
  }
  function read(label:string,value:string,danger=false){
    summary.append(tag('span',label),tag('b',value,danger?'risk':''))
  }
  async function preview(id:number){
    try{
      const reply=await sim.request('checkhome '+args())
      if(!panel.open||serial!==id)return
      const s=reply.preview,c=s?.capsule
      if(!s||!c||!reply.groundTrack)throw Error(reply.message||'Return forecast unavailable.')
      const safe=c.mode==='splash'
      read('Destination',c.mode==='lost'?'Loss':c.ocean?'Ocean':'Land',!safe)
      read('Sun elevation',c.sunElevation.toFixed(1)+'°',c.sunElevation<0)
      read('Entry load',c.maxLoad.toFixed(2)+' g',c.maxLoad>8)
      read('Shield left',Math.round(c.shield*100)+'%',c.shield<.2)
      if(c.mode!=='lost')read('At contact',c.contactVertical.toFixed(1)+' m/s')
      note.textContent=!safe?capsuleAdvice(c):c.nearShore?'Near a coastline. The exact shore is uncertain.':
        'Water landing predicted. Brake through cutoff, then choose Separate.'
      fire.textContent=safe?'Burn to cutoff':'Burn despite risk'
      map.draw(c,reply.groundTrack)
      predict(s)
      fire.disabled=false
    }catch(e){if(serial===id)note.textContent=e instanceof Error?e.message:String(e)}
  }
  function queue(ms:number){
    const id=++serial
    clearTimeout(timer)
    fire.disabled=true
    predict()
    map.draw()
    summary.replaceChildren()
    buttons.forEach((b,i)=>pressed(b,delay.valueAsNumber===[45,1800,3500][i]))
    if(fields.some(f=>!f.validity.valid)){
      note.textContent='Delay 30–7200 s · Brake 1–800 m/s · Bank −90° to 90°.'
      return
    }
    note.textContent='Computing the burn and descent…'
    timer=window.setTimeout(()=>void preview(id),ms)
  }
  contents.append(tag('div','Adjust ignition delay to aim for open water.','orbitHeading'),bar,grid,summary,note,footer)
  queue(0)
  buttons[0].focus({preventScroll:true})
  panel.scrollTop=0
  return ()=>{
    serial++
    clearTimeout(timer)
    map.dispose()
    panel.classList.remove('charting','moonPlan','homePlan')
    predict()
  }
}

export function capsuleControls(state:()=>State,send:(line:string)=>void,plan:()=>void){
  const release=button('separateCM'),home=button('homeOpen')
  const next=button('homeNext'),pull=button('openCanopy'),auto=button('chuteAuto')
  home.onclick=plan
  release.onclick=()=>send('separate')
  next.onclick=()=>send('nextentry')
  auto.onclick=()=>send('chutes '+(state().capsule?.automatic?0:1))
  pull.onclick=()=>send(state().capsule?.drogues===-1?'drogues':'mains')
  let demand:number|undefined
  const steer=(direction:number)=>{
    const c=state().capsule
    if(!c||c.drogues>=0)return
    demand=direction?Math.min(90,Math.max(-90,(demand??c.target)+direction*15)):0
    send('steerbank '+demand)
  }
  button('leftBank').onclick=()=>steer(-1)
  button('rightBank').onclick=()=>steer(1)
  button('levelCM').onclick=()=>steer(0)
  function draw(s:State,payload:number){
    const c=s.capsule
    if(!c||c.target===demand)demand=undefined
    const last=payload===1&&!s.journey&&!s.solids&&s.active===s.stages.length-1
    home.hidden=!last||!canPlan(s)
    release.hidden=!last||!!c||s.phase!=='flying'||isBurning(s)||s.thrust>0||s.height<80000||s.periapsis>45000||!s.period
    $('#entryKeys').hidden=!c||s.phase!=='flying'
    $('#entryData').hidden=!c
    if(!c)return
    $('#controls').hidden=$('#orbitData').hidden=true
    text('climb',s.vertical.toFixed(1)+' m/s')
    const wet=c.touch>=0
    text('thermalLabel',wet?'Tilt':'Heat · kW/m²')
    text('shieldLabel',wet?'Floats full':'Shield left')
    text('entryHeat',wet?c.heel.toFixed(1)+'°':(c.heat*.001).toFixed(1))
    text('shieldLeft',wet?String(c.floats.filter(f=>f.fill===1).length):Math.round(c.shield*100)+'%')
    $('#bankKeys').hidden=c.drogues>=0
    text('levelCM',Math.round(c.bank)+'°'+(Math.abs(c.target-c.bank)>.5?' → '+c.target+'°':''))
    button('levelCM').title='Target '+c.target+'° · G levels the capsule'
    button('leftBank').disabled=c.target<=-90
    button('rightBank').disabled=c.target>=90
    auto.hidden=c.mains>=0||c.failure
    text('chuteAuto',c.automatic?'Auto chutes':'Manual')
    pressed(auto,c.automatic)
    pull.hidden=c.automatic||auto.hidden
    pull.disabled=s.height>12000||s.vertical>=0
    text('openCanopy',c.drogues<0?'Drogues':'Mains')
    const label={coast:'To entry',entry:'To heat',hot:'Slowdown',braking:'Drogues',drogues:'Mains',
      mains:'To 150 m',final:'Splash',water:'To upright',splash:'Splash',landfall:'Land',lost:'Impact'}
    text('homeNext',c.failure?'Impact':!c.automatic&&!auto.hidden?'Advance':label[c.mode])
  }
  function key(k:string,repeat:boolean){
    if(k==='n'&&!home.hidden){if(!repeat)plan();return true}
    if(k==='enter'&&!release.hidden){if(!repeat)release.click();return true}
    if(!state().capsule||!['w','s','a','d','q','e','g','n','p','[',']','enter'].includes(k))return false
    if(!repeat&&state().phase==='flying'){
      if(k==='n')next.click()
      if(k==='a'||k==='d'||k==='g')steer(k==='a'?-1:k==='d'?1:0)
      if(k==='enter'&&!pull.hidden)pull.click()
    }
    return true
  }
  return {draw,key}
}
