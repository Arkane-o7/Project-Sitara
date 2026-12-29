import {clamp,segment,tickHz,type Project} from './project'

// Piecewise mapping between absolute mission ticks and presentation time.
// Each sample starts from its output index, without accumulating a frame delta.
export function timeMap(project:Project){
  const end=project.source.end
  const nodes=project.speeds.map(k=>({...k,seconds:0}))
  for(let i=1;i<nodes.length;i++){
    const last=nodes[i-1]
    nodes[i].seconds=last.seconds+(nodes[i].tick-last.tick)/(last.rate*tickHz)
  }
  function seconds(tick:number){
    const a=nodes[segment(nodes,tick)]
    return a.seconds+(tick-a.tick)/(a.rate*tickHz)
  }
  const length=seconds(end)
  function source(second:number){
    let index=0
    for(let i=1;i<nodes.length&&nodes[i].seconds<=second;i++)index=i
    const a=nodes[index]
    const tick=clamp(a.tick+(second-a.seconds)*tickHz*a.rate,0,end)
    return Math.abs(tick-Math.round(tick))<1e-7?Math.round(tick):tick
  }
  return {seconds,source,length}
}
