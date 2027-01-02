// Original, non-musical room tones for the interface. Keep them outside the
// physical microphone so the movie renderer and the vacuum mix stay silent.
export type Room='console'|'hangar'|'standby'

export function roomTone(ctx:AudioContext,output:AudioNode){
  // Reuse a short noise source. Filter it continuously across loop boundaries
  // and vary the airflow slowly, independently of the loop period.
  const buffer=ctx.createBuffer(1,16000*4,16000)
  const data=buffer.getChannelData(0)
  let seed=0x4c11
  for(let i=0;i<data.length;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    data[i]=seed/2147483648-1
  }
  const source=ctx.createBufferSource()
  source.buffer=buffer
  source.loop=true
  const master=ctx.createGain()
  master.gain.value=0
  master.connect(output)
  const band=(frequency:number,q:number)=>{
    const filter=ctx.createBiquadFilter()
    filter.type='bandpass'
    filter.frequency.value=frequency
    filter.Q.value=q
    const level=ctx.createGain()
    level.gain.value=0
    source.connect(filter).connect(level).connect(master)
    return {filter,level}
  }
  const fan=band(145,5),air=band(820,.85)
  const drift=ctx.createOscillator()
  drift.frequency.value=.093
  const depth=ctx.createGain()
  depth.gain.value=140
  drift.connect(depth).connect(air.filter.frequency)
  drift.start()
  source.start()
  let active:Room|undefined
  return (room:Room|undefined,level:number)=>{
    const now=ctx.currentTime
    if(room&&room!==active){
      const bay=room==='hangar',pad=room==='standby'
      fan.filter.frequency.setTargetAtTime(bay?108:pad?186:154,now,.12)
      fan.level.gain.setTargetAtTime(bay ? .56 : pad ? .23 : .45,now,.08)
      air.filter.frequency.setTargetAtTime(bay?590:pad?1360:830,now,.12)
      air.level.gain.setTargetAtTime(bay ? .09 : pad ? .054 : .07,now,.08)
    }
    active=room
    master.gain.setTargetAtTime(room?level:0,now,room ? .075 : .025)
  }
}
