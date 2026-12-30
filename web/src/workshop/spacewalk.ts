import {$,button,pressed,select,text} from './elements'
import {canWalk,onWalk,type Design,type State,type Spacewalk} from './vehicle'

const jets:Record<string,string>={w:'0 1 0',a:'-1 0 0',s:'0 -1 0',d:'1 0 0',q:'0 0 1',e:'0 0 -1'}
const modes:Record<Spacewalk['mode'],string>={
  opening:'Airlock',rail:'At hatch',manual:'Drifting',holding:'Braking',guiding:'Guided',panel:'At panel',
  servicing:'Connecting',hauling:'On line',boarding:'Airlock',inside:'Inside'
}
const puff=(k:string)=>$<HTMLButtonElement>('[data-puff="'+k+'"]')
const bearing=(x:number,a:string,b:string)=>Math.abs(x)<.015?'Aligned':(x>0?b:a)+' '+Math.abs(x).toFixed(2)+' m'
const free=(t:Spacewalk)=>!['opening','servicing','hauling','boarding','inside'].includes(t.mode)
const atHatch=(t:Spacewalk)=>t.access<=.15&&t.speed<=.065
const action=(t:Spacewalk)=>{
  if(!free(t))return ''
  if((t.fixed||t.struck||!t.gas)&&atHatch(t))return 'board'
  if(!t.fixed&&t.gap<=.18&&t.speed<=.065)return 'repair'
  return t.mode==='guiding'?'':'guide'
}

export function suitControls(send:(line:string)=>void){
  function click(id:HTMLButtonElement,getLine:()=>string){
    id.onclick=e=>{
      if(e.detail)$('#view').focus({preventScroll:true})
      const line=getLine()
      if(line)send(line)
    }
  }
  const main=button('walkPrimary'),brake=button('walkHold'),retrieve=button('walkWinch')
  let next='',backup=''
  click(button('leaveLab'),()=> 'walk')
  click(main,()=>next)
  click(brake,()=> 'grip')
  click(retrieve,()=>backup)
  for(const k of Object.keys(jets))click(puff(k),()=> 'push '+jets[k]+' 20')

  function key(s:State,k:string,repeat:boolean){
    if(!onWalk(s)){
      if(k!=='enter'||button('leaveLab').hidden)return false
      if(!repeat)button('leaveLab').click()
      return true
    }
    if(Object.hasOwn(jets,k))puff(k).click()
    else if(k==='enter'||k==='h'){
      if(!repeat)(k==='h'?brake:main).click()
    }else if(!['g','p','x','n','[',']'].includes(k))return false
    return true
  }

  function draw(s:State,d:Design){
    const t=s.lab
    button('leaveLab').hidden=!canWalk(s,d)
    const outside=onWalk(s)
    $('#walkData').hidden=$('#walkControls').hidden=!outside
    const options=select('camera').options
    const name=outside?'Helmet':'Onboard'
    if(options[2].text!==name)options[2].text=name
    if(!outside||!t)return
    $('#telemetry').hidden=$('#orbitData').hidden=$('#controls').hidden=true
    if(options[1].text!=='Suit')options[1].text='Suit'
    const home=t.fixed||t.mode==='hauling'||t.struck
    const can=free(t),ready=can&&!t.struck&&t.gas>0
    text('walkTarget',home?'Airlock':'Panel')
    text('walkGap',(home?t.access:t.gap).toFixed(2)+' m')
    text('walkSpeed',(t.speed*100).toFixed(1)+' cm/s')
    text('walkGas',t.gas.toFixed(2)+' kg')
    const taut=t.tension>=.5
    text('walkLine',taut?'Pull':'Tether')
    text('walkSpan',taut?Math.round(t.tension)+' N':t.span.toFixed(2)+' m')
    const target=home?t.home:t.panel
    text('walkAcross',t.fixed?'Array':'Across')
    text('walkAlong',t.fixed?'Generated':'Along')
    text('walkX',t.fixed?Math.round(t.watts)+' W':bearing(target[0]-t.p[0],'←','→'))
    text('walkY',t.fixed?t.energy.toFixed(1)+' Wh':bearing(target[1]-t.p[1],'↓','↑'))
    $('#walkSpeed').classList.toggle('warn',t.speed>.3)
    $('#walkGas').classList.toggle('warn',t.gas<.25)
    text('walkMode',t.mode==='holding'&&t.speed<.005?'Holding':modes[t.mode])
    next=action(t)
    backup=atHatch(t)?'board':'haul'
    main.disabled=!next
    text('walkPrimary',next==='board'?'Board':next==='repair'?'Connect':next==='guide'?
      (t.fixed?'Go home':'To panel'):t.mode==='guiding'?'En route':t.mode==='servicing'?Math.floor(t.work*100)+'%':
      t.mode==='hauling'?'Returning':t.mode==='boarding'?'Boarding':'Opening')
    text('walkWinch',backup==='board'?'Go inside':'Reel in')
    retrieve.hidden=backup===next
    retrieve.disabled=!can||backup===next
    brake.disabled=!ready
    pressed(brake,t.mode==='holding')
    for(const k of Object.keys(jets))puff(k).disabled=!ready
  }
  return {key,draw}
}
