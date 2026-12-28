import type {ReturnOption,Snapshot} from './pilot'

export type WorkOrder={step:number;sequence:number;option:ReturnOption}

export function pickOrder(s:Snapshot,key:string):WorkOrder|undefined {
  const y=s.yard
  if(!y?.live||!y.panel)return
  const items=y.panel.options
  const option=key==='enter'?items[0]:items.find(o=>o.action===49&&
    (key==='d'?o.value===4||o.value===5:key==='h'?o.value===3:
      ['4','5','6'].includes(key)&&o.value===Number(key)+2))
  if(option)return {step:y.step,sequence:s.sequence,option}
}

// The pilot worker may cross a step boundary while a command is queued.
// Never map an old confirmation to the next load, or toggle a hold twice.
export function stillValid(s:Snapshot,order:WorkOrder){
  const y=s.yard,{action,value,enabled}=order.option
  return !!(enabled&&s.sequence===order.sequence&&y?.live&&y.step===order.step&&
    y.panel?.options.some(o=>o.enabled&&o.action===action&&o.value===value))
}

export function workStatus(s:Snapshot){
  const y=s.yard
  if(!y?.live)return ''
  if(s.paused)return 'Paused'
  if(y.stopped)return y.speed>0?'Braking':'Held'
  if(y.automatic)return 'Delegated'
  if(y.running)return 'Running'
  return y.approved?'Checked':'Review'
}
