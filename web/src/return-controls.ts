import type {Command,ReturnMeter,ReturnOption} from './pilot'

const commands:Record<number,Command>={
  11:'role',17:'belt',29:'return',31:'bank',33:'backup',36:'inflate',37:'window',38:'aids',
  41:'recover',43:'helm',44:'speed',46:'well',47:'exit',48:'escape'
}
export function dispatchKey(action:number):Command|undefined {return commands[action]}
export function formatDuration(seconds:number){
  const t=Math.max(0,Math.floor(seconds))
  return [Math.floor(t/3600),Math.floor(t/60)%60,t%60].map(n=>String(n).padStart(2,'0')).join(':')
}
export function meter(m:ReturnMeter){
  const {value,unit,decimals}=m
  if(value===null)return '—'
  if(unit==='clock')return formatDuration(value)
  if(unit==='lat'||unit==='lon'){
    const tag=unit==='lat'?(value<0?'S':'N'):(value<0?'W':'E')
    return Math.abs(value).toFixed(decimals)+'° '+tag
  }
  const q=value.toFixed(decimals)
  return (Number(q)===0?Math.abs(value).toFixed(decimals):q)+' '+unit
}
export function dial(o:Pick<ReturnOption,'min'|'max'|'step'>,current:number,delta:number){
  const n=(Math.round(current/o.step)+delta)*o.step
  if(o.min===0&&o.max===359)return (360+n)%360
  return Math.max(o.min,Math.min(o.max,Number(n.toFixed(6))))
}
export function nextRow(row:number,count:number,delta:number){
  return count?(Math.min(count-1,Math.max(0,row))+count+delta)%count:0
}
