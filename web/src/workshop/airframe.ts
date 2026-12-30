import type {Design} from './vehicle'

export type Cell={id:number,fill:number}
export type Mount={motor:number,joint:number,fins:number,tanks:Cell[]}
export type Tier=Mount&{engines:number}
export type Draft={name:string,start:number,payload:number,boosters:number,strap:number,coreDelay:number,stages:Tier[]}
type Unit={length:number,dry:number}
export type Catalogue={
  tanks:(Unit&{capacity:number,mix:number})[]
  engines:(Unit&{plate:number,flow:number,sea:number,vacuum:number,mix:number})[]
  boosters:(Unit&{radius:number,offset:number,capacity:number,duration:number,prompt:number,sea:number})[]
  payloads:{mass:number,length:number}[],joints:(Unit&{speed:number})[],finMass:number
}
export const engineNames=['','Pravah 85','Pravah 42','Prabal 140','Hima 22','Hima 9']
export const tankNames=['','L110','L55','L22','C32','C16','C8']
export const boosterNames=['','S203','S40','S12']
export const jointNames=['','Push ring','Soft release']
export const emptyTier=(joint=0):Tier=>({motor:0,engines:1,joint,fins:0,tanks:[]})
export const blank=(name:string,start=7200):Draft=>({name,start,payload:-1,boosters:0,strap:0,coreDelay:0,stages:[emptyTier()]})
export const modular=(d:Design)=>d.strap!==undefined
export function draft(d:Design):Draft{
  return {name:d.name,payload:d.payload,strap:d.strap??(d.boosters?1:0),
    boosters:d.boosters,start:d.start,coreDelay:d.coreDelay??0,
    stages:d.stages.map(({kit,tank,engines,fill},i)=>kit?{...structuredClone(kit),engines}:
      {engines,motor:tank===1?1:4,joint:i+1<d.stages.length?1:0,fins:0,tanks:[{id:tank===1?1:4,fill}]})}
}
const within=(n:number,a:number,b:number)=>Number.isInteger(n)&&n>=a&&n<=b
export function safeDraft(d:Draft):boolean{
  return !!d&&typeof d.name==='string'&&d.name.length<=32&&within(d.payload,-1,6)&&within(d.start,0,86399)&&
    [0,2,4].includes(d.boosters)&&within(d.strap,0,3)&&!!d.strap===!!d.boosters&&within(d.coreDelay,-1,135)&&
    Array.isArray(d.stages)&&within(d.stages.length,1,6)&&d.stages.every(t=>t&&within(t.motor,0,5)&&
      within(t.engines,1,4)&&within(t.joint,0,2)&&[0,2,4].includes(t.fins)&&
      Array.isArray(t.tanks)&&t.tanks.length<=8&&t.tanks.every(c=>c&&within(c.id,1,6)&&within(c.fill,0,100)))
}
export function flyable(d:Design){
  if(!d.stages.every(t=>t?.kit))return false
  const target=draft(d)
  return safeDraft(target)&&target.stages.every((t,i)=>t.motor&&t.tanks.some(c=>c.fill)&&
    !!t.joint===(i+1<target.stages.length)&&d.stages[i].tank===(t.motor<=3?1:2)&&
    t.tanks.every(c=>(c.id<=3)===(t.motor<=3)))&&
    (d.coreDelay??0)<=[0,135,80,50][d.strap!]
}
export function stageSpan(row:Tier,c:Catalogue){
  return (c.engines[row.motor-1]?.length??0)+(c.joints[row.joint-1]?.length??0)+
    row.tanks.reduce((v,x)=>v+c.tanks[x.id-1].length,0)
}
export function height(d:Draft,c:Catalogue){
  return d.stages.reduce((n,s)=>n+stageSpan(s,c),c.payloads[d.payload]?.length??0)
}
export function check(d:Draft,c:Catalogue){
  if(!safeDraft(d))return 'Invalid parts'
  if(d.payload<0)return 'Choose a payload to guide your rocket.'
  for(let i=d.stages.length-1;i>=0;--i){
    const t=d.stages[i],n='Stage '+(i+1)
    if(!t.tanks.length)return n+' needs a tank.'
    if(!t.motor)return n+' needs an engine.'
    if(t.tanks.some(tank=>c.tanks[tank.id-1].mix!==c.engines[t.motor-1].mix))
      return n+' has mismatched fuel. '+(t.motor<4?'Use L tanks.':'Use C tanks.')
    if(!t.tanks.some(v=>v.fill))return n+' has no fuel.'
    if(!!t.joint!==(i+1<d.stages.length))return 'Fit a separator between stages.'
  }
  if(d.strap&&height(d,c)<c.boosters[d.strap-1].length)return 'Use a shorter booster.'
  if(height(d,c)>160)return 'Remove a tank. Maximum height is 160 m.'
  if(d.coreDelay>(c.boosters[d.strap-1]?.duration??0))return 'Start before booster burnout.'
  return ''
}
export function designFor(d:Draft,c:Catalogue):Design{
  const error=check(d,c)
  if(error)throw Error(error)
  return {...d,stages:d.stages.map(({engines,...kit})=>{
    const total=kit.tanks.reduce((v,t)=>v+c.tanks[t.id-1].capacity,0)
    const load=kit.tanks.reduce((v,t)=>v+t.fill*c.tanks[t.id-1].capacity,0)
    return {tank:c.engines[kit.motor-1].mix,engines,kit:structuredClone(kit),fill:Math.round(load/total)}
  })}
}
export function partsLine(d:Design){
  return ['build','parts',d.payload,d.boosters,d.strap,d.coreDelay??0,d.stages.length,
    ...d.stages.flatMap(({engines,kit})=>[kit!.motor,engines,kit!.joint,kit!.fins,kit!.tanks.length,
      ...kit!.tanks.flatMap(t=>[t.id,t.fill])])].join(' ')
}
