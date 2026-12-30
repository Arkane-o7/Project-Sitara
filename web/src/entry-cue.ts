import type {ExpectedContact,LandingEstimate,Snapshot} from './pilot'

const ink='#f0f8ff',steel='#a4c8db',amber='#ffba67',mint='#81f2cd',warn='#ff9a84'

export function bankAngle(angle:number|null,precision:number){
  if(angle===null)return '—'
  const degrees=Math.abs(angle).toFixed(precision)
  return (Number(degrees)===0?'':angle>0?'L ':'R ')+degrees+'°'
}

export function contactLabel(p:ExpectedContact|null|undefined){
  if(!p)return '—'
  if(p.surface==='land')return 'Land'
  if(p.nearShore)return 'Coast'
  return p.miss===null?'Ocean':'≈'+Math.round(p.miss/1000)+' km'
}

function marker(p:ExpectedContact|null|undefined,radius:number){
  if(!p)return steel
  if(p.surface==='land'||p.nearShore)return warn
  return p.miss===null||!radius?ink:p.miss<=radius?mint:amber
}

// The command is a target, never an instantaneous change of attitude.
// The two trajectories come from copies of the same worker state.
export function entryCue(f:Snapshot,estimate?:LandingEstimate){
  const e=f.entry,w=f.home.window
  const radius=w?.fired!=null&&w.radius>0?w.radius:0
  const hold=estimate?.hold
  const other=e.canBank&&e.bankDemandDeg!==0
  const level=other?estimate?.level:null
  const zone=!hold?'NO ESTIMATE':hold.surface==='land'||hold.nearShore?'CHECK TERRAIN':
    !radius||hold.miss===null?'NO TARGET':(hold.miss<=radius?'IN ':'OUTSIDE ')+Math.round(radius/1000)+' km'
  return {
    command:bankAngle(e.bankDemandDeg,0),actual:bankAngle(e.bankDeg,1),
    mode:!e.canBank?'CLOSED':e.blackout?'BLACKOUT':'ENTRY',
    altitude:(f.altitude/1000).toFixed(1)+' km',load:(f.proper/9.80665).toFixed(2)+' g',
    flux:Math.round(e.heatWm2/1000)+' kW/m²',shield:Math.round(e.remaining*100)+'%',
    hold:contactLabel(hold),level:contactLabel(level),zone,other,
    title:radius?'EST. MISS':'EST. CONTACT',
    colour:marker(hold,radius),alternate:marker(level,radius)
  }
}
export function describeEntry(f:Snapshot,estimate?:LandingEstimate){
  const c=entryCue(f,estimate)
  const spoken=(t:string)=>t.replace('L ','left ').replace('R ','right ').replace('—','unavailable')
  return 'Entry. '+(f.entry.blackout?'Blackout. ':'')+(f.entry.canBank?'Request '+spoken(c.command):'Bank closed')+
    '. Actual bank '+spoken(c.actual)+'. Altitude '+c.altitude+'. Load '+c.load+'. Heat flux '+c.flux+
    '. Shield remaining '+c.shield+'. '+c.title+'. Hold '+spoken(c.hold)+'. '+c.zone+
    (c.other?'. Level now '+spoken(c.level):'')+'.'
}

export function paintEntry(g:CanvasRenderingContext2D,x:number,i:number,f:Snapshot,estimate?:LandingEstimate){
  const e=f.entry,c=entryCue(f,estimate)
  g.save()
  g.translate(x,0)
  function label(u:number,v:number,t:string,size:number,colour=ink,align:CanvasTextAlign='left'){
    g.textAlign=align
    g.fillStyle=colour
    g.font='600 '+size+'px ui-monospace, Menlo, monospace'
    g.fillText(t,u,v)
  }
  label(20,37,'0'+(i+1)+'  '+c.mode,24,i+1===f.crew?amber:steel)
  label(341,37,c.altitude,25,ink,'right')
  label(492,37,c.load,25,ink,'right')
  g.fillStyle='#345465'
  g.fillRect(20,53,472,2)
  g.fillRect(20,239,472,2)
  g.fillRect(228,68,2,155)

  // Positive lift rotation is left when looking downrange. One tick per
  // command step. The open diamond and solid needle stay distinct at trim.
  g.save()
  g.translate(114,167)
  g.beginPath()
  g.arc(0,0,86,Math.PI,2*Math.PI)
  g.closePath()
  g.fillStyle='#113044'
  g.fill()
  g.strokeStyle=steel
  g.lineWidth=2
  g.stroke()
  for(let j=-6;j<=6;j++){
    g.save()
    g.rotate(j*Math.PI/12)
    g.fillStyle=j%3?steel:ink
    g.fillRect(j%3?-1:-2,-86,j%3?2:4,j%3?8:15)
    g.restore()
  }
  if(e.canBank){
    g.save()
    g.rotate(-e.bankDemandDeg*Math.PI/180)
    g.translate(0,-87)
    g.rotate(Math.PI/4)
    g.fillStyle='#051624'
    g.strokeStyle=ink
    g.lineWidth=4
    g.fillRect(-7,-7,14,14)
    g.strokeRect(-7,-7,14,14)
    g.restore()
  }
  if(e.bankDeg!==null){
    g.rotate(-e.bankDeg*Math.PI/180)
    g.fillStyle=amber
    g.fillRect(-3,-54,6,54)
    g.beginPath()
    g.moveTo(0,-72)
    g.lineTo(-10,-49)
    g.lineTo(10,-49)
    g.closePath()
    g.fill()
    g.beginPath()
    g.arc(0,0,7,0,Math.PI*2)
    g.fill()
  }
  g.restore()
  label(21,217,e.canBank?c.command:'—',24)
  label(212,217,c.actual,25,amber,'right')
  label(249,89,c.title,22,steel)
  label(249,133,'HOLD',22,steel)
  label(492,133,c.hold,29,c.colour,'right')
  if(c.other){
    label(249,175,'LEVEL',22,steel)
    label(492,175,c.level,27,c.alternate,'right')
  }
  label(249,217,c.zone,23,c.colour)
  label(20,281,c.flux,24)
  label(492,281,f.paused?'PAUSED':'SHIELD '+c.shield,24,f.paused?amber:steel,'right')
  g.restore()
}
