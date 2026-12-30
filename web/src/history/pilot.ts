import type {V3,Quat} from '../pilot'

export type Year=2018|2023
interface Measures {height:number,speed:number,vertical:number,mach:number,pressure:number,range:number}
type Piece={part:'tower'|'stage'|'cover'|'drogues'|'lines',mass:number,centre:number,released:number,r:V3,v:V3,q:Quat}
export type Mark=Measures&{name:string,tick:number,ok:boolean}
export type State=Measures&{
  year:Year,phase:'ready'|'boost'|'escape'|'free'|'drogue'|'main'|'torn'|'landed'|'impact',
  tick:number,time:number,escapeTick:number,freeTick:number,dragTick:number,mainTick:number,
  cue:boolean,abortOK:boolean,releaseOK:boolean,mainOK:boolean,won:boolean,clear:boolean,
  railYaw:number,overOcean:boolean,inWater:boolean,nearShore:boolean,level:number,mass:number,thrust:number,fuel:number,load:number,
  trim:number,maxQ:number,maxLoad:number,maxHeight:number,centre:number,pitch:number,target:number,
  area:number,sails:number,diameter:number,grid:number,east:number,north:number,r:V3,v:V3,q:Quat,site:Quat,
  sun:V3,radius:number,deck:number,rotation:number,world:number,seed:number,origin:V3,landscape:V3,
  reference:Quat,wind:V3,windSetting:number,cloudDeck:V3,cirrusDeck:V3,padWind:V3,
  soundPath:number[],debris:Piece[],log:Mark[]
}

export const ended=(s:State)=>s.phase==='landed'||s.phase==='impact'
export const begin=(year:Year,wind:number)=>'setup '+year+' '+wind
type Reply={id:number,error?:string,state:State}
export class Pilot{
  private thread=new Worker(new URL('./trial.worker.ts',import.meta.url),{type:'module'})
  private pending=new Map<number,{resolve:(s:State)=>void,reject:(e:Error)=>void}>()
  private counter=0
  constructor(){
    this.thread.onmessage=({data}:{data:Reply})=>{
      const p=this.pending.get(data.id)
      this.pending.delete(data.id)
      if(data.error)p?.reject(Error(data.error))
      else p?.resolve(data.state)
    }
    this.thread.onerror=e=>{
      for(const p of this.pending.values())p.reject(Error(e.message))
      this.pending.clear()
    }
  }
  send(lines:string|readonly string[]){
    return new Promise<State>((resolve,reject)=>{
      const id=++this.counter
      this.pending.set(id,{resolve,reject})
      this.thread.postMessage({id,lines:typeof lines==='string'?[lines]:lines})
    })
  }
}

export interface Journal {year:Year,wind:number,tick:number,commands:string[]}
interface Collection {version:1,notes:Journal[],active:Journal[]}
export const key='sitara.trials.1'
const blank=():Collection=>({version:1,notes:[],active:[]})
const valid=(j:Journal)=>{
  if(!j||![2018,2023].includes(j.year)||![0,8,16,-12].includes(j.wind)||
    !Array.isArray(j.commands)||j.commands.length>4096||j.commands[0]!=='fire')return false
  let ticks=0
  for(const c of j.commands){
    if(typeof c!=='string'||!/^(fire|escape|separate|mains|trim -?\d{1,2}|step \d{1,5})$/.test(c))return false
    if(c.startsWith('step ')){
      const step=Number(c.slice(5))
      if(step<1||step>20000)return false
      ticks+=step
    }
  }
  return ticks===j.tick&&ticks<=65000
}
export function add(j:Journal,line:string,s:State){
  if(line.startsWith('step ')||line.startsWith('watch ')){
    let n=s.tick-j.tick
    const last=j.commands.at(-1)
    if(last?.startsWith('step ')){
      n+=Number(last.slice(5))
      j.commands.pop()
    }
    while(n>0){
      j.commands.push('step '+Math.min(n,20000))
      n-=20000
    }
  }else{
    if(line.startsWith('trim ')&&j.commands.at(-1)?.startsWith('trim '))j.commands.pop()
    j.commands.push(line)
  }
  j.tick=s.tick
}
export const historyLines=(j:Journal)=>[begin(j.year,j.wind),...j.commands]

export class Archive{
  data=blank()
  problem=''
  private damaged:string|null=null
  async read(sim:Pilot){
    let raw:string|null=null
    try{
      raw=localStorage.getItem(key)
      if(!raw)return
      if(raw.length>390000)throw Error('Long record')
      const c:Collection=JSON.parse(raw)
      if(!c||c.version!==1||!Array.isArray(c.notes)||!Array.isArray(c.active)||
        c.active.length>2||c.notes.length>2||new Set(c.active.map(a=>a.year)).size!==c.active.length)
        throw Error('Incompatible record')
      for(const [i,j] of c.notes.entries()){
        if(!valid(j)||j.year!==[2018,2023][i])throw Error('Invalid chapter')
        const state=await sim.send(historyLines(j))
        if(!state.won||state.tick!==j.tick)throw Error('Cannot confirm flight')
      }
      for(const j of c.active){
        if(!valid(j))throw Error('Invalid test')
        const s=await sim.send(historyLines(j))
        if(ended(s)||s.tick!==j.tick)throw Error('Unexpected end')
      }
      this.data=c
    }catch{
      this.damaged=raw
      this.problem=raw?'Unrecognized history save. Starting fresh and keeping the old record.':'Browser storage is unavailable. Keep this tab open.'
    }
  }
  get passed(){return this.data.notes.map(n=>n.year)}
  current(year:Year){return this.data.active.find(r=>r.year===year)}
  keep(j:Journal,s:State){
    if(!valid(j)){
      this.problem='This flight is too long to save. Your last checkpoint remains.'
      return
    }
    const c=this.data
    c.active=c.active.filter(r=>r.year!==j.year)
    if(!ended(s))c.active.push(structuredClone(j))
    else if(s.won&&j.year===[2018,2023][c.notes.length])c.notes.push(structuredClone(j))
    this.persist()
  }
  reset(){
    this.data=blank()
    if(!this.locked)this.problem=''
    this.persist()
  }
  private locked=false
  suspend(){
    this.locked=true
    this.problem='History changed in another tab. Reload to see it. This tab will keep its flight in memory.'
  }
  private persist(){
    if(this.locked)return
    try{
      if(this.damaged!==null){
        localStorage.setItem(key+'.older.'+Date.now(),this.damaged)
        this.damaged=null
      }
      localStorage.setItem(key,JSON.stringify(this.data))
    }catch{this.problem='Unable to save. Progress remains in this tab.'}
  }
}
