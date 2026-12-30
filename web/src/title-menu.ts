import './title-menu.css'
import {symbol,type SymbolName} from './symbol'
import {options,selector as $} from './platform'
import {classic,firstCard,cardName} from './orbital-cover'

export let menuCard=firstCard

export function titleMenu(){
  if(classic)return
  const cover=$('#home'),nav=$('#flightLibrary')
  const desk=matchMedia('(min-width:950px) and (min-height:570px) and (orientation:landscape)')
  const more=document.createElement('button')
  const list=document.createElement('div')
  more.id='homeTools'
  more.textContent='More'
  more.append(symbol('down'))
  more.setAttribute('aria-expanded','false')
  more.setAttribute('aria-controls','destinations')
  list.id='destinations'
  list.hidden=true
  list.setAttribute('role','group')
  list.setAttribute('aria-label','More ways to play')
  const challenge=document.createElement('a')
  challenge.id='challengeOpen'
  challenge.textContent='First Signal'
  challenge.title='Photograph a launch and two satellites'
  const link=new URL('/signal.html',location.href)
  for(const key of ['backend','quality','mute','opening'])if(options.has(key))link.searchParams.set(key,options.get(key)!)
  challenge.href=link.href
  challenge.prepend(symbol('photo'))
  const next=document.createElement('button')
  next.id='nextCard'
  next.title='Next opening scene'
  const number=document.createElement('span'),caption=document.createElement('span')
  next.append(number,caption,symbol('arrow'))
  const updateCard=()=>{
    number.textContent=String(menuCard).padStart(2,'0')+' / 10'
    caption.textContent=cardName(menuCard)
    next.setAttribute('aria-label',cardName(menuCard)+'. Next opening scene')
  }
  next.onclick=()=>{menuCard=menuCard%10+1;updateCard()}
  updateCard()
  const normal=['careerOpen','directFilm','prepareLaunch','explore','build'].map(id=>{
    const el=$('#'+id),anchor=document.createComment(id)
    el.before(anchor)
    return {el,anchor}
  })
  const titles:Record<string,[string,SymbolName]>={hangarOpen:['Build a rocket','craft'],
    firstFlight:['First flight','book'],fly:['Quick launch','fast'],begin:['Gaganyaan mission','rocket'],
    resume:['Resume flight','play']}
  const rows=Object.entries(titles).map(([id,[text,glyph]])=>{
    const el=$('#'+id)
    const original=[...el.childNodes],label=document.createElement('span')
    label.className='actionName'
    label.textContent=text
    const arrow=symbol('arrow')
    arrow.classList.add('arrow')
    return {el,original,content:[symbol(glyph),label,arrow]}
  })
  const details=(show:boolean)=>{
    list.hidden=!show
    more.setAttribute('aria-expanded',String(show))
  }
  const display=()=>{
    details(false)
    cover.classList.toggle('menuDesk',desk.matches)
    if(desk.matches){
      nav.append(more,list)
      $('#motion').after(next)
      nav.setAttribute('aria-label','Missions and tools')
      cover.querySelector('.stamp')!.append(challenge)
      for(const {el} of normal)list.append(el)
    }else{
      more.remove()
      next.remove()
      nav.setAttribute('aria-label','Flight recordings')
      list.remove()
      challenge.remove()
      for(const {el,anchor} of normal)anchor.after(el)
    }
    for(const {el,original,content} of rows)el.replaceChildren(...(desk.matches?content:original))
  }
  more.onclick=()=>details(!!list.hidden)
  list.addEventListener('click',e=>{if((e.target as Element).closest('a,button'))details(false)})
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!list.hidden){e.preventDefault();details(false);more.focus()}
  })
  document.addEventListener('pointerdown',e=>{if(!nav.contains(e.target as Node))details(false)})
  nav.addEventListener('focusout',e=>{if(!nav.contains(e.relatedTarget as Node|null))details(false)})
  desk.addEventListener('change',display)
  display()
}
