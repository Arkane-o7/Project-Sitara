import './systems.css'
import {selector as $} from './platform'
import type {Command,Habitat,Pilot,Snapshot} from './pilot'
import {circuits,warnings} from './circuits'
import {time} from './telemetry'

function inhibit(s:Snapshot,bit:number){
  if(s.paused)return 'Resume to operate switches.'
  if(['failed','scrub'].includes(s.phase))return 'Flight ended. Readings are frozen.'
  if(s.releaseTick===null||s.phase==='ascent')return 'Switches locked until upper stage release.'
  if(!s.habitat.service&&(bit===128||bit===1))return 'Service module disconnected.'
  return ''
}

const value=(node:HTMLElement,line:string)=>{
  if(node.textContent!==line)node.textContent=line
}
const field=(id:string,line:string)=>value($(id),line)
const pct=(n:number)=>Math.round(n*100)+'%'
function meters(h:Habitat){
  const charge=(id:string,stored:number,capacity:number,on:boolean)=>{
    const bar=$<HTMLMeterElement>('#bar'+id)
    bar.value=stored/capacity
    bar.parentElement!.classList.toggle('active',on)
    field('#sys'+id,(on?'In use · ':'')+pct(bar.value))
  }
  charge('SM',h.serviceJ,h.serviceCapacityJ,!h.reserve)
  charge('CM',h.cabinJ,h.cabinCapacityJ,h.reserve)
  const sky=h.external?'Ground supply':h.illumination===0?'Earth shadow':h.illumination<1?'Partial eclipse':'Sunlit'
  field('#sysLight',sky+' · Array '+pct(h.deployed))
  field('#sysSun',Math.round(h.supplyW)+' W')
  field('#sysDraw',Math.round(h.drawnW)+' W')
  field('#flowName',h.batteryW>0?'Charging':h.batteryW<0?'Discharging':'Battery idle')
  field('#sysFlow',(h.batteryW>0?'+':'')+Math.round(h.batteryW)+' W')
  const crew=[1,2,3].filter(n=>h.asleep&(1<<(n-1)))
  field('#sysCrew',crew.length?'Resting · 0'+crew.join(', 0'):'All crew awake')
  const read=(id:string,line:string,bit=0)=>{
    const node=$('#sys'+id)
    value(node,line)
    node.classList.toggle('caution',!!(bit&h.alarms))
  }
  read('Air',(h.airPa/1000).toFixed(2)+' kPa',16)
  read('O2',(h.o2Pa/1000).toFixed(2)+' kPa',4)
  read('CO2',h.co2Pa.toFixed(1)+' Pa',8)
  read('Temp',(h.kelvin-273.15).toFixed(1)+' °C',32)
  read('RH',(h.humidity*100).toFixed(1)+'%',64)
  read('Water',h.waterKg.toFixed(2)+' kg',256)
  read('Bottle',h.oxygenKg.toFixed(2)+' kg',128)
  read('Scrub',h.scrubKg.toFixed(2)+' kg',512)
  read('Radio',h.radio?'On':'Off')
}

export function cabinSystems(pilot:Pilot,act:(key:Command,value?:number)=>Promise<void>){
  const button=$<HTMLButtonElement>('#showSystems'),panel=$<HTMLDialogElement>('#systems')
  const rate=$<HTMLSelectElement>('#systemsRate'), pause=$<HTMLButtonElement>('#systemsPause')
  const alert=$('#systemWarnings'),ack=$<HTMLButtonElement>('#systemsAck')
  for(const option of $<HTMLSelectElement>('#rate').options)rate.append(option.cloneNode(true))
  let guard=false,row=0,pending=false,signature=''
  const keys=circuits.map(([id,title],i)=>{
    const b=document.createElement('button')
    b.id='circuit'+id
    b.setAttribute('role','switch')
    b.setAttribute('aria-label',title)
    b.setAttribute('aria-describedby','sysHint')
    const lever=document.createElement('span')
    lever.setAttribute('aria-hidden','true')
    b.append(document.createTextNode(title),lever)
    b.onfocus=()=>{if(row!==i){guard=false;row=i;refresh()}}
    b.onclick=()=>{
      if(row!==i){guard=false;row=i}
      const f=pilot.state
      if(pending||inhibit(f,id)){refresh();return}
      const on=!!(f.habitat.switches&id)
      if(id===64&&on&&!guard){guard=true;refresh();return}
      issue('circuit',on?-id:id)
    }
    $('#breakers').append(b)
    return b
  })
  function issue(action:Command,n=0){
    guard=false
    if(pending)return
    pending=true
    void act(action,n).finally(()=>{pending=false;refresh()})
  }
  function refresh(){
    const f=pilot.state,h=f.habitat
    const fresh=h.alarms&~h.ack
    const label=h.alarms?(fresh?'Warning · ':'Acknowledged · ')+warnings(h.alarms):'No cautions'
    if(signature!==label){
      signature=label
      const mark=$('i',button)
      mark.hidden=!h.alarms
      value(mark,fresh?'!':'•')
      button.classList.toggle('caution',!!h.alarms)
      button.setAttribute('aria-label','Cabin systems'+(h.alarms?' · '+label:''))
      button.title='Cabin systems · F4'+(h.alarms?' · '+label:'')
    }
    if(!panel.open)return
    field('#sysTime',time(f.met))
    field('#sysSpeed',f.paused?'Paused':'Clock '+f.rate+'×'+(f.rate<f.requested?' · limited':''))
    alert.classList.toggle('caution',!!h.alarms)
    value(alert,label)
    ack.disabled=!fresh||!h.powered||!!inhibit(f,0)
    value(pause,f.paused?'Resume':'Pause')
    rate.value=String(f.requested).replace(/^0\./,'.')
    $('#sysValues').hidden=!h.powered
    $('#sysBlackout').hidden=h.powered
    if(h.powered)meters(h)
    else field('#sysRestore',h.switches&64?'Check the reserve selector and solar feed.':
        'Close the main bus to restore instrument power.')
    for(const [i,b] of keys.entries()){
      const id=circuits[i][0],on=!!(h.switches&id)
      b.setAttribute('aria-disabled',String(!!inhibit(f,id)))
      b.setAttribute('aria-checked',String(on))
      b.classList.toggle('guard',guard&&id===64)
      value($('span',b),guard&&id===64?'Cut power?':on?'On':'Off')
    }
    const hint=$('#sysHint')
    hint.classList.toggle('caution',guard)
    value(hint,guard?'Press Main bus again to cut power. Esc or another switch cancels.':
      inhibit(f,circuits[row][0])||circuits[row][2])
  }
  function show(){
    if(button.hidden)return
    guard=false
    panel.showModal()
    refresh()
    keys[row].focus({preventScroll:true})
    panel.scrollTop=0
  }
  function back(){
    guard=false
    panel.close()
    $('canvas').focus({preventScroll:true})
  }
  button.onclick=show
  $('#systemsBack').onclick=back
  pause.onclick=()=>issue(pilot.state.paused?'resume':'pause')
  rate.onchange=()=>issue('rate',Number(rate.value))
  ack.onclick=()=>issue('acknowledge')
  panel.oncancel=e=>{
    e.preventDefault()
    if(guard){guard=false;refresh()}else back()
  }
  panel.onkeydown=e=>{
    e.stopPropagation()
    if(e.altKey||e.ctrlKey||e.metaKey)return
    const key=e.key.toLowerCase()
    if(e.repeat&&['enter',' ','z','f4'].includes(key)){e.preventDefault();return}
    if(key==='f4'){e.preventDefault();back();return}
    if(key==='escape'){
      e.preventDefault()
      if(guard){guard=false;refresh()}else back()
      return
    }
    if(e.target===rate)return
    if(['arrowup','arrowdown'].includes(key)){
      e.preventDefault()
      keys[(row+keys.length+(key==='arrowdown'?1:-1))%keys.length].focus()
    }else if(key==='z'){e.preventDefault();ack.click()}
    else if(key===' '){e.preventDefault();pause.click()}
    else if(['1','2','3'].includes(key)){e.preventDefault();issue('rate',[1,10,1000][Number(key)-1])}
  }
  return {
    refresh(enabled:boolean){
      button.hidden=!enabled||!pilot.state.boarded
      if(button.hidden&&panel.open)back()
      refresh()
    },
    open:()=>panel.open,show
  }
}
