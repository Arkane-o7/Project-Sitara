import {capsuleAdvice} from './capsule-advice'
import {landingAdvice} from './landing-advice'
import {starter,valid,waitingForCore,canDeploy,canPlan,canWalk,isBurning,type Route,type PlanetRoute,type Design,type State} from './vehicle'

import {accepts,empty,launchLog,record,sync,updateFlight,validFleet,type Operations,type Fleet} from './fleet'

export const missions=[
  {title:'Reach space',brief:'Climb above 100 km. A single stage can do it.'},
  {title:'Make orbit',brief:'Raise the low point of your orbit above 150 km.'},
  {title:'Deliver a lab',brief:'Carry the science lab into orbit above 150 km.'},
  {title:'Free flight',brief:'Try your own design. No target or time limit.'},
  {title:'Raise the orbit',brief:'Reach orbit, then use two burns to lift your low point above 400 km.'},
  {title:'Dock satellites',brief:'Take the twins into orbit. Deploy above a 150 km low point, then dock.'},
  {title:'Orbit the Moon',brief:'Launch in the evening. From Earth orbit, aim for the Moon and brake on arrival.'},
  {title:'Spacewalk',brief:'Launch a science lab. Go outside, reconnect the solar array and get back inside.'},
  {title:'Orbit Mars',brief:'Send a probe from Earth orbit. Brake before the closest pass to stay at Mars.'},
  {title:'Land on the Moon',brief:'Reach lunar orbit, pick a landing site and bring Indu down gently.'},
  {title:'Recover capsule',brief:'Reach orbit, slow down over Earth and land your uncrewed capsule at sea.'},
  {title:'Meet a spacecraft',brief:'Fly two rockets on one clock. Park one in orbit, then launch the other to meet it.'},
  {title:'Dock two flights',brief:'Launch one satellite per rocket. Meet at 225 m, release both and fly them together.'}
]

export {objective} from './fleet'
export function insertionHint(goal:number,payload:number,hand:boolean,map:boolean){
  if(payload===1)return 'Orbit reached · Choose Return to come home.'
  if(goal===8)return 'Parking orbit · Choose Fly to Mars.'
  if(goal===7)return 'Orbit reached · Press Enter to go outside.'
  if(goal===6||goal===9)return 'Parking orbit · Choose Fly to Moon.'
  if(payload===4)return 'Orbit reached · Deploy the satellites.'
  if(map)return 'Orbit reached · '+(hand?'O':'P')+' to plan a burn.'
  return hand?'Orbit reached · M for map or O to plan a burn.':'Orbit reached · Press 4 for the map or P to plan a burn.'
}

export function guidance(s:State,d:Design,goal:number,paused=false,hand=false,map=false){
  if(s.capsule)return capsuleAdvice(s.capsule)
  if(s.phase==='flying'&&goal===11&&canPlan(s)&&s.periapsis>=150000)
    return s.meeting?.mode==='complete'?(s.meeting.matched?'Matched at arrival. Watch the distance as you drift.':'Missed the target. Review both orbits in Fleet.'):
      'Use Fleet to choose a target or build a second rocket.'
  if(s.phase==='flying'&&goal===10&&d.payload!==1)return 'Fit a return capsule or try Sagar 01 under My rockets.'
  if(s.phase==='flying'&&d.payload===1&&!isBurning(s)){
    if(s.inserted&&s.periapsis>100000&&s.active===s.stages.length-1)return 'N opens a return forecast. Aim for open water.'
    if(s.height>=80000&&s.periapsis<=45000&&!s.thrust&&!s.solids&&s.active===s.stages.length-1)
      return 'Enter releases the capsule. A steep entry can overload it.'
  }
  if((s.phase==='breakup'||s.phase==='impact')&&s.ignition?.trigger===-1&&s.active===0)
    return 'The core stayed off. Try ignition during the booster burn with I or set a timer.'
  if(s.phase==='breakup')return s.load>12?'The load exceeded 12 g. Reduce throttle or use fewer engines.':
    'Air loads broke the stack. Turn more gently and ease off in dense air.'
  if(s.planet&&s.phase==='impact')return s.planet.entry?
    'Probe lost in the atmosphere. Aim higher or reset your departure trims.':'Probe lost on return to Earth.'
  if(s.landing)return landingAdvice(s.landing)
  if(s.journey?.impact)return 'Lunar impact. Try a higher pass or clear the speed correction.'
  if(s.phase==='impact')return 'Surface impact. Raise your nose earlier or add an upper stage.'
  const lab=s.lab
  if(lab&&!s.journey){
    if(lab.mode==='opening')return lab.egress?'Moving through the airlock. V changes view.':'Wait for the hatch. Try V for a closer view.'
    if(lab.mode==='boarding')return 'Securing the suit and closing the airlock.'
    if(lab.mode==='hauling')return lab.struck?'Hard contact. Safety line pulling you back.':!lab.gas?'Gas empty. Safety line pulling you back.':'Returning on the powered safety line.'
    if(lab.mode==='servicing')return 'Reconnecting the array · '+Math.floor(lab.work*100)+'%'
    if(lab.mode==='guiding')return '2 speeds up. Tap a jet to take over. H brakes.'
    if(lab.mode==='panel')return lab.fixed?'Array connected. Enter guides you home.':'At the panel. Enter reconnects the array.'
    if(lab.mode==='rail')return lab.fixed||lab.struck||!lab.gas?'Enter to board the lab.':'Tap W to push off or Enter to fly to the panel.'
    if(lab.mode==='manual'||lab.mode==='holding'){
      const gap=lab.fixed?lab.access:lab.gap
      if(lab.speed<.065&&gap<(lab.fixed?.15:.18))return lab.fixed?'Enter to board.':'In reach. Enter to reconnect.'
      if(lab.tension>0)return 'Line taut. H brakes or Reel in brings you back.'
      if(lab.speed>.3)return 'Fast drift. Brake with H before reaching the hull.'
      const depth=(lab.fixed?lab.home:lab.panel)[2]-lab.p[2]
      if(Math.abs(depth)>.13)return (depth>0?'Out · Q':'In · E')+' by '+Math.abs(depth).toFixed(2)+' m. Enter guides you.'
      return 'W/S up or down · A/D sideways · H brakes.'
    }
    if(lab.mode==='inside'&&!lab.fixed)return lab.gas<.26?'Low gas. Retry from Flight log.':'Back inside. Choose Spacewalk to try again.'
    if(lab.mode==='inside'&&lab.fixed&&!isBurning(s))return 'Inside · '+Math.round(lab.watts)+' W solar · '+lab.energy.toFixed(1)+' Wh generated.'
  }
  if(goal===7&&d.payload!==3)return 'Fit a science lab or try Vihari 01 in My rockets.'
  if(goal===7&&canWalk(s,d))return 'Enter starts the spacewalk. V changes view.'
  if(s.twins){
    const t=s.twins
    if(t.twoLaunch&&t.cue==='clear')return 'N to clear the rails or Space to watch.'
    if(t.twoLaunch&&t.cue==='fifty')return 'N to 50 m. H brakes and holds.'
    if(t.twoLaunch&&t.cue==='station')return 'N to hold at '+t.stopAt.toFixed(1)+' m.'
    if(t.twoLaunch&&t.mode==='approach')return 'N advances. H stops the approach.'
    if(t.twoLaunch&&t.mode==='latched')return 'Soft capture. N locks the latches.'
    if(t.mode==='damaged')return 'Hard contact damaged the ports. Open Flight log to retry.'
    if(t.mode==='docked')return t.link?'Power flowing · '+t.received.toFixed(2)+' Wh delivered.':'Docked. Share power or undock.'
    if(t.mode==='latched')return 'Soft capture. Watch the latches draw in.'
    if(t.mode==='backing')return 'Springs released. Braking at 3 m.'
    if(!t.cleared)return 'Separating. Wait for clearance.'
    if(t.mode==='departing')return 'Drifting to 15 m. Try 5× or Dock now.'
    if(t.mode==='approach')return t.gap<1?'Final approach. H to stop and hold.':'Closing. 2 for 5× or H to hold.'
    if(t.mode==='manual')return 'Tap the opposite jet to brake. H holds.'
    return 'Dock guides you in. W moves closer.'
  }
  if(goal!==6&&canDeploy(s,d))return 'Deploy the twins to take control of chaser A.'
  if(goal===12&&d.payload!==6)return 'Fit a docking satellite in the Hangar.'
  if(goal===5&&d.payload!==4)return 'Fit Twin satellites in the hangar to dock.'
  if(s.burn.status==='turning')return s.burn.target>s.tick?'Turning to burn. Ignition in '+Math.ceil((s.burn.target-s.tick)*.05)+' s.':'Turning into position. Ignition waits for alignment.'
  if(s.burn.status==='firing')return 'Burning · '+s.burn.delivered.toFixed(1)+' of '+Math.hypot(...s.burn.request).toFixed(1)+' m/s'
  if(s.burn.status==='stopped')return 'Burn stopped. Check altitude and propellant.'
  if(s.planet){
    const m=s.planet
    if(m.captured){
      const light=s.r.reduce((v,n,i)=>v+(n-m.mars[i])*s.sun[i],0)
      return light<0&&m.distance**2-light**2<m.radius**2?
        'In shadow. Coast ¼ orbit to look for sunlight.':'Mars orbit. V looks down. Try F2 when the Sun is low.'
    }
    if(m.height<=7e6)return m.outward>0?'Pass behind you. Check the braking forecast.':'Brake to stay at Mars. Fly past for a close look.'
    if(m.outward>0&&m.minimum<2e9)return 'Leaving Mars. Use Flight log to try another approach.'
    return 'Coast toward Mars. Stop at Braking point to enter orbit.'
  }
  if(goal===8){
    if(d.payload!==0)return 'Choose a survey probe or try Lohit 01.'
    if(s.inserted){
      if(s.active+1!==s.stages.length)return 'Coast on the last stage to depart.'
      if(s.reserve<4750)return 'Too little fuel. Try Lohit 01 in My rockets.'
      if(s.periapsis<150000||s.apoapsis>950000)return 'Change orbit to stay between 150 and 950 km.'
      if(s.world>172800)return 'Departure window closed. Retry from Flight log.'
      return 'Choose Fly to Mars to plot a crossing.'
    }
  }
  if(goal===9&&d.payload!==5)return 'Choose the Moon lander or try Indu 01 in My rockets.'
  const j=s.journey
  if(j){
    if(j.captured){
      if(d.payload===5)return 'Now in lunar orbit. Choose Land to preview your descent.'
      const intoSun=s.r.reduce((v,n,i)=>v+(n-j.moon[i])*s.sun[i],0)
      const shade=intoSun<0&&j.moonDistance**2-intoSun**2<j.radius**2
      return shade?'In shadow. Coast ¼ orbit toward daylight.':'In lunar orbit. V looks down. Try a photo with F2.'
    }
    if(j.moonHeight<=8e6)return 'Brake to enter orbit. Keep coasting for a flyby.'
    if(j.outward>0)return 'Leaving the Moon. Open Flight log to try another approach.'
    return 'Coast to the pass, then brake to stay in orbit.'
  }
  if((goal===6||goal===9)&&s.inserted){
    if(s.reserve<3000)return 'Too little fuel. Try '+(goal===9?'Indu':'Chandra')+' 01 under My rockets.'
    if(s.periapsis<150000||s.apoapsis>1200000)return 'Change orbit to stay between 150 and 1,200 km.'
    return 'Choose Fly to Moon to aim your departure.'
  }
  if(canPlan(s)){
    if(goal===4&&s.periapsis<400000)return s.apoapsis>430000?'Choose Change orbit, then Round to lift your low point.':'Choose Change orbit, then Raise to lift your high point.'
    return 'Coasting · '+Math.floor(s.reserve)+' m/s left. Press '+(hand?'O':'P')+' to change orbit.'
  }
  if(!s.automatic&&s.solids&&s.solidFuel<=0)return 'Boosters empty. Press Enter to release them.'
  if(s.active===0&&s.ignition?.first===-1){
    if(!s.lever)return 'Liquid power is zero. Raise the throttle to fire the core.'
    if(!waitingForCore(s))return paused?'Core armed. Resume to fire.':'Core armed for ignition.'
    if(s.ignition.trigger<0){
      if(!s.solidFuel)return 'Coasting. Press I now to start the core.'
      if(s.assisted||s.tick>=(s.ignition.prompt??0))
        return s.tick<(s.ignition.prompt??0)?'I starts the core. Time pauses at '+(s.ignition.prompt??0)/20+' s.':
          paused?'Press I to ignite, then resume.':'Press I to start the core.'
    }else if(s.assisted)return 'Core start at T+'+s.ignition.delay+' s. I starts it early.'
  }
  if(!s.automatic&&!s.solids&&!s.fuel[s.active]&&s.active+1<d.stages.length)return 'Stage empty. Press Enter to light the next.'
  if(!s.fuel[s.active]&&!s.solids&&s.active+1===d.stages.length)return s.period&&s.periapsis>0?
    'Coasting. Check your low point on the map.':'No fuel left. Coasting on a path that returns to Earth.'
  if(!s.lever)return s.solidFuel>0?'Solids keep burning until empty.':'Coasting. Raise the liquid throttle to restart.'
  if(!s.assisted){
    if(s.period>0&&s.periapsis>=150000)return 'Orbit reached. Cut power with X to stop climbing.'
    if(!s.tick)return 'You fly. C jumps to your next decision. Space flies in real time.'
    if(s.lever&&s.fuel[s.active]||s.solidFuel>0){
      const turn=Math.round(s.cue)-s.target
      if(Math.abs(turn)>=2)return (turn>0?'S raises':'W lowers')+' the nose. Aim for '+Math.round(s.cue)+'° or tap R. C advances.'
      return 'Hold this pitch. C advances. Enter releases an empty stage.'
    }
  }
  if(goal===2&&d.payload!==3)return 'You need the science lab for this mission.'
  if(s.time<15)return 'Try W to tip forward. Guidance can take over again.'
  if(s.assisted)return 'Guidance is steering. '+(hand?'M':'4')+(map?' returns to flight.':' opens the map.')
  if(s.height<20000)return 'Keep the nose high until the air thins.'
  return 'Tip toward the horizon to build orbital speed.'
}

export type LandingSave={log:string[],tick:number,maxHeight:number}
export type Mission={branch?:{parent:string,tick:number},handLaunch?:boolean,id:string,entrySave?:LandingSave,landingSave?:LandingSave,slot?:number,route?:Route,planetRoute?:PlanetRoute,ship:Design,goal:number,started:number,log:string[],tick:number,
  phase:State['phase'],maxHeight:number,periapsis:number,apoapsis:number,met:number,winner:boolean}
export type Programme={fleet:Operations,current:Design,goal:number,craft:Design[],runs:Mission[]}
function validPath(r:Mission){
  const c=r.planetRoute
  if(!c)return true
  const point=(v:unknown)=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite)
  return !r.slot&&r.ship.payload===0&&accepts(c.command)&&c.command.startsWith(c.corrected?'redirect ':'outbound ')&&r.log.includes(c.command)&&
    (c.intercept===undefined||Number.isSafeInteger(c.intercept)&&c.intercept>0&&c.intercept<=725760000)&&
    [c.earth,c.mars,c.position].every(point)&&Array.isArray(c.points)&&c.points.length>=2&&c.points.length<256&&
    c.points.every(point)&&[c.earthTrack,c.marsTrack].every(v=>Array.isArray(v)&&v.length===c.points.length&&v.every(point))&&
    [c.gate,c.ticks,c.brakeAt,c.arrival].every(Number.isSafeInteger)&&
    c.arrival>c.gate&&c.arrival-c.gate===c.ticks-c.brakeAt&&c.gate>0&&c.arrival<=725760000&&
    [c.height,c.speed,c.infinity,c.brake,c.forward,c.up,c.normal,c.delay,c.seconds].every(Number.isFinite)
}
const storageKey='sitara.hangar.1'
export class Archive {
  data:Programme={fleet:empty(),current:starter(),goal:1,craft:[],runs:[]}
  problem=''
  private locked=false
  constructor(){
    try{
      const raw=localStorage.getItem(storageKey)
      if(!raw)return
      const p=JSON.parse(raw)
      if(p.fleet===undefined)p.fleet=empty()
      if(!valid(p.current)||!Number.isInteger(p.goal)||!missions[p.goal]||
          !Array.isArray(p.craft)||!p.craft.every(valid)||!Array.isArray(p.runs)||
          !p.runs.every((r:Mission)=>r&&valid(r.ship)&&Number.isInteger(r.goal)&&missions[r.goal]&&
            Array.isArray(r.log)&&r.log.every(accepts)&&validPath(r)&&
            (r.branch===undefined||!r.slot&&r.branch&&typeof r.branch.parent==='string'&&
              Number.isSafeInteger(r.branch.tick)&&r.branch.tick>=0&&r.branch.tick<=r.tick)&&
            (!r.entrySave||!r.slot&&r.ship.payload===1&&Number.isSafeInteger(r.entrySave.tick)&&
              Number.isFinite(r.entrySave.maxHeight)&&Array.isArray(r.entrySave.log)&&r.entrySave.log.every(accepts))&&
            (!r.landingSave||!r.slot&&r.ship.payload===5&&Number.isSafeInteger(r.landingSave.tick)&&
              Number.isFinite(r.landingSave.maxHeight)&&Array.isArray(r.landingSave.log)&&r.landingSave.log.every(accepts))&&
            Number.isInteger(r.tick)&&r.tick>=0&&typeof r.id==='string'))throw Error()
      if(!validFleet(p))throw Error()
      this.data=p
    }catch{
      this.locked=true
      this.problem='Cannot read the saved workshop. This session will stay in memory.'
    }
  }
  block(message:string){
    this.problem=message
    this.locked=true
    this.data.fleet.enabled=false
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
  begin(ship:Design,goal:number,s:State,f?:Fleet){
    const run:Mission={id:crypto.randomUUID(),ship:structuredClone(ship),goal,started:Date.now(),
      log:['go'],tick:0,phase:s.phase,maxHeight:s.maxHeight,periapsis:s.periapsis,
      apoapsis:s.apoapsis,met:0,winner:false}
    this.data.runs.unshift(run)
    if(f){
      run.slot=f.active
      run.log=[]
      launchLog(this.data,ship,f.active)
      sync(this.data,f)
    }
    this.write()
    return run
  }
  fork(source:Mission,s:State,log:string[]){
    if(source.slot||s.phase!=='flying'||log[0]!=='go'||!log.every(accepts))
      throw Error('Cannot save this branch.')
    const run:Mission={id:crypto.randomUUID(),branch:{parent:source.id,tick:s.tick},ship:structuredClone(source.ship),
      handLaunch:source.handLaunch,goal:source.goal,started:Date.now(),log:log.slice(),tick:s.tick,phase:s.phase,
      maxHeight:s.maxHeight,periapsis:s.periapsis,apoapsis:s.apoapsis,met:s.time,winner:false}
    updateFlight(run,s)
    this.data.runs.unshift(run)
    this.write()
    return run
  }
  journal(run:Mission,line:string,s:State,f?:Fleet){
    if(run.slot){
      if(!f||f.active!==run.slot)throw Error('Unexpected programme switch.')
      sync(this.data,f,line)
    }else{
      record(run.log,line)
      updateFlight(run,s)
    }
  }
}
