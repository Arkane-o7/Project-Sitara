import {symbol} from '../symbol'
import {action,contents,panel,tag} from './elements'
import {Simulator,payloads,type Design,type State} from './vehicle'
import type {Plate} from './rocket-plate'
import './rocket-shelf.css'

type Group='Saved'|'Examples'|'Missions'|'Flights'
export type Choice={button:HTMLButtonElement,ship:Design,group:Group,mission?:string,note?:HTMLElement}

// Inspect a selection in isolation. A build command resets the receiving
// workshop, so never send a preview to the player's active worker.
function showcase(render:Plate){
  const stage=tag('section')
  stage.id='rocketPreview'
  stage.setAttribute('aria-label','Rocket preview')
  const heading=tag('h3'),description=tag('p'),art=tag('div','','rocketPortrait')
  const photo=tag('canvas'),status=tag('span')
  photo.hidden=true
  const turn=action('Turn',()=>{if(selected)inspect(selected,(angle+1)%4)})
  turn.id='previewTurn'
  turn.prepend(symbol('rewind'))
  turn.title='See another angle'
  const load=action('Open in hangar',()=>selected?.button.click(),'bright')
  load.id='previewLoad'
  load.append(symbol('arrow'))
  const figures=tag('dl')
  const metric=(name:string)=>{
    const value=tag('dd')
    const group=tag('div')
    group.append(tag('dt',name),value)
    figures.append(group)
    return value
  }
  const mass=metric('Wet mass'),ratio=metric('Thrust / weight'),budget=metric('Ideal Δv')
  const summary=tag('div','','rocketSummary')
  summary.append(heading,description,figures,load)
  art.append(photo,status,turn)
  stage.append(art,summary)
  let selected:Choice|undefined,closed=false,angle=0,serial=0,busy=false
  const sim=new Simulator()
  let previous:{ship:Design,state:State}|undefined
  async function draw(){
    if(closed||busy||!selected)return
    busy=true
    const ticket=serial
    const {ship}=selected
    try{
      const s=previous?.ship===ship?previous.state:await sim.build(ship)
      if(ticket!==serial)return
      previous={ship,state:s}
      stage.dataset.mass=String(s.mass)
      stage.dataset.length=String(s.length)
      mass.textContent=(s.mass/1000).toFixed(s.mass>=100000?1:2)+' t'
      ratio.textContent=s.twr.toFixed(2)
      budget.textContent=(s.deltaV/1000).toFixed(2)+' km/s'
      const pixels=await render(ship,s,angle)
      if(ticket!==serial)return
      photo.width=pixels.width
      photo.height=pixels.height
      photo.getContext('2d')!.putImageData(pixels,0,0)
      photo.hidden=turn.disabled=false
      status.hidden=true
      stage.dataset.design=ship.name
      stage.dataset.angle=String(angle)
    }catch(error){
      if(ticket===serial){
        status.textContent='Preview unavailable. You can still open this design.'
        console.warn('Could not draw the selected rocket',error)
      }
    }finally{
      busy=false
      if(ticket===serial)stage.setAttribute('aria-busy','false')
      else if(!closed)void draw()
    }
  }
  function inspect(item?:Choice,rotation=0){
    if(closed||selected===item&&rotation===angle)return
    selected?.button.removeAttribute('data-selected')
    selected?.button.removeAttribute('aria-current')
    const same=selected===item
    selected=item
    angle=rotation
    serial++
    load.disabled=!item
    turn.disabled=true
    stage.setAttribute('aria-busy',String(!!item))
    delete stage.dataset.design
    if(!same){
      delete stage.dataset.mass
      delete stage.dataset.length
      mass.textContent=ratio.textContent=budget.textContent='—'
      photo.hidden=true
      status.hidden=false
      status.textContent=item?'Preparing preview…':'Try another name or mission.'
    }
    if(!item){
      heading.textContent='No matches'
      description.textContent=''
      return
    }
    const {button,ship}=item
    button.dataset.selected='true'
    button.setAttribute('aria-current','true')
    heading.textContent=ship.name
    description.textContent=payloads[ship.payload]+' · '+ship.stages.length+(ship.stages.length===1?' stage':' stages')+
      (ship.boosters?' · '+ship.boosters+' boosters':'')
    photo.setAttribute('aria-label',ship.name+' from the parts in this design')
    void draw()
  }
  return {stage,inspect,close(){closed=true;serial++;sim.close()}}
}

export function rocketShelf(choices:Choice[],render:Plate){
  const preview=showcase(render)
  const save=contents.querySelector<HTMLElement>('#rocketActions')!
  const file=contents.querySelector<HTMLInputElement>('#blueprintFile')!
  const error=contents.querySelector<HTMLElement>('#blueprintError')!
  const transfers=contents.querySelector<HTMLElement>('#saveBlueprint')!.parentElement!
  const history=save.querySelector('a')!
  save.append(...Array.from(transfers.children),history)
  const book=tag('div','','rocketBook')
  const confirmation=tag('div')
  confirmation.id='libraryMessage'
  confirmation.setAttribute('role','status')
  const browser=tag('section','','rocketBrowser')
  browser.setAttribute('aria-label','Find and open a rocket')
  const field=tag('label','','findDesign')
  const search=tag('input')
  search.id='findRocket'
  search.type='search'
  search.placeholder='Search rockets, payloads or missions'
  search.setAttribute('aria-label',search.placeholder)
  search.autocomplete='off'
  const count=tag('small')
  count.setAttribute('role','status')
  field.append(symbol('search'),search,count)
  const tabs=tag('div','','rocketJump')
  tabs.setAttribute('role','group')
  tabs.setAttribute('aria-label','Go to a section')
  const list=tag('div')
  list.id='rocketPicks'
  const empty=tag('p','No rockets match your search.')
  empty.id='noRocket'
  empty.hidden=true
  const groups=new Map<Group,{root:HTMLElement,jump:HTMLButtonElement}>()
  let first:Choice|undefined,timer=0
  function browse(item?:Choice){
    clearTimeout(timer)
    preview.inspect(item)
  }
  const names={Saved:'Saved designs',Examples:'Editable rockets',Missions:'Mission starters',Flights:'Flight history'}
  const entries=choices.map(item=>{
    const {button,ship,note,group}=item
    let target=groups.get(group)
    if(!target){
      const root=tag('section')
      const header=tag('h3',names[group])
      header.id=group==='Flights'?'flightRecords':'rockets'+group
      header.tabIndex=-1
      root.setAttribute('aria-labelledby',header.id)
      root.append(header)
      const jump=action(group,()=>{
        if(search.value){search.value='';filter()}
        header.focus({preventScroll:true})
        list.scrollTop=root.offsetTop
        browse(choices.find(p=>p.group===group))
      })
      jump.id=group==='Flights'?'flightHistory':'jump'+group
      jump.setAttribute('aria-controls',header.id)
      jump.append(tag('small',String(choices.filter(p=>p.group===group).length)))
      tabs.append(jump)
      list.append(root)
      target={root,jump}
      groups.set(group,target)
    }
    const line=button.parentElement!
    line.classList.add('rocketRow')
    const card=tag('div','','rocketItem')
    card.append(line)
    if(note)card.append(note)
    const terms=[ship.name,payloads[ship.payload],button.querySelector('small')?.textContent,group,item.mission,note?.textContent].join(' ').toLowerCase()
    const label=tag('span',ship.name)
    button.firstChild?.replaceWith(label)
    button.append(symbol('arrow'))
    target.root.append(card)
    button.addEventListener('focus',()=>browse(item))
    button.addEventListener('pointermove',e=>{
      if(e.pointerType!=='mouse'||!e.movementX&&!e.movementY)return
      clearTimeout(timer)
      timer=window.setTimeout(()=>browse(item),115)
    })
    button.addEventListener('pointerleave',()=>clearTimeout(timer))
    return {card,item,terms}
  })
  function filter(){
    const query=search.value.trim().toLowerCase().split(/\s+/)
    let matches=0
    first=undefined
    const found=new Set<Group>()
    for(const {card,item,terms} of entries){
      card.hidden=!query.every(word=>terms.includes(word))
      if(!card.hidden){
        first??=item
        matches++
        found.add(item.group)
      }
    }
    for(const [key,{root}] of groups)root.hidden=!found.has(key)
    empty.hidden=!!matches
    count.textContent=matches+' result'+(matches===1?'':'s')
    list.scrollTop=0
    browse(first)
  }
  search.oninput=filter
  list.onkeydown=e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return
    const visible=entries.filter(({card})=>!card.hidden)
    if(!visible.length)return
    const index=visible.findIndex(({card})=>card.contains(e.target as Node))
    if(index<0)return
    e.preventDefault()
    const next=e.key==='Home'?0:e.key==='End'?visible.length-1:e.key==='ArrowDown'?Math.min(index+1,visible.length-1):index-1
    if(next<0)search.focus()
    else visible[next].item.button.focus()
  }
  search.onkeydown=e=>{
    // The question mark is also the game's help shortcut.
    if(e.key!=='Escape')e.stopPropagation()
    if(e.key==='Enter'||e.key==='ArrowDown'){
      e.preventDefault()
      if(e.key==='Enter')first?.button.click()
      else first?.button.focus()
    }
  }
  list.append(empty)
  browser.append(field,tabs,list)
  book.append(preview.stage,browser)
  contents.replaceChildren(save,file,error,confirmation,book)
  panel.scrollTop=0
  filter()
  search.focus({preventScroll:true})
  return ()=>{clearTimeout(timer);preview.close()}
}
