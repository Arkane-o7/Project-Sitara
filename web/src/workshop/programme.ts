import {starter,valid,canPlan,type Design,type State} from './vehicle'

export const missions=[
  {title:'Reach space',brief:'Climb above 100 km. A single stage can do it.'},
  {title:'Make orbit',brief:'Raise the low point of your orbit above 150 km.'},
  {title:'Deliver a lab',brief:'Carry the science lab into orbit above 150 km.'},
  {title:'Free flight',brief:'Try your own design. No target or time limit.'},
  {title:'Raise the orbit',brief:'Reach orbit, then use two burns to lift your low point above 400 km.'}
]

export function objective(s:State,d:Design,goal:number){
  const orbit=s.period>0
  const achieved=goal===4?(orbit?s.periapsis/400000:0):goal===0?s.maxHeight/100000:goal===3?0:
    goal===2&&d.payload!==3?0:orbit?s.periapsis/150000:0
  return Math.min(1,Math.max(0,achieved))
}
export function guidance(s:State,d:Design,goal:number){
  if(s.phase==='breakup')return s.load>12?'The load exceeded 12 g. Reduce throttle or use fewer engines.':
    'Air loads broke the stack. Turn more gently and ease off in dense air.'
  if(s.phase==='impact')return 'Surface impact. Raise your nose earlier or add an upper stage.'
  if(s.burn.status==='turning')return s.burn.target>s.tick?'Turning to burn. Ignition in '+Math.ceil((s.burn.target-s.tick)*.05)+' s.':'Turning into position. Ignition waits for alignment.'
  if(s.burn.status==='firing')return 'Burning · '+s.burn.delivered.toFixed(1)+' of '+Math.hypot(...s.burn.request).toFixed(1)+' m/s'
  if(s.burn.status==='stopped')return 'Burn stopped. Check altitude and propellant.'
  if(canPlan(s)){
    if(goal===4&&s.periapsis<400000)return s.apoapsis>430000?'Choose Change orbit, then Round to lift your low point.':'Choose Change orbit, then Raise to lift your high point.'
    return 'Coasting · '+Math.floor(s.reserve)+' m/s left. Press P to change orbit.'
  }
  if(!s.automatic&&s.solids&&s.solidFuel<=0)return 'Boosters empty. Press Enter to release them.'
  if(!s.automatic&&!s.solids&&!s.fuel[s.active]&&s.active+1<d.stages.length)return 'Stage empty. Press Enter to light the next.'
  if(!s.fuel[s.active]&&!s.solids&&s.active+1===d.stages.length)return s.period&&s.periapsis>0?
    'Coasting. Check your low point on the map.':'No fuel left. Coasting on a path that returns to Earth.'
  if(!s.lever)return s.solidFuel>0?'Solids keep burning until empty.':'Coasting. Raise the liquid throttle to restart.'
  if(goal===2&&d.payload!==3)return 'You need the science lab for this mission.'
  if(s.time<15)return 'Try W to tip forward. Guidance can take over again.'
  if(s.assisted)return 'Guidance is steering. Use 4 for the orbit map.'
  if(s.height<20000)return 'Keep the nose high until the air thins.'
  return 'Tip toward the horizon to build orbital speed.'
}

export type Mission={id:string,ship:Design,goal:number,started:number,log:string[],tick:number,
  phase:State['phase'],maxHeight:number,periapsis:number,apoapsis:number,met:number,winner:boolean}
export type Programme={current:Design,goal:number,craft:Design[],runs:Mission[]}
const storageKey='sitara.hangar.1'
export class Archive {
  data:Programme={current:starter(),goal:1,craft:[],runs:[]}
  problem=''
  private locked=false
  constructor(){
    try{
      const raw=localStorage.getItem(storageKey)
      if(!raw)return
      const p=JSON.parse(raw)
      if(!valid(p.current)||!Number.isInteger(p.goal)||!missions[p.goal]||
          !Array.isArray(p.craft)||!p.craft.every(valid)||!Array.isArray(p.runs)||
          !p.runs.every((r:Mission)=>r&&valid(r.ship)&&Number.isInteger(r.goal)&&missions[r.goal]&&
            Array.isArray(r.log)&&r.log.every(line=>typeof line==='string'&&
              /^(go|stage|plan \d+ -?\d+ -?\d+ -?\d+|burn|cancel|helm -?\d+ \d+ \d+ [01] [01]|roll -?[01]|step \d+)$/.test(line))&&
            Number.isInteger(r.tick)&&r.tick>=0&&typeof r.id==='string'))throw Error()
      this.data=p
    }catch{
      this.locked=true
      this.problem='Cannot read the saved workshop. This session will stay in memory.'
    }
  }
  write(){
    if(this.locked)return
    try{localStorage.setItem(storageKey,JSON.stringify(this.data));this.problem=''}
    catch{this.problem='Storage full or unavailable. Changes are in memory only.'}
  }
  store(d:Design){
    const copy=structuredClone(d)
    const prior=this.data.craft.findIndex(p=>p.name===copy.name)
    if(prior!==-1)this.data.craft.splice(prior,1)
    this.data.craft.unshift(copy)
    this.write()
  }
  begin(ship:Design,goal:number,s:State){
    const run:Mission={id:crypto.randomUUID(),ship:structuredClone(ship),goal,started:Date.now(),
      log:['go'],tick:0,phase:s.phase,maxHeight:s.maxHeight,periapsis:s.periapsis,
      apoapsis:s.apoapsis,met:0,winner:false}
    this.data.runs.unshift(run)
    this.write()
    return run
  }
  journal(run:Mission,line:string,s:State){
    const last=run.log.at(-1)
    if(line.startsWith('step ')&&last?.startsWith('step ')){
      const total=Number(last.slice(5))+Number(line.slice(5))
      if(total<=24000)run.log[run.log.length-1]='step '+total
      else run.log.push(line)
    }else run.log.push(line)
    run.phase=s.phase
    run.maxHeight=s.maxHeight
    run.periapsis=s.periapsis
    run.apoapsis=s.apoapsis
    run.tick=s.tick
    run.met=s.time
    run.winner ||= objective(s,run.ship,run.goal)===1
  }
}
