import './assembly-desk.css'
import {symbol,type SymbolName} from '../symbol'
import {$,button,tag} from './elements'
import {families,type Item,type Family} from './shelf'
import type {Catalogue,Tier} from './airframe'

const familyTools:Record<Family,[SymbolName,string]>={
  payload:['pad','Payload'],tank:['craft','Tanks'],engine:['engine','Engines'],
  joint:['joint','Split'],booster:['rocket','Boost'],fin:['fin','Fins']
}
export function assemblyDesk(){
  const desktop=matchMedia('(min-width:1000px) and (min-height:600px)')
  const init: (()=>void)[]=[]
  const customize=(node:HTMLElement,icon:SymbolName,caption:string,describe?:string)=>{
    const old=[...node.childNodes]
    const label=tag('span',caption)
    const picture=symbol(icon)
    const alt=node.getAttribute('aria-label')
    init.push(()=>{
      node.replaceChildren(...(desktop.matches?[picture,...(caption?[label]:[])]:old))
      if(desktop.matches&&describe)node.setAttribute('aria-label',describe)
      else if(alt)node.setAttribute('aria-label',alt)
      else node.removeAttribute('aria-label')
    })
  }
  for(const type of Object.keys(families) as Family[]){
    const b=button('category-'+type)
    b.title=families[type]
    customize(b,...familyTools[type],families[type])
  }
  customize(button('bayUndo'),'undo','')
  customize(button('bayRedo'),'redo','')
  customize(button('bayNew'),'plus','New')
  customize(button('baySave'),'save','Save')
  customize(button('launch'),'orbit','Autopilot','Launch with autopilot')
  customize(button('handLaunch'),'rocket','Fly by hand')
  customize(button('bayExample'),'library','Try an example')
  const search=$('#partSearch')
  const glass=symbol('search')
  glass.classList.add('searchGlass')
  search.before(glass)
  const heading=$('#tray h2')
  const oldHeading=heading.textContent
  const refresh=()=>{
    for(const update of init)update()
    heading.textContent=desktop.matches?'Parts catalogue':oldHeading
  }
  desktop.addEventListener('change',refresh)
  refresh()
  return desktop
}

// The selected engine may be replaced. Compare a new engine only with the
// tanks it will feed. A tank must share fuel and bore with the rest of its
// stage. Mismatches can still be fitted, diagnosed and undone.
export function matching(item:Item,tier:Tier,c:Catalogue){
  if(!item.mix)return ''
  const mates:(typeof c.tanks[number]|typeof c.engines[number])[]=tier.tanks.map(t=>c.tanks[t.id-1])
  if(item.type==='tank'&&tier.motor)mates.push(c.engines[tier.motor-1])
  if(!mates.length)return ''
  if(mates.some(p=>p.diameter!==item.diameter))return 'Different diameter'
  if(mates.some(p=>p.mix!==item.mix))return 'Different fuel'
  return 'Fits this stage'
}

export function showSummary(item?:Item,fit=''){
  const el=$('#partSummary')
  if(!item){el.replaceChildren();return}
  const heading=tag('strong',item.name)
  if(fit){
    const match=tag('span',fit)
    match.className=fit==='Fits this stage'?'ok':'conflict'
    heading.append(match)
  }
  const value=tag('span',item.meta,'partValue')
  el.replaceChildren(heading,value,tag('span',item.info,'partFacts'))
}

export function previewArt(el:HTMLElement,item:Item,index:number){
  // The atlas is ordered by the WASM catalogue, unaffected by filtering.
  el.style.setProperty('--tile-x',(index%8)*100/7+'%')
  el.style.setProperty('--tile-y',Math.floor(index/8)*20+'%')
  el.dataset.family=item.type
}
