import {actions,assign,describeKey,groups,keyName,hint,keyboardDefaults,keyProfile,setKeys,shortcutList,stationShortcuts,type KeyAction} from './keyboard'
import './keyboard.css'

// Capture only authored hints. Never rewrite telemetry or running HTML.
// Every rebind starts from the same source, including reset after a reload.
export function installKeyHints(){
  const job=document.querySelector<HTMLSelectElement>('#job')
  const updates:(()=>void)[]=[]
  if(job)updates.push(()=>stationShortcuts(job))
  for(const prop of ['aria-keyshortcuts','title','label']){
    const selector=prop==='label'?'#camera optgroup[label]':'['+prop+']'
    for(const node of document.querySelectorAll<HTMLElement>(selector)){
      const initial=node.getAttribute(prop)!
      if(!/\b[A-Z]\b/.test(initial))continue
      updates.push(()=>{
        const next=prop==='aria-keyshortcuts'?shortcutList(initial):hint(initial)
        if(next)node.setAttribute(prop,next)
        else node.removeAttribute(prop)
      })
    }
  }
  for(const node of document.querySelectorAll<HTMLElement>(
    '#desk kbd,#stickKeys kbd,#job option,#camera option,#walk,#changeSeat,#guideOpen,#systemsAck,#studyHelp,#returnKeys,#guideKeys')){
    const original=node.textContent??''
    if(!/\b[A-Z]\b/.test(original))continue
    updates.push(()=>{
      const enabled=keyProfile().letters
      if(node.tagName==='KBD')node.hidden=!enabled
      if(!enabled&&node.id==='studyHelp')node.textContent='1–5 view · Arrows orbit · +/− zoom · Escape flight'
      else if(!enabled&&node.id==='returnKeys')node.textContent='↑ ↓ select · Enter applies · Escape closes'
      else if(!enabled&&node.id==='guideKeys')node.textContent='Use Hold for trim. Select an axis and adjust by 5°.'
      else node.textContent=hint(original)
    })
  }
  const sync=()=>updates.forEach(update=>update())
  sync()
  return sync
}

export function keyboardPanel(parent:HTMLElement,changed:()=>void){
  let layout=keyProfile()
  const section=document.createElement('section')
  section.id='keyboard'
  const intro=document.createElement('p')
  intro.textContent='Choose a letter to swap two keys everywhere. Expand a group’s other uses to see what else changes.'
  const enable=document.createElement('label')
  const box=document.createElement('input')
  box.id='keyLetters'
  box.type='checkbox'
  enable.append('Use letter shortcuts',box)
  const movement=document.createElement('label')
  const tap=document.createElement('input')
  tap.type='checkbox'
  tap.id='tapWalk'
  movement.append('Tap to walk instead of holding',tap)
  const note=document.createElement('p')
  note.textContent='Tap again to stop walking. Release to stop steering.'
  const status=document.createElement('p')
  status.setAttribute('role','status')
  const help=document.createElement('p')
  help.textContent='Tab moves focus. Enter selects. Esc closes. Space pauses.'
  section.append(intro,enable,help,movement,note,status)
  const controls=new Map<KeyAction,HTMLSelectElement>()
  const uses=new Map<KeyAction,HTMLElement>()
  function refresh(){
    box.checked=layout.letters
    tap.checked=layout.tap
    for(const [name,control] of controls){
      control.value=layout.keys[name]
      uses.get(name)!.textContent=layout.keys[name].toUpperCase()
      control.disabled=!layout.letters
    }
  }
  function commit(message:string){
    const saved=setKeys(layout)
    refresh()
    changed()
    status.textContent=saved?message:'Applied for this session. Device storage is unavailable.'
  }
  box.onchange=()=>{
    layout={...layout,letters:box.checked}
    commit(box.checked?'Letter shortcuts restored.':'Letter shortcuts off. Use Tab to reach a control.')
  }
  tap.onchange=()=>{
    layout={...layout,tap:tap.checked}
    commit(tap.checked?'Tap a direction once to walk and again to stop.':'Hold a direction to keep walking.')
  }
  for(const group of groups){
    const field=document.createElement('fieldset')
    const legend=document.createElement('legend')
    legend.textContent=group.title
    const extra=document.createElement('details')
    const summary=document.createElement('summary')
    summary.textContent='Other uses of these keys'
    extra.append(summary)
    field.append(legend)
    for(const name of group.actions){
      const row=document.createElement('label')
      const select=document.createElement('select')
      select.dataset.action=name
      for(const key of 'abcdefghijklmnopqrstuvwxyz')select.add(new Option(key.toUpperCase(),key))
      select.onchange=()=>{
        const previous=actions.find(a=>layout.keys[a]===select.value)!
        layout=assign(layout,name,select.value)
        commit(keyName[name]+' now uses '+select.value.toUpperCase()+'. '+keyName[previous]+
          ' now uses '+layout.keys[previous].toUpperCase()+'.')
      }
      controls.set(name,select)
      const note=document.createElement('p')
      const key=document.createElement('kbd')
      uses.set(name,key)
      note.append(key,describeKey(name))
      extra.append(note)
      row.append(keyName[name],select)
      field.append(row)
    }
    field.append(extra)
    section.append(field)
  }
  const restore=document.createElement('button')
  restore.type='button'
  restore.textContent='Restore keyboard defaults'
  restore.onclick=()=>{
    layout=keyboardDefaults()
    commit('Default keyboard shortcuts restored.')
  }
  section.append(restore)
  parent.append(section)
  refresh()
}
