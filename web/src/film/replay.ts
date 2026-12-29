import {Pilot} from '../pilot'
import {loadFlight,type Progress} from '../load-flight'
import {simulateVariant,variantProject,type Fork} from './variant'
import {departure} from './departure'
import {campaign,survey} from './ground'
import {missionProject,fromGround,fromDeparture,type Scene} from './scenes'
import {createProject,sourceOf,type Project} from './project'

export async function rehearsal(pilot:Pilot,stage?:Scene,lead=0){
  await pilot.run('read')
  await pilot.act('board')
  await pilot.act('ready')
  await pilot.act('count')
  await pilot.run('advance 14500 0')
  const {state,save}=await pilot.run('save')
  const ignition=pilot.events.find(e=>e.kind==='ignition')
  if(!ignition||!save)throw Error('The rehearsal did not reach ignition.')
  const source=sourceOf(state,save)
  const project=stage?missionProject(source,pilot.events,stage):createProject(source,Number(ignition.tick))
  if(stage)project.name='Gaganyaan · Ascent'
  project.tick=Math.max(0,project.tick-lead)
  return replay(pilot,project)
}

async function replay(pilot:Pilot,project:Project,events=pilot.events.slice()){
  const seek=async(tick:number)=>{
    const reply=await pilot.run('seek '+tick)
    if(Number(reply.replayEnd)!==project.source.end||Number(reply.state.tick)!==tick)
      throw Error('The mission did not reach the requested time.')
    return {state:reply.state,events:pilot.events.slice()}
  }
  const frame=await seek(project.tick)
  return {project,events,seek,frame,close:()=>pilot.close()}
}

// A scratch worker owns the entire load. An invalid file, a cancellation or
// a model mismatch can never alter the active replay or a stored command log.
export type Take={project:Project}|{record:string}|{scene:Scene;lead?:number}|{fork:Fork}
export async function reopen(take:Take,progress:Progress){
  const pilot=new Pilot()
  let installed=false
  try{
    const fork='fork' in take?take.fork:undefined
    const project='project' in take?take.project:fork?.base
    const record=project?.source.record??('record' in take?take.record:undefined)
    if('scene' in take&&fromGround(take.scene)){
      if(!await campaign(pilot,progress))return
    }else if('scene' in take&&fromDeparture(take.scene)){
      await departure(pilot)
      if(!progress({source:0,tick:+pilot.state.tick,target:+pilot.state.tick,ready:true}))return
    }else if(!await loadFlight(pilot,record??7,fork?step=>progress({...step,ready:false}):progress))return
    const {state,save}=await pilot.run('save')
    if(!save||record!==undefined&&save!==record)
      throw Error('The pilot could not reproduce the original recording.')
    const actual=sourceOf(state,save)
    if(project&&(Object.keys(actual) as (keyof typeof actual)[]).some(k=>actual[k]!==project.source[k]))
      throw Error('This model or mission revision does not match the film.')
    const events=pilot.events.slice()
    const ground=project?[]:await survey(pilot,events,progress)
    if(!ground)return
    if(ground.length&&!progress({source:0,tick:actual.end,target:actual.end,ready:true}))return
    let selected=project??missionProject(actual,events,'scene' in take?take.scene:undefined,ground)
    if('scene' in take&&take.lead)selected.tick=Math.max(0,selected.tick-take.lead)
    if(fork){
      if(!await simulateVariant(pilot,fork,progress))return
      const result=await pilot.run('save')
      if(!result.save)throw Error('The pilot could not save the new recording.')
      selected=variantProject(fork.base,sourceOf(result.state,result.save),fork.decision,fork.chase)
    }
    const loaded=await replay(pilot,selected,fork?pilot.events.slice():events)
    installed=true
    return loaded
  }finally{if(!installed)pilot.close()}
}
export type Replay=Awaited<ReturnType<typeof replay>>
