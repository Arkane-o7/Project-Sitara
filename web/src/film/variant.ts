import type {FlightEvent,Pilot} from '../pilot'
import type {Progress} from '../load-flight'
import {defaultLens,keyed,tickHz,upsert,type Flight,type Project} from './project'
import {eventTick} from './scenes'
import type {Edit} from './edit'

export type Decision={kind:'nominal'|'escape';tick:number}|{kind:'short'|'hold';tick:number;seconds:number}
export type Fork={base:Project;decision:Decision;branch:number;saveBase:boolean;chase?:number}

export function variantPoint(p:Project,events:FlightEvent[]){
  const launch=eventTick(events,'ignition')
  const escape=eventTick(events,'umbilical-clear')
  const fired=eventTick(events,'pad-abort')
  const armed=eventTick(events,'cutoff-armed')
  const cutoff=eventTick(events,'upper-cutoff')
  const canBurn=launch!==undefined&&p.tick>=launch&&
    p.tick<(armed??Infinity)&&p.tick<(cutoff??Infinity)&&p.tick<launch+800*tickHz
  const canEscape=launch!==undefined&&escape!==undefined&&escape<launch&&fired===undefined
  const canHold=canEscape&&!events.some(e=>e.kind==='hold'&&+e.tick>=escape!&&+e.tick<launch!)
  return {launch,escape,canBurn,canEscape,canHold}
}

export function nextBranch(parent:Project,films:Project[]){
  const {model,run,branch}=parent.source
  const used=new Set([branch])
  for(const p of films)if(p.source.model===model&&p.source.run===run)used.add(p.source.branch)
  let next=branch
  do next=next===4294967295?1:next+1
  while(used.has(next))
  return next
}

// Freeze an exact working copy, including an unkeyed preview, without
// changing the prior undo stack, recording or last saved version.
export function baseline(edit:Edit,saved:boolean,films:Project[]){
  const p=structuredClone(edit.project)
  p.preview=edit.preview
  if(edit.draft){
    const cam=p.cameras.find(c=>c.id===edit.track.id)!
    upsert(cam.keys,{...structuredClone(edit.lens),tick:p.tick,curve:edit.key?.curve??'linear'})
  }
  const old=films.find(q=>q.id===p.id)
  if(old&&saved&&!edit.draft&&old.source.record===p.source.record&&old.saved===p.saved)
    return {base:p,saveBase:false}
  if(old||p.saved||edit.draft){
    p.id=crypto.randomUUID()
    p.name=p.name.slice(0,51)+' · Baseline'
  }
  p.saved=0
  return {base:p,saveBase:true}
}

// Offer a continuation only when the authored edit ends with a ground
// tracking lens. Never replace an authored cut, static view or moving key.
export function chaseAfter(p:Project,launch:number|undefined){
  if(launch===undefined||p.cameras.length>=32)return
  const final=p.cuts.at(-1)!
  const camera=p.cameras.find(c=>c.id===final.camera)!
  const pose=camera.keys.at(-1)??camera.pose
  if(!['free','range','tower'].includes(pose.mount)||!['stack','crew','base'].includes(pose.target))return
  const last=Math.max(final.tick,camera.keys.at(-1)?.tick??0)
  const cut=Math.max(launch+12*tickHz,last+2*tickHz)
  if(cut<launch+800*tickHz)return cut
}

function trackingShot(p:Project,tick:number,name:string,focal:number){
  if(p.cameras.length>=32)throw Error('The tracking shot needs a free camera track.')
  const used=new Set(p.cameras.map(c=>c.id))
  let id=1
  while(used.has(id))id++
  p.cameras.push({id,name,pose:{...defaultLens('chase'),focal},keys:[]})
  upsert(p.cuts,{tick,camera:id})
}

export function variantProject(base:Project,source:Flight,d:Decision,chase?:number){
  if(source.run!==base.source.run||source.model!==base.source.model||source.seed!==base.source.seed||
     source.branch===base.source.branch||source.end<d.tick)
    throw Error('The flight core did not create a separate branch.')
  const p=structuredClone(base)
  p.origin={id:base.id,tick:d.tick,branch:base.source.branch}
  p.id=crypto.randomUUID()
  p.saved=0
  p.source=source
  p.tick=d.tick
  p.preview=null
  const label=d.kind==='short'?'Cutoff T+'+d.seconds+' s':d.kind==='hold'?'Hold '+d.seconds+' s':
    d.kind==='escape'?'Pad escape':'Nominal ascent'
  p.name=label+' · B'+source.branch
  const finish=source.end
  // The only mechanical timing change mapped to the edit is a deliberate
  // count hold. Move subsequent keys and cuts by the commanded hold time.
  const shift=(n:number)=>d.kind==='hold'&&n>d.tick?n+d.seconds*tickHz:n
  const trim=<T extends {tick:number}>(items:T[])=>items.filter(k=>k.tick<=finish)
  for(const track of p.cameras){
    for(const k of track.keys)k.tick=shift(k.tick)
    if(track.keys.some(k=>k.tick>finish)){
      const last=keyed(track,finish)
      track.keys=trim(track.keys)
      upsert(track.keys,{...last,tick:finish,curve:'hold'})
    }
  }
  for(const k of [...p.cuts,...p.speeds])k.tick=shift(k.tick)
  p.cuts=trim(p.cuts)
  p.speeds=trim(p.speeds)
  if(p.reel){
    p.reel=p.reel.map(r=>({...r,start:shift(r.start),end:Math.min(finish,shift(r.end))})).filter(r=>r.start<r.end)
    if(!p.reel.length){
      delete p.reel
      if(p.output)delete p.output.reel
    }
  }
  if(p.output){
    p.output.start=shift(p.output.start)
    p.output.end=Math.min(finish,shift(p.output.end))
    if(p.output.start>=p.output.end)delete p.output
  }
  if(d.kind==='escape'){
    p.cuts=p.cuts.filter(c=>c.tick<d.tick)
    trackingShot(p,d.tick,'Escape tower',21)
    delete p.output
  }else if(chase!==undefined&&shift(chase)<=finish){
    trackingShot(p,shift(chase),'Follow ascent',32)
  }
  return p
}

export async function simulateVariant(pilot:Pilot,fork:Fork,progress:Progress){
  const {base,branch,decision:d}=fork
  const {launch,escape,canEscape,canBurn,canHold}=variantPoint(base,pilot.events)
  if(launch===undefined)throw Error('Choose a take with a recorded ignition.')
  const pad=d.kind==='hold'||d.kind==='escape'
  if(pad?(!canEscape||escape!==d.tick):(!canBurn||d.tick!==base.tick))
    throw Error('Choose a point before the upper-stage cutoff command.')
  if(d.kind==='short'&&(!Number.isInteger(d.seconds)||d.seconds<310||d.seconds>800||
      d.tick>=launch+d.seconds*tickHz))throw Error('Choose a future cutoff from T+310 to T+800 s.')
  if(d.kind==='hold'&&!canHold)throw Error('Reopen the original countdown to change an existing hold.')
  if(d.kind==='hold'&&(!Number.isInteger(d.seconds)||d.seconds<1||d.seconds>120))
    throw Error('Choose a hold of 1 to 120 seconds.')
  await pilot.run('branch '+d.tick+' '+branch)
  if(pilot.state.branch!==branch||Number(pilot.state.tick)!==d.tick)
    throw Error('Could not return to the fork point.')
  if(d.kind==='short')await pilot.act('cutoff',d.seconds)
  if(d.kind==='escape')await pilot.act('escape',2)
  if(d.kind==='hold'){
    await pilot.act('hold')
    await pilot.advance(d.seconds*tickHz,0)
    await pilot.act('release')
  }
  // A bounded rehearsal. Terminal states can stop the pilot before this
  // horizon. Keep its actual final tick and event log in the new film.
  const target=d.kind==='escape'?d.tick+300*tickHz:launch+(910+(d.kind==='hold'?d.seconds:0))*tickHz
  for(;;){
    const tick=Number(pilot.state.tick)
    if(!progress({source:0,tick,target,ready:false}))return false
    if(tick>=target)break
    await pilot.advance(Math.min(target-tick,2048),0)
    if(Number(pilot.state.tick)===tick)break
  }
  const check=eventTick(pilot.events,d.kind==='escape'?'pad-abort':d.kind==='short'?'early-cutoff':'ignition')
  const expected=d.kind==='escape'?d.tick:d.kind==='short'?launch+d.seconds*tickHz:
    launch+(d.kind==='hold'?d.seconds*tickHz:0)
  if(check!==expected)throw Error('The pilot did not reach the requested event. The current film is unchanged.')
  return progress({source:0,tick:+pilot.state.tick,target,ready:true})
}
