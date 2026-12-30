import type {Snapshot} from './pilot'

// Local page selections belong to the view. Keep an explicit choice for
// each seat and task without writing commands into the mission history.
type Page='guide'|'data'|'burn'|'entry'
export class SeatPages{
  private ascent:Page[]=[]
  private upper:Page[]=[]
  private service:Page[]=[]
  private entry:Page[]=[]
  revision=0
  reset(){
    this.ascent=[]
    this.upper=[]
    this.service=[]
    this.entry=[]
    this.revision++
  }
  current(f:Snapshot,i=f.crew-1):Page{
    if(f.entry.active)return this.entry[i]??(i===0?'entry':'data')
    if(f.insertion)return this.service[i]??(i===0?'burn':'data')
    if(!f.pilot)return 'data'
    const initial=this.ascent[i]??(i===0?'guide':'data')
    if(f.upper)return this.upper[i]??(i===0&&f.upper.manual?'burn':initial)
    return initial
  }
  next(f:Snapshot):Page{
    const page=this.current(f)
    if(f.entry.active)return page==='entry'?'data':'entry'
    if(page==='data')return f.pilot?'guide':'burn'
    return page==='guide'&&(f.upper||f.insertion)?'burn':'data'
  }
  cycle(f:Snapshot){
    if(!f.pilot&&!f.insertion&&!f.entry.active)return
    const selection=f.entry.active?this.entry:f.insertion?this.service:f.upper?this.upper:this.ascent
    selection[f.crew-1]=this.next(f)
    this.revision++
  }
}
