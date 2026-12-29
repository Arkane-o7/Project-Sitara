import {Pilot} from '../pilot'
import {createProject,sourceOf,type Project} from './project'

export async function rehearsal(pilot:Pilot){
  await pilot.run('read')
  await pilot.act('board')
  await pilot.act('ready')
  await pilot.act('count')
  await pilot.run('advance 14500 0')
  const {state,save}=await pilot.run('save')
  const ignition=pilot.events.find(e=>e.kind==='ignition')
  if(!ignition||!save)throw Error('The rehearsal did not reach ignition.')
  const project=createProject(sourceOf(state,save),Number(ignition.tick))
  return replay(pilot,project)
}

async function replay(pilot:Pilot,project:Project){
  const events=pilot.events.slice()
  const seek=async(tick:number)=>{
    const reply=await pilot.run('seek '+tick)
    if(Number(reply.replayEnd)!==project.source.end||Number(reply.state.tick)!==tick)
      throw Error('The mission did not reach the requested time.')
    return {state:reply.state,events:pilot.events.slice()}
  }
  const frame=await seek(project.tick)
  return {project,events,seek,frame,close:()=>pilot.close()}
}

// Restore in a separate worker. A bad recording must leave the open take usable.
export async function reopen(project:Project){
  const pilot=new Pilot()
  try{
    const {source}=project
    const {state}=await pilot.run('restore '+source.record)
    const {save}=await pilot.run('save')
    const actual=sourceOf(state,save!)
    if((Object.keys(actual) as (keyof typeof actual)[]).some(k=>actual[k]!==source[k]))
      throw Error('This model or mission revision does not match the film.')
    return await replay(pilot,project)
  }catch(error){pilot.close();throw error}
}
export type Replay=Awaited<ReturnType<typeof replay>>
