import './timeline.css'
import {selector as $} from './platform'
import {label} from './telemetry'
import type {Pilot,FlightEvent} from './pilot'

const stamp=(tick:number)=>{
  const two=(v:number)=>('0'+Math.floor(v)).slice(-2)
  return [two(tick/72000),two(tick/1200%60),two(tick/20%60)].join(':')+'.'+two(tick%20*5)
}
const ignored=['rate-requested','paused','resumed']
const speed=$<HTMLSelectElement>('#replayRate')
const track=$<HTMLInputElement>('#playhead')
type Queue=(action:()=>Promise<unknown>)=>Promise<unknown>

// The live session stays in the worker. The player can only read its recorded
// prefix until they explicitly fork it and save the original.
export class Timeline {
  active=false
  playing=false
  pending=false
  end=0
  private marks:{tick:number,text:string}[]=[]
  private source=''
  private fraction=0
  private destination?:number
  private scrubbing=false
  constructor(private pilot:Pilot,private queue:Queue) {
    speed.onchange=()=>{speed.blur();this.refresh()}
    $('#prevMark').onclick=()=>this.adjacent(-1)
    $('#nextMark').onclick=()=>this.adjacent(1)
    track.oninput=()=>this.seek(track.valueAsNumber)
  }
  get tick(){return Number(this.pilot.state.tick)}
  get rate(){return this.playing?Number(speed.value):0}
  report(){return this.active?{playing:this.playing,end:this.end,speed:this.rate}:null}

  async start(atTick?:number) {
    if(this.active||this.pending)return
    this.pending=true
    try{
      const {save, state}=await this.pilot.run('save')
      if(!save)throw Error('Could not protect the current flight')
      this.source=save
      this.end=Number(state.tick)
      this.collect(this.pilot.events)
      this.active=true
      this.playing=false
      this.fraction=0
      speed.value='1'
      try{
        const target=Math.max(0,Math.min(this.end,atTick??this.end))
        const result=await this.pilot.run('seek '+target)
        if(Number(result.replayEnd)!==this.end)throw Error('Recording length changed')
      }catch(error){
        this.active=false
        throw error
      }
    }finally{this.pending=false}
  }
  async finish(){
    if(!this.active||this.pending)return
    this.pending=true
    this.playing=false
    try{
      await this.pilot.run('live')
      this.active=false
      this.source=''
    }finally{this.pending=false}
  }
  async branch(secure:(source:string)=>number,cutoff:boolean){
    if(!this.active||this.pending)return
    const id=secure(this.source)
    this.pending=true
    this.playing=false
    try{
      await this.pilot.run('branch '+this.tick+' '+id)
      this.active=false
      this.source=''
      if(cutoff)await this.pilot.act('cutoff',550)
    }finally{this.pending=false}
  }
  private collect(events:FlightEvent[]){
    this.marks=[]
    const ticks=$<HTMLDataListElement>('#eventTimes')
    ticks.replaceChildren()
    for(const e of events){
      if(ignored.includes(e.kind))continue
      const tick=Number(e.tick)
      const last=this.marks.at(-1)
      if(last?.tick===tick){
        if(last.text.length+label(e).length<45)last.text+=' · '+label(e)
        continue
      }
      this.marks.push({tick,text:label(e)})
      const stop=document.createElement('option')
      stop.value=String(tick)
      ticks.append(stop)
    }
    track.max=String(this.end)
  }
  refresh(){
    if(!this.active)return
    const now=this.tick
    const next=this.marks.findIndex(m=>m.tick>now)
    const count=next===-1?this.marks.length:next
    const name=this.marks[count-1]?.text??'Start'
    const title=$('#mark')
    if(title.textContent!==name)title.textContent=name
    $('#futureMark').textContent=next<0?'End of recording':'Next  /  '+this.marks[next].text
    $('#reviewTime').textContent=stamp(now)+' / '+stamp(this.end)
    if(this.destination===undefined)track.value=String(now)
    track.setAttribute('aria-valuetext',stamp(now)+' · '+name)
    $('#pause').textContent=this.playing?'Ⅱ':'▶'
    $('#pause').setAttribute('aria-label',this.playing?'Pause replay':'Play recording')
    $('#phase').textContent=this.pilot.state.phase
  }
  toggle(){
    if(!this.active||this.pending)return
    if(this.playing){this.playing=false;this.refresh();return}
    if(this.end===0)return
    this.queue(async()=>{
      if(!this.active)return
      if(this.tick>=this.end)await this.pilot.run('seek 0')
      this.playing=true
      this.fraction=0
      this.refresh()
    })
  }
  seek(tick:number){
    if(!this.active||this.pending)return
    this.playing=false
    this.destination=Math.min(this.end,Math.max(0,Math.round(tick)))
    this.fraction=0
    if(this.scrubbing)return
    this.scrubbing=true
    this.queue(async()=>{
      try{
        while(this.active&&this.destination!==undefined){
          const target=this.destination
          this.destination=undefined
          await this.pilot.run('seek '+target)
        }
      }finally{this.destination=undefined;this.scrubbing=false}
    })
  }
  accrue(ms:number){if(!this.pending)this.fraction+=ms*this.rate/50}
  async step(ms:number){
    if(!this.active||!this.playing||this.pending)return
    this.accrue(ms)
    const ticks=Math.min(1200,Math.floor(this.fraction+1e-9))
    if(!ticks)return
    this.fraction-=ticks
    const goal=Math.min(this.end,this.tick+ticks)
    if(goal===this.end)this.playing=false
    await this.pilot.run('seek '+goal,true)
  }
  private adjacent(dir:number){
    const now=this.destination??this.tick
    const value=dir>0?this.marks.find(m=>m.tick>now)?.tick??this.end:
      this.marks.slice().reverse().find(m=>m.tick<now)?.tick??0
    this.seek(value)
  }
  key(key:string,shift:boolean){
    if(key==='pageup'||key==='pagedown')this.adjacent(key==='pageup'?-1:1)
    else if(key==='home'||key==='end')this.seek(key==='home'?0:this.end)
    else if(key===','||key==='.')this.seek(this.tick+(key===','?-1:1))
    else if(['[',']','{','}'].includes(key))this.seek(this.tick+(key==='['||key==='{'?-1:1)*(shift?200:20))
    else if(key===' ')this.toggle()
    else return false
    return true
  }
}
