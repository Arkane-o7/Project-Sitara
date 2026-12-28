// W3C Standard Gamepad positions. No vendor IDs or input histories are stored.
export const assignments={
  primary:0,back:1,secondary:2,alternate:3,station:4,camera:5,menu:8,pause:9,review:10,centre:11
} as const
export type Binding=keyof typeof assignments
export type PadAction=Binding|'up'|'down'|'left'|'right'
export type Profile={enabled:boolean,dead:number,gain:number,invert:boolean,swap:boolean,
                     bindings:Record<Binding,number>}
export const bindings=Object.keys(assignments) as Binding[]
export const positions=Object.values(assignments) as number[]
export function defaults():Profile {
  return {enabled:true,dead:.18,gain:1,invert:false,swap:false,bindings:{...assignments}}
}
const slot='sitara.controller.1'
const valid=(value:unknown):value is Profile=>{
  const p=value as Profile
  if(!p||![p.enabled,p.invert,p.swap].every(b=>typeof b==='boolean')||
     !Number.isFinite(p.dead)||p.dead<.06||p.dead>.45||
     !Number.isFinite(p.gain)||p.gain<.25||p.gain>2.5)return false
  const buttons=bindings.map(b=>p.bindings?.[b])
  return new Set(buttons).size===bindings.length&&buttons.every(n=>positions.includes(n))
}
export function readProfile(store?:Pick<Storage,'getItem'>):Profile {
  try{
    const p:unknown=JSON.parse((store??localStorage).getItem(slot)??'null')
    if(valid(p))return p
  }catch{/* Storage can be disabled for this document. */}
  return defaults()
}
export function writeProfile(profile:Profile,store?:Pick<Storage,'setItem'>) {
  if(!valid(profile))return false
  try{
    ;(store??localStorage).setItem(slot,JSON.stringify(profile))
    return true
  }catch{return false}
}
export function rebind(profile:Profile,key:Binding,index:number):Profile {
  const before=profile.bindings
  const previous=bindings.find(b=>before[b]===index)
  if(!previous||previous===key)return profile
  return {...profile,bindings:{...before,[key]:index,[previous]:before[key]}}
}

type Pair=[number,number]
export type PadFrame={
  state:'idle'|'release'|'ready'|'lost'|'unsupported'|'off'
  action?:PadAction
  walk:Pair
  look:Pair
  zoom:number
}
const rest=(state:PadFrame['state']):PadFrame=>({state,walk:[0,0],look:[0,0],zoom:0})
const directions=['up','down','left','right'] as const
const axis=(v:number)=>Number.isFinite(v)?Math.min(1,Math.max(-1,v)):0
function radial(x:number,y:number,dead:number):Pair {
  x=axis(x);y=axis(y)
  const distance=Math.hypot(x,y)
  if(distance<=dead)return [0,0]
  const scale=(Math.min(1,distance)-dead)/(1-dead)/distance
  return [x*scale,y*scale]
}
type Device=Pick<Gamepad,'buttons'|'axes'|'mapping'|'index'|'connected'|'id'>
const standard=(pad:Device)=>pad.mapping==='standard'&&pad.buttons.length>=16&&pad.axes.length>=4
function pressed(pad:Device){
  let mask=0
  for(let i=0;i<16;i++)if(i!==6&&i!==7&&pad.buttons[i]?.pressed)mask|=1<<i
  return mask
}

export class Controller {
  private index=-1
  private device=''
  private blocked=true
  private scope=''
  private held=0
  private repeatAt=Infinity
  private waiting=false
  private lastActive=-1
  get owned(){return this.index>=0}
  get selected(){return this.index}
  // A different controller can get the same index after disconnection.
  disconnect(){
    this.index=-1
    this.device=''
    this.suspend()
  }
  suspend(){
    this.blocked=true
    this.repeatAt=Infinity
    this.held=0
    this.waiting=false
    this.lastActive=-1
  }
  read(pads:readonly (Device|null)[],scope:string,now:number,p:Profile):PadFrame {
    if(!p.enabled){this.disconnect();return rest('off')}
    let pad=pads[this.index]
    if(this.owned&&(!pad?.connected||pad.id!==this.device||!standard(pad))){
      this.disconnect()
      return rest('lost')
    }
    if(!this.owned){
      let unsupported=false
      for(const entry of pads){
        if(!entry?.connected||!pressed(entry))continue
        if(!standard(entry)){unsupported=true;continue}
        pad=entry
        this.index=pad.index
        this.device=pad.id
        this.suspend()
        break
      }
      if(!this.owned)return rest(unsupported?'unsupported':'idle')
    }
    if(!pad)return rest('idle')
    const mask=pressed(pad)
    const l=p.swap?2:0,r=p.swap?0:2
    const [x,y]=radial(pad.axes[l],pad.axes[l+1],p.dead)
    const [u,v]=radial(pad.axes[r],pad.axes[r+1],p.dead)
    const left=axis(pad.buttons[6]?.value),right=axis(pad.buttons[7]?.value)
    const zoom=Math.abs(left-right)>.1?left-right:0
    const deflected=!!(x||y||u||v||left>.1||right>.1)
    if(scope!==this.scope){
      this.scope=scope
      this.repeatAt=Infinity
      this.waiting=deflected
    }
    if(this.blocked){
      this.blocked=!!mask||deflected
      this.held=mask
      return rest(this.blocked?'release':'ready')
    }
    if(!deflected)this.waiting=false
    const frame=rest('ready')
    if(!this.waiting){
      frame.walk=[x,y?-y:0]
      frame.look=[u*p.gain,v?(p.invert?-v:v)*p.gain:0]
      frame.zoom=zoom
    }
    // Exactly one action on a new edge. Conflicting gestures and held
    // confirmations are ignored. Only directional navigation may repeat.
    const edge=mask&~this.held
    const single=mask!==0&&!(mask&(mask-1))
    this.held=mask
    if(!single){
      this.repeatAt=Infinity
      this.lastActive=-1
      return frame
    }
    const i=31-Math.clz32(mask)
    if(i>=12){
      if(edge||this.lastActive===i&&now>=this.repeatAt){
        frame.action=directions[i-12]
        this.repeatAt=now+(edge?400:115)
      }
      this.lastActive=i
    }else if(edge){
      this.repeatAt=Infinity
      frame.action=bindings.find(k=>p.bindings[k]===i)
    }
    return frame
  }
}
