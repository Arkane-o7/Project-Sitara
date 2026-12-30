import './radio.css'
import {decodeKey,hint} from './keyboard'
import {contact,type Panel} from './contact'
import {selector as $} from './platform'
import type {Command,Pilot} from './pilot'
import {warnings} from './circuits'

function write(node:Element,text:string){
  if(node.textContent!==text)node.textContent=text
}
function attr(node:Element,name:string,value:string){
  if(node.getAttribute(name)!==value)node.setAttribute(name,value)
}

function siteRow(){
  const el=document.createElement('div')
  el.innerHTML=`<h4><span></span><b></b></h4>
  <div class="linkSky">
   <svg viewBox="-60 -64 120 124" aria-hidden="true">
    <g fill="none" stroke="currentColor"><circle r="46"/><circle r="23" opacity=".43"/>
     <path d="M0-46V46M-46 0H46" opacity=".43"/>
    </g>
    <text y="-51" text-anchor="middle" fill="currentColor">N</text>
    <line x1="0" y1="0"/><rect width="8" height="8" x="-4" y="-4"/>
   </svg>
   <div><div class="linkAngles"></div><div class="linkDistance"></div><strong></strong><div class="linkLag"></div></div>
  </div>`
  $('#linkSites').append(el)
  const label=$('h4 span',el),state=$('h4 b',el),angles=$('.linkAngles',el),distance=$('.linkDistance',el)
  const edge=$('strong',el),lag=$('.linkLag',el)
  const marker=el.querySelector('rect')!,line=el.querySelector('line')!
  return (row:Panel['sites'][number])=>{
    attr(el,'data-status',row.linked?'linked':row.visible?'visible':'below')
    write(label,row.name)
    write(state,row.label)
    const x=(row.position.x*46).toFixed(2),y=(row.position.y*46).toFixed(2)
    attr(line,'x2',x)
    attr(line,'y2',y)
    attr(marker,'transform','translate('+x+' '+y+')')
    write(angles,'El '+row.angle+' · Az '+row.bearing)
    write(distance,row.distance+' · '+row.light+' light time')
    write(edge,row.forecast)
    write(lag,row.delay?'Delivery '+row.delay:'')
  }
}

function packetRow(el:HTMLElement){
  const fields=[['pressure','Pressure'],['co2','CO₂'],['charge','Charge'],['temperature','Cabin'],['load','Bus load']] as const
  el.innerHTML='<h3><b></b><span></span></h3><p></p><dl></dl><div class="radioTrace"><span></span><strong></strong></div>'
  const name=$('h3 b',el),when=$('h3 span',el),empty=$('p',el),list=$('dl',el)
  const trace=$('.radioTrace',el),stamps=$('.radioTrace span',el),alert=$('strong',el)
  const data=fields.map(([key,label])=>{
    const field=document.createElement('div')
    const term=document.createElement('dt'),value=document.createElement('dd')
    term.textContent=label
    field.append(term,value)
    list.append(field)
    return (packet:NonNullable<Panel['source']>)=>write(value,packet[key])
  })
  return (packet:Panel['source'],fallback:string,hint:string)=>{
    list.hidden=trace.hidden=!packet
    empty.hidden=!!packet
    write(name,packet?.status??fallback)
    write(when,packet?[packet.receiver,packet.age?'Age '+packet.age:''].filter(Boolean).join(' · '):'')
    attr(name,'data-status',packet?.status??'')
    if(!packet){
      write(empty,hint)
      // Do not retain hidden measurements when changing roles or flights.
      for(const dd of list.querySelectorAll('dd'))write(dd,'')
      write(stamps,'')
      write(alert,'')
      return
    }
    for(const update of data)update(packet)
    write(stamps,'Sample '+packet.at+(packet.reception?' · Received '+packet.reception:''))
    write(alert,warnings(packet.alarms)||'No alarms')
    alert.classList.toggle('caution',!!packet.alarms)
  }
}

export function orbitalRadio(pilot:Pilot,act:(key:Command,value?:number)=>Promise<void>,
    notify:(text:string,lifetime?:'paused')=>void,save:()=>Promise<string>,review:()=>void,toRoom:()=>Promise<void>){
  const panel=$<HTMLDialogElement>('#radio')
  const button=$('#showRadio'),send=$<HTMLButtonElement>('#radioSend'),role=$('#radioRole')
  const room=$('#radioRoom')
  const status=$('#radioMessage'),confirmation=$('#radioConfirm')
  const pause=$('#radioPause'),rate=$<HTMLSelectElement>('#radioRate')
  const route=Array.from(panel.querySelectorAll<HTMLButtonElement>('#radioRoute button'))
  const steps=Array.from(panel.querySelectorAll<HTMLElement>('#radioSteps li'))
  const sites=[siteRow(),siteRow()]
  const source=packetRow($('#radioSource')),reply=packetRow($('#radioReply'))
  for(const option of $<HTMLSelectElement>('#rate').options)rate.append(option.cloneNode(true))
  let selected=0,pending=false,lastTick=-1,crewReview=false,fromChair=false
  const confirm=(text:string)=>{
    write(confirmation,text)
    lastTick=Number(pilot.state.tick)
  }
  function refresh(live=true){
    const f=pilot.state,n=f.network
    button.hidden=!live||!n.active
    if(button.hidden){
      if(panel.open){
        crewReview=!live&&f.role===1
        panel.close()
      }
      if(live)crewReview=false
      return
    }
    const waiting=n.stage==='readback'
    button.classList.toggle('caution',waiting)
    attr(button,'aria-label',waiting?'Orbital radio · Crew reply requested':'Orbital radio')
    write($('span',button),hint(waiting?'Reply · T':'Radio · T'))
    write($('b',button),waiting?'Reply':'Radio')
    const opening=!panel.open
    if(opening&&f.role!==6&&!crewReview)return
    if(opening){
      crewReview=false
      if(!fromChair)selected=n.route
      fromChair=false
      confirm('')
    }
    const view=contact(f)
    if(!view.selectable)selected=n.route
    if(lastTick>=0&&confirmation.textContent&&Math.abs(Number(f.tick)-lastTick)>240)confirm('')
    write($('#radioClock'),view.time)
    write($('#radioSpeed'),view.speed)
    write($('#radioJob'),view.ground?'Ground':'Crew')
    write($('#carrier'),view.link)
    write(status,view.guidance)
    write(pause,f.paused?'Resume':'Pause')
    write(role,hint(view.ground?'Switch to crew · K':'Switch to ground · K'))
    write(room,hint('Control room · B'))
    attr(room,'aria-disabled',String(f.paused&&!view.ground))
    write(send,view.caption)
    attr(send,'aria-disabled',String(!view.command))
    attr(role,'aria-disabled',String(f.paused))
    attr($('#radioFlight'),'aria-disabled',String(f.paused&&view.ground))
    if(Number(rate.value)!==f.requested)rate.value=String(f.requested).replace(/^0\./,'.')
    for(const [i,b] of route.entries()){
      attr(b,'aria-pressed',String(i===selected))
      attr(b,'aria-disabled',String(!view.selectable))
    }
    for(const [i,item] of steps.entries()){
      write($('span',item),view.steps[i])
      item.classList.toggle('complete',i<view.count)
      attr(item,'aria-current',i===view.count?'step':'false')
    }
    for(const [i,site] of view.sites.entries())sites[i](site)
    source(view.source,view.ground?'No telemetry':'Instruments offline',
      view.ground?'No complete packet received.':'From flight, open F4 to restore power.')
    reply(view.reply,'Crew reply',view.ground?'No reply received.':'No reply available.')
    if(opening){
      panel.showModal()
      send.focus({preventScroll:true})
      panel.scrollTop=0
    }
  }

  const issue=async(key:Command,value=0)=>{
    if(pending)return
    pending=true
    confirm('')
    try{await act(key,value)}finally{pending=false}
  }
  function show(){
    if(!pilot.state.network.active)return
    if(pilot.state.paused){notify('Resume before changing station.','paused');return}
    void issue('role',6)
  }
  async function exit(){
    if(pending)return
    if(pilot.state.role===6){
      if(pilot.state.paused){confirm('Resume before returning to the crew.');return}
      await issue('role',1)
      if(pilot.state.role===6)return
    }
    panel.close()
    $('canvas').focus({preventScroll:true})
  }
  function choose(i:number){
    if(!contact(pilot.state).selectable){confirm('Choose a route on ground before calling.');return}
    selected=i
    confirm('')
    refresh()
  }
  function swap(){
    if(pilot.state.paused){confirm('Resume to change station.');return}
    void issue('role',pilot.state.role===6?1:6)
    send.focus({preventScroll:true})
  }
  function primary(){
    const {command,guidance}=contact(pilot.state)
    if(!command){confirm(guidance);return}
    void issue(command,command==='call'?selected:0)
  }
  async function sit(){
    if(pending)return
    if(pilot.state.role!==6){
      if(pilot.state.paused){confirm('Resume to change station.');return}
      await issue('role',6)
    }
    if(pilot.state.role===6&&panel.open)await toRoom()
  }
  function returnPanel(){
    fromChair=true
  }
  function answer(){
    if(pending||pilot.state.paused)return
    crewReview=true
    void issue('role',1)
  }
  function storeFlight(){
    if(pending)return
    pending=true
    void save().then(confirm).catch(err=>confirm(String(err))).finally(()=>{pending=false})
  }
  const freeze=()=>void issue(pilot.state.paused?'resume':'pause')
  button.onclick=show
  $('#deskRadio').onclick=show
  for(const [i,b] of route.entries())b.onclick=()=>{choose(i);send.focus({preventScroll:true})}
  $('#radioFlight').onclick=exit
  send.onclick=primary
  role.onclick=swap
  room.onclick=sit
  $('#radioSave').onclick=storeFlight
  $('#radioReview').onclick=()=>{if(!pending)review()}
  pause.onclick=freeze
  rate.onchange=()=>void issue('rate',Number(rate.value))
  panel.oncancel=e=>{e.preventDefault();void exit()}
  panel.onkeydown=e=>{
    e.stopPropagation()
    const k=decodeKey(e)
    if(!k||k==='tab')return
    if(e.repeat){e.preventDefault();return}
    if(k==='escape'||k==='t')void exit()
    else if(k==='k')swap()
    else if(k==='b')void sit()
    else if(k==='f5')storeFlight()
    else if(k==='f8'){if(!pending)review()}
    else if(k==='arrowleft'||k==='arrowright'){
      choose((selected+(k==='arrowleft'?2:1))%3)
      send.focus({preventScroll:true})
    }
    else if(k===' '&&e.target===send)freeze()
    else if(k==='1'||k==='2'||k==='3')void issue('rate',k==='1'?1:k==='2'?10:1000)
    else return
    e.preventDefault()
  }
  return {open:()=>panel.open,show,refresh,primary,answer,returnPanel,
    close:()=>panel.close(),selection:()=>selected,select:(i:number)=>{selected=i}}
}
export type OrbitalRadio=ReturnType<typeof orbitalRadio>
