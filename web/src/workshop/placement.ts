import {blank,emptyTier,safeDraft,type Draft,type Catalogue} from './airframe'
import type {Family,Item} from './shelf'

// Solving a placement never edits the active drawing. Drop commits a
// single checked snapshot, even if it moves an entire propulsion stage.
export type Pickup={item:Item,source?:string,copy?:boolean,stage?:number}
export type MountPoint={key:string,above:boolean}
export type Fit={next:Draft,key:string,tab:Family,caption:string,stage?:number}
export type Proposal=Fit|{error:string}
export const slot=(key:string)=>{
  const [kind,stage,tank]=key.split('-')
  return {kind:kind as Family,index:Number(stage??0),cell:Number(tank??0)}
}
export function hardwareId(d:Draft,key:string){
  const {kind,index,cell}=slot(key)
  const t=d.stages[index]
  return kind==='tank'?t?.tanks[cell]?.id:kind==='engine'?t?.motor:kind==='fin'?t?.fins:
    kind==='joint'?t?.joint:kind==='booster'?d.strap:kind==='payload'?d.payload:-1
}

export function removeIssue(d:Draft,key:string){
  const {kind,index}=slot(key)
  if(kind!=='joint')return ''
  const row=d.stages[index],upper=d.stages[index+1]
  if(!upper||upper.motor&&row.motor||upper.fins&&row.fins||upper.tanks.length+row.tanks.length>8)
    return 'Remove the extra engine or fins before merging stages. Maximum eight tanks.'
  return ''
}
export function remove(d:Draft,key:string){
  const {kind,index,cell}=slot(key)
  const t=d.stages[index]
  if(kind==='tank')t.tanks.splice(cell,1)
  if(kind==='engine'){t.motor=0;t.engines=1}
  if(kind==='joint'){
    // Caller has checked both sets of hardware can share one stage.
    const upper=d.stages[index+1]
    upper.tanks.unshift(...t.tanks)
    if(!upper.motor){upper.motor=t.motor;upper.engines=t.engines}
    upper.fins=upper.fins||t.fins
    d.stages.splice(index,1)
  }
  if(kind==='payload')d.payload=-1
  if(kind==='booster')d.boosters=d.strap=d.coreDelay=0
  if(kind==='fin')t.fins=0
}

function staged(d:Draft,pick:Pickup,target:number):Proposal{
  const from=pick.stage!,n=d.stages.length
  if(pick.copy&&n===6)return {error:'Six stages maximum.'}
  // Rings are connections between stages. Preserve the existing separation
  // policy at every boundary, even if the payload stage changes position.
  const rings=d.stages.map(t=>t.joint)
  const tier=pick.copy?structuredClone(d.stages[from]):d.stages.splice(from,1)[0]
  if(pick.copy)rings.splice(Math.min(n-1,target),0,tier.joint||1)
  d.stages.splice(target,0,tier)
  d.stages.forEach((s,i)=>{s.joint=rings[i]})
  return {next:d,key:'mount-'+target,tab:'tank',stage:target,
    caption:(pick.copy?'Copy':'Move')+' stage '+(from+1)+' to '+(target+1)}
}

export function plan(base:Draft,pick:Pickup,point:MountPoint,c:Catalogue):Proposal{
  const d=structuredClone(base)
  const {type,id,name}=pick.item,target=slot(point.key)
  let index=target.kind==='payload'?d.stages.length-1:Math.min(target.index,d.stages.length-1)
  if(pick.stage!==undefined)return staged(d,pick,index)
  const source=pick.source?slot(pick.source):undefined
  const src=source&&d.stages[source.index]
  const moving=source&&!pick.copy
  let row=d.stages[index]
  let key=type+'-'+index,tab:Family=type
  let caption=(pick.copy?'Copy ':moving?'Move ':'Fit ')+name
  if(type==='payload'){
    d.payload=id
    key='payload'
    tab='tank'
    if(base.payload>=0&&base.payload!==id)caption='Replace payload'
  }else if(type==='booster'){
    d.strap=id
    d.boosters=d.boosters||2
    if(d.coreDelay>c.boosters[id-1].duration)d.coreDelay=0
    key='booster'
    caption='Fit '+d.boosters+' × '+name
  }else if(type==='tank'){
    let at=target.kind==='tank'?Math.min(row.tanks.length,target.cell+Number(point.above)):
      target.kind==='engine'||target.kind==='fin'?0:row.tanks.length
    const tank=source?{...src!.tanks[source.cell]}:{id,fill:100}
    if(moving){
      src!.tanks.splice(source!.cell,1)
      if(src===row&&source!.cell<at)--at
    }
    if(row.tanks.length>=8)return {error:'Eight tanks per stage. Add a separator first.'}
    row.tanks.splice(at,0,tank)
    key='tank-'+index+'-'+at
    if(!row.motor)tab='engine'
    caption+=' · Stage '+(index+1)
  }else if(type==='engine'){
    const count=Math.min(c.engines[id-1].limit,src?.engines??row.engines)
    if(moving&&src!==row){
      if(row.motor)caption='Swap engine clusters'
      src!.motor=row.motor
      src!.engines=row.motor?row.engines:1
    }else if(row.motor&&row.motor!==id)caption='Replace with '+count+' × '+name
    row.motor=id
    row.engines=count
    if(!row.tanks.length)tab='tank'
  }else if(type==='joint'){
    if(target.kind==='joint'&&row.joint){
      if(moving&&src!==row)src!.joint=row.joint
      row.joint=id
      caption='Replace separator'
    }else{
      if(moving){
        const issue=removeIssue(base,pick.source!)
        if(issue)return {error:issue}
        if(source!.index+1===index&&target.kind==='tank')target.cell+=src!.tanks.length
        remove(d,pick.source!)
        if(source!.index<index)--index
        row=d.stages[index]
      }
      if(d.stages.length===6)return {error:'Six stages maximum.'}
      const lower=emptyTier(id)
      const at=target.kind==='tank'?target.cell+Number(point.above):0
      if(at&&at<row.tanks.length){
        lower.tanks=row.tanks.splice(0,at)
        lower.motor=row.motor
        lower.engines=row.engines
        lower.fins=row.fins
        row.fins=row.motor=0
        row.engines=1
        caption='Split stage '+(index+1)
      }else caption='New stage below '+(index+1)
      d.stages.splice(index,0,lower)
      key='joint-'+index
    }
    tab='tank'
  }else{
    if(moving&&src!==row)src!.fins=row.fins
    row.fins=id
    caption+=' · Stage '+(index+1)
  }
  if(!safeDraft(d))return {error:'That connection is not supported.'}
  return {next:d,key,tab,caption}
}

// Build the loose hardware with the same fixtures as an installed part.
export function looseDraft(base:Draft,pick:Pickup,c:Catalogue){
  const empty=blank('In hand')
  if(pick.stage!==undefined){
    const row=structuredClone(base.stages[pick.stage])
    empty.stages=[row]
    return empty
  }
  const solve=plan(empty,{item:pick.item},{key:'mount-0',above:false},c)
  if('error' in solve)throw Error(solve.error)
  const d=solve.next
  if(pick.source){
    const src=base.stages[slot(pick.source).index]
    if(pick.item.type==='engine')d.stages[0].engines=src.engines
    if(pick.item.type==='booster')d.boosters=base.boosters
  }
  return d
}
