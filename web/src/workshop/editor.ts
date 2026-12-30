import {$,action,button,clock,input,pressed,select,tag,tell,text} from './elements'
import {missions,type Archive} from './programme'
import {stage,tanks,payloads,type Design,type State} from './vehicle'

interface Hooks {
  compare:(design:Design,apply:(n:number)=>void)=>void
  build:(design:Design)=>Promise<State>
  render:(design:Design,s:State)=>void
  fail:(e:unknown)=>void
}

const shapes=[
  'M6 26V13Q6 6 12 2Q18 6 18 13V26ZM6 20H18M6 17H18',
  'M5 2H19V23H5ZM5 6H19M5 19H19M9 23L7 27H17L15 23',
  'M5 3H19V21H5ZM5 8H19M5 18H19M10 21L8 27H16L14 21',
  'M3 25V9L6 3L9 9V25ZM15 25V9L18 3L21 9V25ZM3 20H9M15 20H21'
]
function icon(kind:number){
  const box=tag('i')
  box.setAttribute('aria-hidden','true')
  box.innerHTML='<svg viewBox="0 0 24 30"><path d="'+shapes[kind]+'"/></svg>'
  return box
}

export function editor(archive:Archive,hooks:Hooks){
  const p=archive.data
  let d=p.current,selected=0,serial=0,pending=false
  let state:State
  const history:{ship:Design,key:number}[]=[]
  const root=$('#editor'),parts=$('#partEditor')
  const launch=button('launch')
  function save(){
    p.current=d
    archive.write()
    if(archive.problem)tell(archive.problem)
  }
  function preflight(s:State){
    text('mass',(s.mass/1000).toFixed(1)+' t')
    text('metres',Math.max(s.length,s.parts?0:s.solids?25.75:0).toFixed(1)+' m')
    text('ratio',s.twr.toFixed(2))
    text('budget',(s.deltaV/1000).toFixed(2)+' km/s')
    const heavy=s.twr<=1
    const low=s.twr<1.15
    const warning=heavy?(d.coreDelay?'Too heavy. Start at liftoff or reduce fuel.':'Too heavy. Add engines or reduce fuel.'):
      low?(d.coreDelay?'Slow lift. Check core timing.':'Slow lift. Try an extra engine.'):
      p.goal===12&&d.payload!==6?'Fit a docking satellite.':
      p.goal===12&&s.deltaV<10800?'Try Sangam 01 for more fuel.':
      p.goal===12?'Fleet launch · One satellite per flight.':
      p.goal===11&&s.deltaV<10800?'Try Aaroh 01 for more fuel.':
      p.goal===11?'Fleet launch · '+(p.fleet.last?.ships.some(t=>t.phase==='flying'&&t.periapsis>=150000)?'Meet in orbit':'Park in orbit'):
      p.goal===10&&d.payload!==1?'Select Return capsule.':
      p.goal===10&&s.deltaV<8100?'Use Sagar 01 in My rockets for orbital return.':
      p.goal===9&&d.payload!==5?'Select the Moon lander.':
      (p.goal===6||p.goal===9)&&p.fleet.enabled&&p.fleet.last&&p.fleet.last.clock>41472000?'Launch solo for the lunar window.':
      (p.goal===6||p.goal===9)&&d.start!==40800&&d.start!==54000&&!p.fleet.enabled?'Try Evening to line up with the Moon.':
      p.goal===8&&p.fleet.enabled?'Long transfer · launches solo.':
      p.goal===8&&d.payload!==0?'Choose the survey probe.':
      p.goal===8&&d.start!==66000?'Try Midnight for a Mars departure.':
      p.goal===8&&s.deltaV<13900?'Try Lohit 01 for more fuel.':
      p.goal===7&&d.payload!==3?'Fit the science lab to go outside.':
      p.goal===7&&s.deltaV<8400?'Try Vihari 01 under My rockets for more lift.':
      p.goal===5&&d.payload!==4?'Fit Twin satellites to dock.':
      p.goal===2&&d.payload!==3?'Fit the science lab for this mission.':
      p.goal===1&&s.deltaV<7800?'Short on speed. Try adding a cryogenic stage.':
      'Ready to launch'
    $('#status').classList.toggle('warn',warning!=='Ready to launch'&&!warning.startsWith('Fleet launch'))
    $('#ratio').classList.toggle('warn',low)
    if(warning==='Ready to launch'&&p.fleet.enabled&&p.fleet.last){
      const shared=tag('span','Fleet · '+clock(p.fleet.last.clock*.05))
      shared.id='sharedTime'
      shared.title='Programme time. All other spacecraft keep flying.'
      $('#status').replaceChildren(shared)
    }else text('status',warning==='Ready to launch'&&p.fleet.enabled?'Fleet launch':warning)
    $('#budget').title=d.coreDelay===-1?'Ideal Δv assumes ignition at booster burnout.':'Ideal speed change at full power in vacuum.'
    button('handLaunch').disabled=launch.disabled=heavy
    launch.title=heavy?warning:'Launch this design'
  }
  async function evaluate(){
    pending=true
    button('handLaunch').disabled=launch.disabled=true
    const revision=++serial
    const ship=structuredClone(d)
    try{
      const s=await hooks.build(ship)
      if(revision!==serial)return
      state=s
      hooks.render(ship,s)
      preflight(s)
      pending=false
    }catch(e){hooks.fail(e)}
  }
  function checkpoint(){
    history.push({ship:structuredClone(d),key:selected})
    if(history.length>100)history.shift()
    button('undo').disabled=false
  }
  function commit(focus?:string){
    save()
    layout(focus)
    return evaluate()
  }
  function update(change:()=>void,focus?:string){
    checkpoint()
    change()
    commit(focus)
  }
  function choose(key:number,open=true){
    selected=key<0?-1:key
    root.classList.toggle('editing',open)
    layout(open?'part-'+selected:undefined)
    if(open){
      $('#configure').scrollTop=0
      if(getComputedStyle($('#build')).display==='none')button('closePart').focus({preventScroll:true})
    }
  }
  function switchPart(from:number,to:number){
    if(from===to||!d.stages[from]||!d.stages[to])return
    update(()=>{
      const [picked]=d.stages.splice(from,1)
      d.stages.splice(to,0,picked)
      selected=to
    },'part-'+to)
  }
  function drawStack(){
    const stack=$('#stack')
    stack.replaceChildren()
    function item(key:number,kind:number,title:string,detail:string){
      const b=action('',()=>choose(key),'unit')
      b.id='part-'+key
      b.dataset.key=String(key)
      const copy=tag('span')
      copy.append(tag('strong',title),tag('small',detail))
      if(key>=0&&key<99){
        b.draggable=true
        b.ondragstart=e=>e.dataTransfer?.setData('application/x-sitara-stage',String(key))
        b.ondragover=e=>{
          if(e.dataTransfer?.types.includes('application/x-sitara-stage')){
            e.preventDefault()
            b.classList.add('drop')
          }
        }
        b.ondragleave=()=>b.classList.remove('drop')
        b.ondrop=e=>{
          e.preventDefault()
          b.classList.remove('drop')
          const value=e.dataTransfer?.getData('application/x-sitara-stage')
          if(value)switchPart(Number(value),key)
        }
      }
      const arrow=tag('em','›','chevron')
      arrow.setAttribute('aria-hidden','true')
      b.append(icon(kind),copy,arrow)
      pressed(b,key===selected)
      stack.append(b)
    }
    item(99,0,payloads[d.payload],'Payload')
    for(let i=d.stages.length-1;i>=0;i--){
      const s=d.stages[i]
      item(i,s.tank,'Stage '+(i+1)+' · '+tanks[s.tank],i===0&&d.coreDelay?(d.coreDelay<0?'Pilot start · I':'Start T+'+d.coreDelay+' s')+' · '+s.fill+'%':
        s.engines+' engine'+(s.engines===1?'':'s')+' · '+s.fill+'% fuel')
    }
    item(-1,3,d.boosters?d.boosters+' solid boosters':'Add boosters',d.boosters?'Ignite at launch':'Optional lift')
    button('add').disabled=d.stages.length>=6
    button('undo').disabled=history.length===0
  }
  function layout(focus?:string){
    input('name').value=d.name
    select('goal').value=String(p.goal)
    text('brief',missions[p.goal].brief)
    drawStack()
    parts.replaceChildren()
    function options(id:string,title:string,names:string[],value:number,set:(index:number)=>void){
      const label=tag('label',title,'partLine')
      label.htmlFor=id
      const sel=tag('select')
      sel.id=id
      names.forEach((name,index)=>sel.add(new Option(name,String(index),false,index===value)))
      sel.onchange=()=>update(()=>set(Number(sel.value)),id)
      parts.append(label,sel)
    }
    function choices(id:string,title:string,numbers:number[],value:number,set:(n:number)=>void){
      const rail=tag('div','','rail')
      rail.setAttribute('role','group')
      rail.setAttribute('aria-label',title)
      for(const n of numbers){
        const key=id+'-'+n
        const b=action(n===0?'None':String(n),()=>{if(value!==n)update(()=>set(n),key)})
        b.id=key
        pressed(b,value===n)
        rail.append(b)
      }
      parts.append(tag('div',title,'partLine'),rail)
    }
    if(selected===99){
      text('sectionNo','Payload')
      text('partTitle',payloads[d.payload])
      parts.append(tag('p',['A lightweight probe for your first orbital flight.','Separate this uncrewed capsule after a braking burn. Steer through entry and open its parachutes.',
        'A service module and capsule for heavier lifts.','An orbital payload for heavy launchers.',
        'Deploy two 220 kg satellites and dock them in orbit. Includes a carrier and split fairing.',
        'A 1,320 kg robotic lander with four throttleable engines. Release from low lunar orbit.',
        'One 220 kg satellite. Launch another, meet at 225 or 500 m, then release both.'][d.payload]))
      options('payload','Payload',payloads.slice(0,7),d.payload,n=>d.payload=n)
    }else if(selected<0){
      text('sectionNo','Lift support')
      text('partTitle','Solid boosters')
      parts.append(tag('p','Boosters fire for 135 s. Drop them when empty.'))
      choices('boosters','Symmetric mounts',[0,2,4],d.boosters,n=>{d.boosters=n;if(!n)delete d.coreDelay})
    }else{
      const part=d.stages[selected]
      text('sectionNo','Stage '+(selected+1)+' of '+d.stages.length)
      text('partTitle',tanks[part.tank])
      parts.append(tag('p',part.tank===1?'High thrust for leaving the pad. More engines burn fuel faster.':
        'Efficient in space. Keep it above the heavier liquid stage.'))
      options('tank','Tank & engine family',tanks.slice(1),part.tank-1,n=>part.tank=n+1)
      choices('engines','Engines',[1,2,3,4],part.engines,n=>part.engines=n)
      const line=tag('label','Fuel load','partLine')
      line.htmlFor='fill'
      const level=tag('output',part.fill+'%')
      line.append(level)
      const slider=tag('input')
      slider.type='range'
      slider.min='5'
      slider.max='100'
      slider.value=String(part.fill)
      slider.id='fill'
      let dragging=false
      slider.oninput=()=>{
        if(!dragging)checkpoint()
        dragging=true
        part.fill=slider.valueAsNumber
        level.textContent=part.fill+'%'
        drawStack()
        void evaluate()
      }
      slider.onchange=()=>{dragging=false;save()}
      parts.append(line,slider)
      const actions=tag('div','','rail sectionActions')
      const arrow=(up:boolean)=>{
        const to=selected+(up?1:-1)
        const b=action(up?'↑':'↓',()=>switchPart(selected,to))
        b.disabled=!d.stages[to]
        b.title=up?'Move toward payload':'Move toward base'
        b.setAttribute('aria-label',b.title)
        return b
      }
      const remove=action('Remove',()=>update(()=>{
        d.stages.splice(selected,1)
        selected=Math.max(0,selected-1)
      }),'remove')
      remove.disabled=d.stages.length===1
      remove.style.flex='2'
      actions.append(arrow(true),arrow(false),remove)
      parts.append(actions)
    }
    if(d.boosters&&selected<=0){
      const current=d.coreDelay??0
      function setStart(n:number){
        if(!n)delete d.coreDelay
        else d.coreDelay=n
      }
      const label=tag('label','Liquid core start','partLine')
      label.htmlFor='coreDelay'
      const selectTime=tag('select')
      selectTime.id='coreDelay'
      function addTime(t:number,title:string){
        selectTime.add(new Option(title,String(t),false,t===current))
      }
      addTime(0,'At liftoff')
      addTime(current>0?current:111,'Set a timer')
      addTime(-1,'Pilot starts · I')
      selectTime.onchange=()=>update(()=>setStart(Number(selectTime.value)),'coreDelay')
      const test=action('Compare starts',()=>{
        if(pending){tell('Updating launch checks. Try again in a moment.');return}
        hooks.compare(d,n=>{
          if(n!==current)update(()=>setStart(n),'compareStarts')
        })
      })
      test.id='compareStarts'
      test.setAttribute('aria-haspopup','dialog')
      const timing=tag('div','','startOptions')
      timing.append(selectTime)
      if(current>0){
        const time=tag('label','s')
        const seconds=tag('input')
        seconds.id='coreSeconds'
        seconds.setAttribute('aria-label','Core start in seconds after liftoff')
        seconds.type='number'
        seconds.inputMode='numeric'
        seconds.min='1'
        seconds.max='135'
        seconds.step='1'
        seconds.value=String(current)
        seconds.onchange=()=>{
          const n=seconds.valueAsNumber
          if(!Number.isInteger(n)||n<1||n>135){
            seconds.value=String(current)
            tell('Choose a whole second from 1 to 135.')
          }else if(n!==current)update(()=>setStart(n),'coreSeconds')
        }
        seconds.onkeydown=e=>{
          if(e.key==='Enter'){e.preventDefault();seconds.blur()}
        }
        time.prepend(seconds)
        timing.append(time)
      }
      parts.append(label,timing,test)
      if(current===-1)parts.append(tag('p','Time pauses at 111 s. Start with I. Ideal Δv assumes a start at booster burnout.'))
      // Keep timing visible on the first stage above the less frequent reorder controls.
      const end=parts.querySelector('.sectionActions')
      if(end)parts.append(end)
    }
    if((p.fleet.enabled||p.goal===11||p.goal===12)&&p.fleet.last&&p.goal!==8){
      const shared=tag('p','Launch time follows the fleet. All spacecraft keep flying.')
      parts.append(shared)
    }else options('epoch','Launch light',['Dawn','Morning','Late morning','Noon','Evening','Night','Midnight'],
      [0,7200,10800,18000,40800,54000,66000].indexOf(d.start),i=>d.start=[0,7200,10800,18000,40800,54000,66000][i])
    if(focus){
      const target=document.getElementById(focus)
      target?.focus({preventScroll:true})
      if(target&&['coreSeconds','coreDelay','compareStarts'].includes(focus))
        target.scrollIntoView({block:'nearest'})
    }
  }
  button('closePart').onclick=()=>{root.classList.remove('editing');button('part-'+selected).focus()}
  button('add').onclick=()=>{
    if(d.stages.length===6)return
    update(()=>{
      selected=d.stages.length
      d.stages.push(stage(2))
      root.classList.add('editing')
    },'part-'+d.stages.length)
    $('#configure').scrollTop=0
  }
  input('name').onchange=()=>{
    d.name=input('name').value.trim()||'My rocket'
    input('name').value=d.name
    save()
  }
  select('goal').onchange=()=>{
    p.goal=Number(select('goal').value)
    if(p.goal===8){
      update(()=>{d.start=66000;d.payload=0},'goal')
      tell('Survey probe and midnight launch selected. Lohit 01 is ready in My rockets.')
      return
    }
    if(p.goal===12&&d.payload!==6){
      update(()=>{d.payload=6},'goal')
      tell('Docking satellite fitted. Each launch joins the fleet.')
      return
    }
    if(p.goal===10&&d.payload!==1){
      update(()=>{d.payload=1},'goal')
      return
    }
    if(p.goal===9){
      update(()=>{if(!(p.fleet.enabled&&p.fleet.last))d.start=40800;d.payload=5},'goal')
      return
    }
    if(p.goal===6&&!(p.fleet.enabled&&p.fleet.last)&&d.start!==40800){
      update(()=>{d.start=40800},'goal')
      tell('Evening launch selected for the lunar crossing.')
      return
    }
    if(p.goal===7&&d.payload!==3){
      update(()=>{d.payload=3},'goal')
      tell('Lab fitted · For a tested launcher use My rockets → Vihari 01')
      return
    }
    if(p.goal===5&&d.payload!==4){
      update(()=>{d.payload=4},'goal')
      return
    }
    text('brief',missions[p.goal].brief)
    if(!pending)preflight(state)
    save()
  }
  button('undo').onclick=()=>{
    const before=history.pop()
    if(before){d=before.ship;selected=before.key;commit('undo')}
  }
  function load(ship:Design,leaveBay=false){
    if(leaveBay){
      history.length=0
      button('undo').disabled=true
    }else checkpoint()
    d=structuredClone(ship)
    selected=0
    root.classList.remove('editing')
    return commit()
  }
  function start(){
    layout()
    return evaluate()
  }
  function custom(ship:Design){
    d=structuredClone(ship)
    selected=0
    save()
    return evaluate()
  }
  function invalidate(){
    ++serial
    pending=true
    button('handLaunch').disabled=launch.disabled=true
  }
  return {start,load,custom,invalidate,choose,ready:()=>!pending&&state.twr>1,design:()=>d,current:()=>state,save}
}
