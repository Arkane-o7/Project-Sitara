// Short original instrument and mechanism sounds. Cache single-channel buffers
// per device. The flight worklet still owns all physical microphone signals.
export type Cue='press'|'fit'|'release'|'shutter'|'count'|'final'|'hold'|'stage'

function synth(ctx:AudioContext,cue:Cue){
  const rate=ctx.sampleRate
  const length={press:.052,fit:.23,release:.15,shutter:.13,count:.09,final:.18,hold:.22,stage:.25}[cue]
  const result=ctx.createBuffer(1,Math.ceil(rate*length),rate)
  const samples=result.getChannelData(0)
  let seed=92381
  // Damped impacts with a short broadband strike and two material resonances.
  function contact(at:number,hz:number,decay:number,strength:number){
    for(let i=Math.round(at*rate);i<samples.length;i++){
      const t=Math.max(0,i/rate-at)
      seed=(Math.imul(1664525,seed)+1013904223)>>>0
      const noise=(seed/2147483648-1)*Math.exp(-t*580)
      const p=2*Math.PI*hz*t
      const ring=(Math.sin(p)+.38*Math.sin(2.71*p))*Math.exp(-t*decay)
      samples[i]+=strength*(.74*ring+noise)*Math.min(1,t*1800)
    }
  }
  function pulse(at:number,hz:number,duration:number){
    const end=Math.min(samples.length,Math.round((at+duration)*rate))
    for(let i=Math.ceil(at*rate);i<end;i++){
      const t=i/rate-at
      const env=Math.min(1,t/.005,(duration-t)/.026)
      samples[i]+=.185*env*Math.sin(2*Math.PI*hz*t)
    }
  }
  switch(cue){
    case 'press':contact(0,1260,165,.14);contact(.012,610,154,.065);break
    case 'fit':contact(0,740,84,.19);contact(.048,159,28,.32);contact(.056,962,55,.082);break
    case 'release':contact(0,292,59,.20);contact(.049,1050,80,.11);break
    case 'shutter':contact(0,1510,161,.21);contact(.016,415,68,.15);contact(.075,932,120,.18);break
    case 'count':pulse(0,845,.082);break
    case 'final':pulse(0,1180,.166);break
    case 'hold':pulse(0,495,.062);pulse(.108,495,.062);break
    case 'stage':contact(0,178,24,.26);contact(.03,782,49,.105);pulse(.095,1070,.102);break
  }
  return result
}

export function instruments(ctx:AudioContext,output:AudioNode){
  const buffers=new Map<Cue,AudioBuffer>()
  const gain=ctx.createGain()
  gain.connect(output)
  let last=-1
  function play(cue:Cue){
    if(cue==='press'&&ctx.currentTime-last<.055)return
    last=ctx.currentTime
    const buffer=buffers.get(cue)??synth(ctx,cue)
    buffers.set(cue,buffer)
    const source=ctx.createBufferSource()
    source.buffer=buffer
    source.connect(gain)
    source.start()
  }
  return {play,level:(value:number)=>gain.gain.setTargetAtTime(value,ctx.currentTime,.004)}
}

// Use simulation transitions, never wall timers. Ignore pauses, seeks, large
// jumps and holds so a player never hears a backlog of countdown pips.
export function flightCues(play:(cue:Cue)=>void){
  let previous:{time:number,count:number,hold:boolean,attached:number}|undefined
  return (time:number,seconds:number,hold:boolean,attached:number,live:boolean)=>{
    const last=previous
    const count=Math.ceil(seconds)
    previous=live?{time,count,hold,attached}:undefined
    if(!live)return
    if(!last||time<last.time||time-last.time>1.05){
      if(!hold&&count===5&&seconds>4.75)play('count')
      return
    }
    if(hold&&!last.hold)play('hold')
    else if(!hold&&count>=1&&count<=5&&count<last.count)play(count===1?'final':'count')
    else if(!hold&&(last.attached&~attached))play('stage')
  }
}
