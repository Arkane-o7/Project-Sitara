import './reel.css'
import {selector as $} from '../platform'
import {label} from '../telemetry'
import type {FlightEvent} from '../pilot'
import type {Edit} from './edit'
import {onAir,reelLimit,segment,type Clip} from './project'
import {highlights,program,type Program} from './reel'
import {button,input,select} from './sequence'

type Hooks={
  edit:()=>Edit
  events:()=>FlightEvent[]
  ready:()=>boolean
  pause:()=>void
  change:(work:(edit:Edit)=>void)=>void
  warn:(text:string)=>void
  stamp:(tick:number)=>string
  review:(id:null,tick:number)=>void
  play:(reel:Program)=>void
}
const count=(n:number)=>n+(n===1?' clip':' clips')
const duration=(s:number)=>s.toFixed(2)+' s'
export function reelPanel({edit,events,ready,pause,change,warn,stamp,review,play}:Hooks){
  const panel=$<HTMLDialogElement>('#filmReelPanel')
  const list=$('#filmReelList'),note=$('#filmReelNote'),readout=$('#filmClipReadout')
  const name=input('ClipName'),start=input('ClipIn'),end=input('ClipOut'),source=select('ClipSource')
  const add=button('ClipAdd'),update=button('ClipUpdate'),cue=button('ClipCue'),append=button('Highlights')
  const earlier=button('Earlier'),later=button('Later'),remove=button('ReelRemove'),undo=button('ReelUndo')
  const run=button('ReelPlay'),output=button('ReelExport')
  const clips=()=>edit().project.reel??[]
  const selections:number[]=[]
  let selected=-1,choices:Clip[]=[],moments:Clip[]=[]
  const clip=()=>({start:start.valueAsNumber,end:end.valueAsNumber,name:name.value.trim()})
  function validate(){
    const c=clip(),p=edit().project
    const valid=c.name.length>0&&c.name.length<=64&&Number.isInteger(c.start)&&Number.isInteger(c.end)&&
      c.start>=0&&c.start<c.end&&c.end<=p.source.end
    add.disabled=!valid||clips().length>=reelLimit
    cue.disabled=!valid
    update.disabled=!valid||selected<0
    readout.dataset.error=String(!valid)
    readout.textContent=valid?stamp(c.start)+' · '+duration(program(p,[c]).duration):
      !c.name?'Give this clip a name.':'Choose whole ticks from 0 to '+p.source.end+' with Out after In.'
    return valid
  }
  function fill(c:Clip){
    name.value=c.name
    start.value=String(c.start)
    end.value=String(c.end)
    validate()
  }
  function selectClip(i:number){
    selected=i
    const items=clips()
    earlier.disabled=i<1
    later.disabled=i<0||i===items.length-1
    remove.disabled=i<0
    for(const [index,b] of Array.from(list.querySelectorAll('button')).entries())
      b.setAttribute('aria-current',String(index===i))
    source.value=i<0?'0':''
    fill(items[i]??choices[0])
  }
  function refresh(i:number,feedback:string){
    const p=edit().project,items=clips(),n=items.length
    list.replaceChildren()
    const clock=n?program(p,items):undefined
    $('#filmReelLength').textContent=n?count(n)+' · '+duration(clock!.duration):'Empty'
    if(!n)list.textContent='Add a clip or start with highlights from this recording.'
    for(const span of clock?.spans??[]){
      const b=document.createElement('button')
      const order=document.createElement('span'),title=document.createElement('span'),time=document.createElement('span')
      order.textContent=String(span.index+1).padStart(2,'0')
      title.textContent=span.name
      time.textContent=duration(span.stop-span.offset)
      b.append(order,title,time)
      b.title=span.name+' · '+stamp(span.start)+' · Tick '+span.start+' to '+span.end
      b.onclick=()=>{selectClip(span.index);note.textContent='Selected clip '+(span.index+1)}
      list.append(b)
    }
    run.disabled=output.disabled=!n
    append.hidden=!moments.length
    append.disabled=n+moments.length>reelLimit
    append.textContent='Add '+moments.length+(moments.length===1?' highlight':' highlights')
    undo.disabled=!selections.length
    selectClip(Math.min(i,n-1))
    list.querySelector('[aria-current=true]')?.scrollIntoView({block:'nearest'})
    note.textContent=n===reelLimit?'The reel is full. Remove a clip to add another.':feedback
  }
  function write(items:Clip[],index:number,message:string){
    change(e=>{
      e.remember()
      const p=e.project
      if(items.length){
        p.reel=items
        if(p.output)p.output.reel=true
      }else{
        delete p.reel
        if(p.output)delete p.output.reel
      }
      selections.push(selected)
      if(selections.length>80)selections.shift()
    })
    refresh(index,message)
  }
  function move(by:number){
    const items=clips().slice(),dest=selected+by
    const [c]=items.splice(selected,1)
    items.splice(dest,0,c)
    write(items,dest,'Moved to position '+(dest+1))
  }
  earlier.onclick=()=>move(-1)
  later.onclick=()=>move(1)
  remove.onclick=()=>write(clips().filter((_,i)=>i!==selected),selected,'Clip removed')
  undo.onclick=()=>{
    if(selections.length){
      change(e=>{if(e.undo())selected=selections.pop()!})
      refresh(selected,'Last change undone')
    }
  }
  for(const field of [name,start,end])field.oninput=()=>{source.value='';validate()}
  source.onchange=()=>fill(choices[Number(source.value)])
  append.onclick=()=>write([...clips(),...moments],clips().length,'Added '+count(moments.length)+' from recorded events')
  add.onclick=()=>{if(validate())write([...clips(),clip()],clips().length,'Added clip '+(clips().length+1))}
  update.onclick=()=>{if(validate())write(clips().map((c,i)=>i===selected?clip():c),selected,'Updated clip '+(selected+1))}
  cue.onclick=()=>{if(validate()){panel.close();review(null,start.valueAsNumber)}}
  run.onclick=()=>{panel.close();play(program(edit().project,clips()))}
  output.onclick=()=>{
    panel.close()
    button('Export').click()
    if($('#filmExportPanel').hasAttribute('open')&&!input('UseReel').checked)input('UseReel').click()
  }
  button('ReelClose').onclick=()=>panel.close()
  button('Reel').onclick=()=>{
    pause()
    if(!ready()){warn('Wait for the frame to settle.');return}
    if(edit().draft){warn('Add a key before building a reel.');return}
    const p=edit().project,last=p.source.end,at=Math.min(p.tick,last-1)
    const shot=segment(p.cuts,at),camera=onAir(p,at).name
    selections.length=0
    moments=highlights(events(),last)
    start.max=String(last-1)
    end.max=String(last)
    choices=[
      {name:camera,start:at,end:Math.min(last,at+60)},
      {name:camera,start:p.cuts[shot].tick,end:p.cuts[shot+1]?.tick??last},
      ...events().filter(e=>+e.tick<last).map(e=>({name:label(e).slice(0,64),
        start:Math.max(0,+e.tick-20),end:Math.min(last,+e.tick+40)}))
    ]
    const custom=new Option('Custom trim','')
    custom.disabled=true
    source.replaceChildren(custom)
    for(const [i,c] of choices.entries()){
      const text=['Playhead · up to 3 s','Current camera shot'][i]??(c.name+' · '+stamp(c.start))
      source.add(new Option(text,String(i)))
    }
    refresh(-1,'Add clips in any order. Use Save in the editor to keep your reel.')
    panel.showModal()
    panel.scrollTop=list.scrollTop=0
  }
}
