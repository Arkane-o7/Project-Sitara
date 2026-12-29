import './controller.css'
import {bindings,positions,defaults,rebind,type Binding,type Profile} from './gamepad'

const physical:Record<number,string>={
  0:'Bottom · A / ×',1:'Right · B / ○',2:'Left · X / □',3:'Top · Y / △',
  4:'Left shoulder',5:'Right shoulder',8:'View / Create',9:'Menu / Options',
  10:'Press left stick',11:'Press right stick'
}
const actions:Record<Binding,string>={
  primary:'Apply or board',back:'Back or walk',secondary:'Operations or covers',
  alternate:'Suit up, cinematic or turn',station:'Control desk',camera:'Next camera',
  menu:'Flight menu',pause:'Pause or resume',review:'Replay',centre:'Centre camera'
}

export function controllerPanel(parent:HTMLElement,initial:Profile,connection:string,apply:(next:Profile)=>boolean){
  let p=initial
  const panel=document.createElement('section')
  panel.id='controller'
  const status=document.createElement('p')
  status.setAttribute('role','status')
  status.id='padStatus'
  status.textContent=connection
  const intro=document.createElement('p')
  intro.textContent='Press a button on a standard controller, then release both sticks and all buttons. Use the directional pad to focus a control. Left and right adjust values.'
  panel.append(intro,status)
  const settings=document.createElement('fieldset')
  const label=document.createElement('legend')
  label.textContent='Walking and view'
  settings.append(label)
  const field=(title:string,input:HTMLElement,section=settings)=>{
    const row=document.createElement('label')
    const caption=document.createElement('span')
    caption.textContent=title
    row.append(caption,input)
    section.append(row)
    return row
  }
  const update=(next:Profile,message='Settings saved on this device.')=>{
    p=next
    const saved=apply(p)
    status.textContent=saved?message:'Applied for this session. Device storage is unavailable.'
  }
  const refresh:(()=>void)[]=[]
  function toggle(key:'enabled'|'swap'|'invert',title:string){
    const input=document.createElement('input')
    input.type='checkbox'
    input.onchange=()=>{update({...p,[key]:input.checked});refresh.forEach(fn=>fn())}
    refresh.push(()=>{input.checked=p[key]})
    field(title,input)
  }
  function scale(key:'dead'|'gain',title:string,min:number,max:number,step:number){
    const input=document.createElement('input')
    input.type='range'
    input.min=String(min)
    input.max=String(max)
    input.step=String(step)
    const row=field(title,input)
    row.className='padRange'
    const value=document.createElement('span')
    value.setAttribute('aria-hidden','true')
    row.append(value)
    const describe=()=>{
      value.textContent=key==='dead'?input.value+'%':(Number(input.value)/100).toFixed(2)+'×'
      input.setAttribute('aria-valuetext',value.textContent)
    }
    input.oninput=describe
    input.onchange=()=>update({...p,[key]:input.valueAsNumber/100})
    refresh.push(()=>{input.value=String(Math.round(100*p[key]));describe()})
  }
  toggle('enabled','Use controller')
  toggle('swap','Swap walk and look sticks')
  toggle('invert','Invert vertical look')
  scale('dead','Stick dead zone',6,45,1)
  scale('gain','Look sensitivity',25,250,5)
  const help=document.createElement('p')
  refresh.push(()=>{
    help.textContent=p.enabled?'Walk with the '+(p.swap?'right':'left')+' stick and look with the '+(p.swap?'left':'right')+'. Squeeze the triggers to zoom.':'Use the keyboard, mouse or touch to enable the controller again.'
  })
  const map=document.createElement('fieldset')
  const legend=document.createElement('legend')
  legend.textContent='Button assignments'
  const note=document.createElement('p')
  note.textContent='Choose a button to swap its action with another. The directional pad and triggers stay fixed.'
  map.append(legend,note)
  for(const action of bindings){
    const select=document.createElement('select')
    select.dataset.binding=action
    for(const index of positions)select.add(new Option(physical[index],String(index)))
    select.onchange=()=>{
      const prior=bindings.find(k=>p.bindings[k]===Number(select.value))!
      update(rebind(p,action,Number(select.value)),actions[action]+' swapped with '+actions[prior]+'.')
      refresh.forEach(fn=>fn())
    }
    refresh.push(()=>{select.value=String(p.bindings[action])})
    field(actions[action],select,map)
  }
  const restore=document.createElement('button')
  restore.type='button'
  restore.textContent='Restore controller defaults'
  restore.onclick=()=>{
    update(defaults(),'Default controls restored.')
    refresh.forEach(fn=>fn())
  }
  const tips=document.createElement('details')
  const shortcuts=document.createElement('summary')
  shortcuts.textContent='Shortcuts by mission phase'
  const guide=document.createElement('div')
  tips.append(shortcuts,guide)
  refresh.push(()=>{
    const key=(name:Binding)=>physical[p.bindings[name]].split(' · ')[0]
    const routes=[
      ['Opening screen',key('back')+' walks the pad. '+key('secondary')+' chooses a phase. '+key('alternate')+' opens ground operations.'],
      ['Ground',key('primary')+' checks then starts work. '+key('alternate')+' holds or resumes it. '+key('secondary')+' delegates.'],
      ['First Pad',key('secondary')+' visits the hall from the exterior before boarding. '+key('primary')+' advances the view. '+key('camera')+' returns to Second Pad.'],
      ['Suit room',key('alternate')+' enters before boarding, then delegates or takes over. '+key('primary')+' follows the checklist. '+key('secondary')+' selects a seat. '+key('back')+' vents a test or stops and resumes the trip.'],
      ['Boarding',key('alternate')+' turns around. '+key('secondary')+' opens covers. '+key('primary')+' rides the lift, boards or follows the checklist.'],
      ['Flight',key('station')+' opens Mission control. '+key('camera')+' changes view. '+key('secondary')+' opens return or escape controls when available.'],
      ['Mission control',key('camera')+' changes desk. '+key('secondary')+' polls stations. '+key('alternate')+' requests or releases a hold.'],
      ['Replay',key('secondary')+' and '+key('alternate').toLowerCase()+' step between events. '+key('back')+' resumes live control.']
    ]
    guide.replaceChildren()
    for(const [title,action] of routes){
      const block=document.createElement('p')
      const heading=document.createElement('strong')
      heading.textContent=title
      block.append(heading,action)
      guide.append(block)
    }
  })
  panel.append(tips,settings,help,map,restore)
  parent.append(panel)
  refresh.forEach(fn=>fn())
}
