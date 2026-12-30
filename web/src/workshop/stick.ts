import type {State} from './vehicle'

// Input edges are journalled, never a pose. A fast tap lasts a minimum
// of two physics ticks. The worker still advances only with elapsed time.
export function pilotStick(){
  const keys=new Set<string>()
  const pressedAt=new Map<string,number>()
  const releases=new Map<string,number>()
  let mode=1,jets=true,fine=false
  function clear(){
    keys.clear()
    releases.clear()
    pressedAt.clear()
    for(const el of document.querySelectorAll('[data-axis].down'))el.classList.remove('down')
  }
  function reset(s:State){
    clear()
    mode=s.stick?.mode??1
    jets=s.stick?.jets??true
    fine=false
  }
  const pair=(a:string,b:string)=>Number(keys.has(a))-Number(keys.has(b))
  function line(lever:number,automatic:boolean){
    const scale=fine?24:100
    return ['stick',pair('w','s')*scale,pair('d','a')*scale,pair('e','q')*scale,
      mode,lever,+automatic,pair('shift','control'),+jets].join(' ')
  }
  function down(key:string,state:boolean,tick:number){
    if(state)keys.add(key)
    else keys.delete(key)
    document.querySelector('[data-axis="'+key+'"]')?.classList.toggle('down',state)
    releases.delete(key)
    if(state)pressedAt.set(key,tick)
    else pressedAt.delete(key)
  }
  function input(key:string,on:boolean,tick:number,paused:boolean){
    if(on){
      if(keys.has(key)&&!releases.has(key))return false
      if(mode>=2&&key.length===1)mode=1
    }else{
      if(!keys.has(key))return false
      const minimum=(pressedAt.get(key)??tick)+2
      if(!paused&&tick<minimum){releases.set(key,minimum);return false}
    }
    down(key,on,tick)
    return true
  }
  function expire(tick:number){
    let changed=false
    for(const [key,limit] of releases){
      if(limit>tick)continue
      down(key,false,tick)
      changed=true
    }
    return changed
  }
  function neutral(){
    const changed=keys.size>0
    clear()
    return changed
  }
  function command(value:number){
    neutral()
    mode=value
  }
  return {
    line,input,neutral,reset,expire,command,
    pressed:(key:string)=>keys.has(key),
    next:()=>Math.min(...releases.values()),
    toggleFine:()=>fine=!fine, toggleJets:()=>jets=!jets,
    precision:()=>fine,mode:()=>mode,jets:()=>jets
  }
}
