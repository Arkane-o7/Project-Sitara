import type {Contact,Meeting,MeetingPath,Simulator,State} from './vehicle'
import {approaching,canPlan} from './vehicle'
import type {Fleet,Track} from './fleet'
import {mission,relative} from './fleet'
import type {Programme} from './programme'
import {$,action,button,clock,contents,distance,panel,tag,text} from './elements'

export function meetingResult(m:Meeting){
  if(m.mode==='cancelled')return 'Transfer stopped. Both vehicles keep flying.'
  if(m.mode==='failed')return 'Transfer lost. Check both vehicles in Fleet.'
  if(m.mode!=='complete')return 'Approaching flight '+m.target
  const measured=(n:number,min:number,unit:string)=>n<min?'under '+min+' '+unit:
    (n>1000&&unit==='m'?distance(n):n.toFixed(n<1?3:1)+' '+unit)
  return (m.matched?'Matched':'Missed')+' · Flight '+m.target+' · Aim '+distance(m.gap)+' behind. '+
    'Position error '+measured(m.miss,.001,'m')+', speed error '+measured(m.mismatch,.001,'m/s')+'.'
}

export function meetingHUD(s:State,f:Fleet|undefined,goal:number,won:boolean,p:Programme,contact?:Contact){
  const m=s.meeting
  const ship=f?.ships.find(t=>t.id===f.active)
  const single=goal===12
  const other=f?.ships.some(t=>t.id!==f.active&&t.phase==='flying'&&t.periapsis>=150000&&t.period>0&&
    !t.busLink&&!t.twins&&(!single||mission(p,t.id).ship.payload===6))
  const intro=button('meetStart')
  intro.dataset.action=other?'choose':'build'
  intro.hidden=!((goal===11||single&&s.busLink===0)&&ship&&!won&&canPlan(s)&&s.periapsis>=150000)
  intro.removeAttribute('aria-keyshortcuts')
  if(!intro.hidden){
    text('meetStart',other?'Choose target':'Build second rocket')
    text('advice',other?'Choose Meet in Fleet.':'Launch a second rocket.')
  }
  const bar=$('#meetControls')
  bar.hidden=true
  if(s.busLink&&!s.twins&&ship){
    intro.hidden=false
    intro.dataset.action='return'
    text('meetStart','Fly satellites')
    text('advice','Empty carrier · Flight '+s.busLink+' controls the pair.')
    return false
  }
  if(!m||!ship||s.twins)return false
  const target=f?.ships.find(t=>t.id===m.target)
  if(!target)return false
  const rel=relative(ship,target)
  if(!approaching(s)){
    if(m.mode==='complete'&&m.matched&&s.busLink===0&&contact?.id===m.target&&
        contact.state.busLink===0&&m.gap<=500&&canPlan(s)&&Math.abs(rel.range-m.gap)<20){
      const aligned=s.pairReady&&contact.state.pairReady
      intro.dataset.action=aligned?'unpack':'alignpair'
      intro.setAttribute('aria-keyshortcuts','Enter')
      intro.hidden=false
      text('meetStart',aligned?'Release both':'Align rockets')
      text('advice',aligned?'Enter releases both satellites.':'Enter turns both rockets outward.')
      return false
    }
    if(m.mode==='complete'&&s.tick<=m.arrival+3600&&!s.twins&&!s.journey&&!s.capsule)
      text('advice',(m.matched?'Matched':'Missed')+' · Flight '+m.target+' · '+distance(rel.range)+' away. See Flight log.')
    return false
  }
  bar.hidden=false
  $('#controls').hidden=true
  const departing=m.mode==='depart',braking=m.mode==='brake'
  const label=departing?'Depart':braking?'Brake':m.mode==='drift'?'Coast':'Verify'
  const next=s.tick<m.departure?'Ignition':s.tick<m.coast?'Cutoff':
    s.tick<m.coast+Math.floor((m.brake-m.coast)/2)?'Halfway':s.tick<m.brake-2400?'Turn':
    s.tick<m.brake?'Brake':s.tick<m.match?'Cutoff':'Arrival'
  const delta=departing||braking?Math.max(0,Math.hypot(...s.burn.request)-s.burn.delivered):0
  text('meetLeg',label+' · Flight '+m.target)
  text('meetRange',distance(rel.range)+' away')
  const speed=rel.closing
  text('meetVelocity',target.phase!=='flying'?'Target lost':
    (speed>=0?'Closing ':'Opening ')+Math.abs(speed).toFixed(Math.abs(speed)<10?2:0)+' m/s')
  text('meetDelta',departing||braking?Math.ceil(delta)+' m/s to burn':Math.floor(s.reserve)+' m/s left')
  text('meetNext',next)
  text('advice',target.phase==='flying'?'Aim '+distance(m.gap)+' behind. N advances. X cancels.':'Target lost. X stops the transfer.')
  return true
}

export function meetingPanel(sim:Simulator,s:State,target:Track,name:string,range:number,
    show:(path?:MeetingPath)=>void,commit:(line:string)=>Promise<void>,docking=false){
  panel.classList.add('charting','meetPlan')
  const heading=tag('div','Flight '+target.id+' · '+name+' · '+distance(range)+' away','meetHeading')
  const legend=tag('div','','meetLegend')
  legend.append(tag('span','Your path'),tag('span','Target'),tag('span','Arrival'))
  const grid=tag('div','','meetGrid')
  const values=tag('dl','','meetStats')
  const note=tag('p')
  note.id='meetNote'
  note.setAttribute('role','status')
  const foot=tag('div','','burnFooter')
  const fly=action('Start transfer',()=>void accept(),'bright')
  fly.id='flyMeet'
  foot.append(fly)
  function choice(id:string,title:string,options:[number,string][],selected:number){
    const label=tag('label')
    const field=tag('select')
    field.id=id
    for(const [seconds,label] of options)field.add(new Option(label,String(seconds)))
    field.value=String(selected)
    field.onchange=()=>queue()
    label.append(tag('span',title),field)
    grid.append(label)
    return field
  }
  const wait=choice('meetDelay','Depart in',[[60,'1 min'],[80,'80 s'],[300,'5 min'],[900,'15 min'],[1800,'30 min'],[3600,'1 hour']],80)
  const trim=choice('meetTrim','Travel time',[[-300,'−5 min'],[-120,'−2 min'],[0,'Normal'],[120,'+2 min'],[300,'+5 min']],docking?300:0)
  const gap=choice('meetGap','Aim behind',(docking?[225,500]:[225,500,1500,5000,20000]).map(v=>[v,distance(v)]),docking?225:500)
  contents.append(heading,legend,grid,values,note,foot)
  let revision=0,waiting=false,closed=false,sending=false,command='',timer=0
  function write(...items:[string,string][]){
    values.replaceChildren()
    for(const [label,value] of items)values.append(tag('dt',label),tag('dd',value))
  }
  function queue(){
    revision++
    command=''
    fly.disabled=true
    note.textContent='Flying both orbits in preview…'
    write(['Departure','…'],['Braking','…'],['Fuel left','…'],['Arrival in','…'])
    show()
    clearTimeout(timer)
    if(!waiting)timer=window.setTimeout(()=>void solve(),120)
  }
  async function solve(){
    if(closed||sending)return
    const id=revision
    waiting=true
    const args=[target.id,wait.value,trim.value,gap.value].join(' ')
    try{
      const response=await sim.request('previewmeet '+args)
      if(id!==revision||closed)return
      const m=response.meeting
      if(response.result||!m){
        write(['Available',Math.floor(s.reserve)+' m/s'])
        note.textContent=response.message||'This flight core cannot plan a rendezvous.'
        return
      }
      const cost=(n:number)=>Math.round(n)+' m/s'
      write(['Departure',cost(Math.hypot(...m.first))],['Braking',cost(Math.hypot(...m.second))],
        ['Fuel left',cost(m.reserve)],['Arrival in',clock((m.arrival-s.tick)*.05)])
      note.textContent='Two burns use '+cost(m.cost)+'. Closest pass '+distance(m.closest)+
        '. Target must keep coasting.'
      command='meet '+args
      fly.disabled=false
      show(m)
    }catch(e){
      if(!closed&&id===revision)note.textContent=String(e)
    }finally{
      waiting=false
      if(!closed&&id!==revision)void solve()
    }
  }
  async function accept(){
    if(!command||closed||waiting||sending)return
    sending=true
    fly.disabled=wait.disabled=trim.disabled=gap.disabled=true
    try{await commit(command)}
    catch(e){note.textContent=String(e)}
    finally{
      sending=false
      fly.disabled=wait.disabled=trim.disabled=gap.disabled=false
    }
  }
  queue()
  panel.scrollTop=0
  wait.focus({preventScroll:true})
  return ()=>{
    closed=true
    clearTimeout(timer)
    panel.classList.remove('charting','meetPlan')
  }
}
