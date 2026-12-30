import type {Snapshot} from './pilot'

type Attitude=NonNullable<Snapshot['pilot']>
const cyan='#76e8f2',white='#f8fcff',amber='#ffb65e',steel='#a4c1d5'

// Both instruments are centred on nominal elevation and zero cross-track
// command. Lower pitch moves up, in the direction of a forward stick input.
export function deflection(pitch:number,yaw:number,reference:number,radius:number){
  const delta=(pitch-reference+540)%360-180
  const distance=Math.hypot(delta,yaw)
  const scale=radius/Math.max(7,distance)
  return {x:yaw*scale,y:delta*scale,limited:distance>7}
}

const degrees=(angle:number)=>angle.toFixed(1).replace(/^-0\.0$/,'0.0')
function staging(f:Snapshot,p:Attitude){
  if(f.insertion)return f.insertion.jetControl?
    'RCS '+f.steering.jets+' · '+f.steering.spentKg.toFixed(2)+' kg':'ORBIT TANGENT'
  if(p.staged)return f.firing&8?'C32 BURN':'C32 COAST'
  if(!p.manualStages)return 'AUTO STAGING'
  if(p.ready==='boosters')return 'HS200 READY'
  if(p.ready==='core')return 'L110 READY'
  if(p.ready==='upper')return 'C32 READY'
  return f.attached&3?'MANUAL  HS200':f.attached&4?'MANUAL  L110':'MANUAL  C32'
}
export function describeAim(f:Snapshot){
  const p=f.pilot!
  return 'All angles in degrees. Guide pitch '+degrees(p.guide)+'. Command pitch '+degrees(p.pitch)+
    ', yaw '+degrees(p.yaw)+'. Actual nose pitch '+degrees(p.actualPitch)+', yaw '+degrees(p.actualYaw)+
    '. '+staging(f,p)+'.'
}

function dial(g:CanvasRenderingContext2D,p:Attitude){
  g.save()
  g.translate(94,146)
  g.lineWidth=2
  function ring(r:number){
    g.beginPath()
    g.arc(0,0,r,0,Math.PI*2)
    g.stroke()
  }
  g.strokeStyle='#577484'
  ring(79)
  g.fillStyle='#0b2436'
  g.fill()
  g.strokeStyle='#39586a'
  g.setLineDash([3,5])
  ring(60)
  ring(30)
  g.setLineDash([])
  g.strokeStyle='#648593'
  g.beginPath()
  for(const d of [-1,1]){
    g.moveTo(d*72,0);g.lineTo(d*18,0)
    g.moveTo(0,d*72);g.lineTo(0,d*18)
    for(const s of [30,60]){
      g.moveTo(-6,d*s);g.lineTo(6,d*s)
      g.moveTo(d*s,-6);g.lineTo(d*s,6)
    }
  }
  g.stroke()
  g.strokeStyle=cyan
  g.lineWidth=3
  ring(14)
  const cmd=deflection(p.pitch,p.yaw,p.guide,70)
  const actual=deflection(p.actualPitch,p.actualYaw,p.guide,70)
  g.save()
  g.translate(cmd.x,cmd.y)
  g.beginPath()
  g.moveTo(0,-9);g.lineTo(9,0);g.lineTo(0,9);g.lineTo(-9,0)
  g.closePath()
  g.strokeStyle=white
  g.stroke()
  if(cmd.limited){g.fillStyle=white;g.fill()}
  g.restore()
  g.translate(actual.x,actual.y)
  g.strokeStyle=amber
  g.lineJoin='round'
  g.lineWidth=5
  g.beginPath()
  g.moveTo(-22,0);g.lineTo(-9,0);g.lineTo(0,6);g.lineTo(9,0);g.lineTo(22,0)
  g.moveTo(0,-5);g.lineTo(0,-18)
  g.stroke()
  if(actual.limited){g.fillStyle=amber;g.fillRect(-4,-4,8,8)}
  g.restore()
}

// Paint in the instrument atlas, so the display belongs to the vehicle in
// every camera and clean capture. No extra scene draw or texture per seat.
export function guidance(g:CanvasRenderingContext2D,x:number,f:Snapshot){
  const p=f.pilot!
  g.save()
  g.translate(x,0)
  dial(g,p)
  function print(u:number,v:number,t:string,ink:string,size:number,align:CanvasTextAlign='left'){
    g.font='600 '+size+'px ui-monospace, Menlo, monospace'
    g.fillStyle=ink
    g.textAlign=align
    g.fillText(t,u,v)
  }
  print(377,86,'PITCH°',steel,21,'right')
  print(493,86,'YAW°',steel,21,'right')
  function row(y:number,label:string,ink:string,pitch:number,yaw?:number){
    print(193,y,label,ink,22)
    print(377,y,degrees(pitch),ink,28,'right')
    print(493,y,yaw===undefined?'—':degrees(yaw),ink,28,'right')
  }
  row(127,'GUIDE',cyan,p.guide)
  row(170,'CMD',white,p.pitch,p.yaw)
  row(214,'NOSE',amber,p.actualPitch,p.actualYaw)
  print(20,278,f.paused?'PAUSED':f.hold?'HOLD':['AUTO','ASSIST','DIRECT'][f.authority],f.paused||f.hold?amber:white,25)
  print(493,278,staging(f,p),p.manualStages&&p.ready!=='none'?amber:steel,24,'right')
  g.restore()
}
