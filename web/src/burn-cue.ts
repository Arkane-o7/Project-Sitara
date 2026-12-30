import type {Snapshot} from './pilot'

const two=(v:number)=>String(v).padStart(2,'0')
function clock(value:number){
  const tenths=Math.round(Math.abs(value)*10)
  return two(Math.floor(tenths/600))+':'+two(Math.floor(tenths/10)%60)+'.'+tenths%10
}

// Report a significant component of the actual burn in its moving frame.
// This coaching threshold does not affect guidance or the orbital verdict.
export function offAxis(f:Snapshot){
  const dv=f.serviceDv
  if(!dv)return
  const minimum=Math.max(1,dv.total*.05)
  const radial=Math.abs(dv.radial),normal=Math.abs(dv.normal)
  if(-dv.transverse>Math.max(minimum,radial,normal))
    return (-dv.transverse).toFixed(1)+' m/s backward'
  if(radial>minimum&&radial>=normal)
    return radial.toFixed(1)+' m/s '+(dv.radial<0?'inward':'outward')
  if(normal>minimum)return normal.toFixed(1)+' m/s '+(dv.normal<0?'right':'left')
}

export function reviewAim(f:Snapshot){
  const component=offAxis(f)
  if(component)return 'The burn added '+component+'. Aim for 100% Forward and check the timing.'
}

// Two displays, one decision. At ignition the quantity crossing zero is
// time to light the engine. While firing it is a signed speed difference.
export function burnCue(f:Snapshot){
  const u=f.upper,b=f.insertion,burn=u??b
  if(!burn)return
  const coast=f.phase==='transfer'
  const error=coast?b!.igniteIn!:burn.deltaV
  const past=coast&&!b!.ascending
  const passed=!!u&&u.deltaV<0
  const unreachable=!!u&&!passed&&u.cutIn===null
  const near=!past&&!unreachable&&Math.abs(error)<=(coast||u?1:.25)
  const missed=past||!near&&error<0
  const when=u?(unreachable?'Fuel left':'Est. cut in'):coast?past?'Apogee':Math.abs(error)<.05?'Ignition':error<0?'Late by':'Ignition in':'Burn time'
  const time=u?(passed?(near?'00:00.0':'Passed'):clock(u.cutIn??u.fuelIn)):past?'Passed':clock(coast?error:b!.elapsed)
  const target=coast?'Apogee Δv':'Speed error'
  const speed=(Math.abs(burn.deltaV)<.005?'0.00':burn.deltaV.toFixed(2)).replace('-','−')
  // Preserve the higher closing speed of the upper stage on both scales.
  const span=u?16:coast?12:3
  const position=Math.min(1,Math.max(-1,error/span))
  const disabled=f.paused||(u?!u.canCut:!coast&&b!.elapsed===0)
  const title=u?'C32-G cutoff':coast?'Orbit insertion':'Service burn'
  const action=u?'Cut engine':coast?'Start burn':'Cut engines'
  const note=f.paused?'Paused · Resume to fly':
    past?'Apogee passed. Check your orbit.':
    unreachable?'Check aim and fuel':
    !burn.manual?(coast?'Guidance will start the burn':'Guidance will cut at zero'):
    near?(coast?'Ignition window':'Cut at zero now'):
    coast?(error>0?'Start when the timer hits zero':'Late ignition changes the orbit'):
    error>0?'Cut as speed error reaches zero':'Past target · Check apogee'
  return {when,time,target,speed,span,position,near,missed,past,unreachable,disabled,
    title,action,note,coast,manual:burn.manual,header:u?'C32-G':coast?'INSERT':'SERVICE'}
}

export function describeBurn(f:Snapshot){
  const c=burnCue(f)!
  return c.title+'. '+(c.manual?'Manual. ':'Automatic. ')+c.when+' '+c.time+
    '. '+c.target+' '+c.speed+' metres per second. '+c.note
}

// The centre mark is always zero. Arrival moves the needle rightward.
// Draw a wedge at the edge when the reading exceeds the calibrated span.
export function paintBurn(g:CanvasRenderingContext2D,x:number,c:NonNullable<ReturnType<typeof burnCue>>,paused:boolean){
  const ink='#eff8ff',steel='#a4c1d5',warn='#ffae88',go='#86ffda'
  const signal=c.near?go:c.missed||c.unreachable?warn:'#ffc278'
  g.save()
  g.translate(x,0)
  function label(x:number,y:number,t:string,size:number,colour=steel,align:CanvasTextAlign='left'){
    g.textAlign=align
    g.fillStyle=colour
    g.font='600 '+size+'px ui-monospace, Menlo, monospace'
    g.fillText(t,x,y)
  }
  label(20,88,c.when.toUpperCase(),22)
  label(492,88,c.target.toUpperCase()+' m/s',22,steel,'right')
  label(20,133,c.time,40,signal)
  label(492,133,c.speed,40,signal,'right')
  if(!c.past){
    g.fillStyle='#648395'
    g.fillRect(36,172,440,2)
    for(let step=-10;step<=10;step++){
      const size=step%5?6:12
      g.fillStyle=step?steel:ink
      g.fillRect(255+22*step,173-size,step?2:4,size*2)
    }
    const m=256-c.position*220
    g.fillStyle=signal
    g.beginPath()
    if(Math.abs(c.position)===1){
      g.moveTo(m-10*c.position,173)
      g.lineTo(m+5*c.position,162)
      g.lineTo(m+5*c.position,184)
    }else{
      g.moveTo(m-10,153)
      g.lineTo(m+10,153)
      g.lineTo(m,169)
    }
    g.closePath()
    g.fill()
    g.fillRect(m-2,167,4,21)
    label(20,218,'+'+c.span,22)
    label(256,218,c.coast?'0 s':'0 m/s',22,ink,'center')
    label(492,218,'−'+c.span,22,steel,'right')
  }else label(256,195,'APOGEE PASSED',25,warn,'center')
  const msg=paused?'PAUSED':c.unreachable?'CHECK AIM / FUEL':
    c.past?'CHECK ORBIT':c.near&&c.manual?(c.coast?'START NOW':'CUT NOW'):
    c.missed?(c.coast?'LATE IGNITION':'PAST TARGET'):
    c.coast?'START AT ZERO':'CUT AT ZERO'
  label(20,278,c.manual?'MANUAL':'AUTO',24,ink)
  label(492,278,msg,24,signal,'right')
  g.restore()
}
