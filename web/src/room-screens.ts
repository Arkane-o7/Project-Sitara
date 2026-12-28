import * as T from 'three/webgpu'
import {aboard,positionSource} from './recovery-watch'
import {elapsed,stationName} from './contact'
import {tracks} from './dynamics'
import {time,label,stations} from './telemetry'
import {low} from './platform'
import {seaChart} from './sea-chart'
import type {Snapshot} from './pilot'

const white='#e3eeff',blue='#85cffa',ok='#72e8aa',amber='#ffbe63',red='#ff7964'
// Four columns of 4:3 cells with two clocks and paired systems displays.
// A single upload per new receiver packet, local command or clock second.
export function instruments(){
  const plate=document.createElement('canvas')
  const scale=low?.625:1
  plate.width=1536*scale
  plate.height=1440*scale
  const ctx=plate.getContext('2d',{alpha:false})!
  const map=new T.CanvasTexture(plate)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=low?1:4
  let key=''
  let receipt:ReturnType<typeof record>|null=null
  function record(f:Snapshot){
    const r=f.range,p=r.packet
    const t=r.tracking,n=f.network,best=f.recovery?.best,sea=f.recovery?.approach
    const age=(stamp?:string)=>stamp?((Number(f.tick)-Number(stamp))/20).toFixed(2)+' S':'—'
    const chart=f.role===7&&!r.optical.visible?f.recovery?.plot??null:null
    return {chart,fixEpoch:best?.epoch??null,fixSource:best?.source??null,searchRadius:best?.uncertainty??null,
      approachTick:sea?.tick??null,seaLevel:sea?.level??null,transferred:aboard(f),netAge:age(n.latest?.tick),replyAge:age(n.report?.tick),netStage:n.stage,receiver:n.station,netTick:n.latest?.tick??null,
      replyTick:n.report?.tick??null,replyPa:n.report?.airPa??null,body:t.body,trackTick:t.sample?.tick??null,distance:t.sample?.offset?.distance??null,hold:f.hold,weatherVeto:r.weatherVeto,flashes:p?.flashes??null,wind:p?.wind??null,veto:r.veto,crewVeto:r.crewVeto,airPa:p?.airPa??null,alarms:p?.alarms??null,tick:p?.tick??null,belts:p?.belts??null,link:r.contact,
      stale:!r.fresh,approved:r.approved,checks:p?.checks??null,met:time(f.met),
      utc:new Date((f.epoch+f.world)*1000).toISOString().slice(11,19)}
  }
  const rect=(x:number,y:number,w:number,h:number,color:string)=>{
    ctx.fillStyle=color;ctx.fillRect(x,y,w,h)
  }
  function ink(t:string,x:number,y:number,size:number,color=white,right=false,max=355){
    ctx.fillStyle=color
    ctx.font='600 '+size+'px ui-monospace, Menlo, Consolas, monospace'
    ctx.textAlign=right?'right':'left'
    ctx.fillText(t,x,y,max)
  }
  const align=(i:number)=>ctx.setTransform(scale,0,0,scale,384*scale*(i%4),288*scale*Math.floor(i/4))
  function cell(i:number){
    align(i)
    rect(0,0,384,288,'#091426')
  }
  function draw(f:Snapshot){
    const r=f.range,p=r.packet, data=record(f)
    const n=f.network
    const rescue=f.recovery,best=rescue?.best,sea=rescue?.approach
    const sig=[f.role,rescue?.plot?.held,rescue?.plot?.step,r.optical.visible,data.fixEpoch,data.fixSource,data.transferred,rescue?.boat.order,rescue?.boat.ready,rescue?.egress?.active,
      sea?Math.floor(Number(sea.tick)/5):'-',data.netStage,data.receiver,data.netTick,data.replyTick,n.active,n.fresh,n.missed,n.planned,n.route,data.tick,data.trackTick,data.body,r.tracking.fresh,data.met,data.utc,r.fresh,r.round,r.approved,r.answered,r.active,r.veto,r.crewVeto,r.weatherVeto,r.contact,r.optical.state,f.hold,f.phase,f.sequence,f.run,f.branch,r.notices[0]?.tick].join('/')
    if(sig===key)return
    key=sig
    receipt=data
    const indication=r.fresh?'RX':p?'STALE':'NO SAMPLE'
    const tint=r.fresh?ok:amber
    const show=(value:number,d:number)=>p?value.toFixed(d):'—'
    const banner=(i:number,title:string,track=false)=>{
      const source=track?r.tracking.sample:p
      const healthy=track?r.tracking.fresh:r.fresh
      const inkTone=healthy?ok:amber
      cell(i)
      rect(0,0,384,50,'#14365d')
      rect(0,0,6,50,blue)
      ink(title,19,34,24)
      ink(healthy?'RX':source?'STALE':'NO SAMPLE',368,31,18,inkTone,true,106)
      ink(source?'PACKET  '+source.tick:'AWAITING CARRIER',18,271,17,inkTone)
      ink(source?(f.world-Number(source.tick)/20).toFixed(1)+' S':'—',366,271,17,inkTone,true)
    }
    const row=(j:number,text:string,value:string,color=white)=>{
      const y=61+j*36
      if(j%2===0)rect(12,y,360,33,'#0f2139')
      ink(text,20,y+24,20,blue,false,175)
      ink(value,362,y+24,21,color,true,163)
    }
    const stage=f.phase==='scrub'?'SCRUBBED':f.hold?'COUNT HELD':r.veto||r.crewVeto||r.weatherVeto?'NO GO':f.phase==='countdown'?'COUNT RUNNING':
      f.phase==='pad'?r.cleared?'CLEARED':'PRELAUNCH':r.contact?'TRACKING':'NO CARRIER'
    const accent=f.hold||r.veto||r.crewVeto||r.weatherVeto||f.phase==='scrub'?red:r.cleared?ok:amber
    cell(0)
    ink('SDSC   /   REHEARSAL',21,38,22,blue)
    ink(data.met,192+147,121,48,white,true)
    rect(20,148,344,63,accent)
    ink(stage,36,190,30,'#151c25',false,310)
    ink('UTC    '+data.utc,24,256,27)
    banner(1,'STATION POLL')
    stations.forEach((name,j)=>{
      const mask=1<<j
      const stop=j===3&&r.weatherVeto||j===0&&r.crewVeto||j===1&&r.veto||!!((r.answered&mask)&&!(r.approved&mask))
      const state=stop?'NO GO':r.active&&!(r.answered&mask)?'POLLING':(r.approved&mask)?'GO':
        !r.fresh||!p||!(p.checks&mask)?'WAIT':'READY'
      row(j,name.toUpperCase(),state,stop?red:state==='GO'||state==='READY'?ok:amber)
    })
    banner(2,'FLIGHT DATA')
    row(0,'HEIGHT km',show((p?.altitude??0)/1000,3))
    row(1,'SPEED m/s',show(p?.velocity??0,1))
    row(2,'Q kPa',show((p?.dynamic??0)/1000,2))
    row(3,'THRUST kN',show((p?.thrust??0)/1000,1))
    row(4,'MASS t',show((p?.mass??0)/1000,2))
    banner(3,'WIND   m/s')
    const values=r.plot.map(d=>d[6]*.001)
    if(values.length){
      const a=Math.min(...values)-.015,b=Math.max(...values)+.015
      ink(b.toFixed(2),16,85,16);ink(a.toFixed(2),16,235,16)
      for(let i=0;i<=4;i++)rect(84,79+37*i,275,1,'#2e4c68')
      for(let i=0;i<=6;i++)rect(84+i*45,79,1,149,'#2e4c68')
      ctx.beginPath()
      const end=r.plot.at(-1)![0]
      r.plot.forEach((d,i)=>{
        const x=358-(end-d[0])*274/1200,y=76+150*(b-values[i])/(b-a)
        if(i===0||d[0]-r.plot[i-1][0]>10)ctx.moveTo(x,y)
        else ctx.lineTo(x,y)
      })
      ctx.lineWidth=3;ctx.strokeStyle=ok;ctx.stroke()
      ink(show(p?.wind??0,2),356,110,31,white,true)
    }else ink(r.contact?'ACQUIRING':'NO CARRIER',31,167,26,amber)
    banner(4,'INTERFACES')
    row(0,'RESTRAINTS',p?[1,2,4].filter(m=>m&p.belts).length+' / 3':'—')
    row(1,'COVERS',p?p.sealed?'SEALED':'OPEN':'—')
    row(2,'ACCESS ARM',p?(p.arm*100).toFixed(0)+'%':'—')
    row(3,'SERVICES',p?(p.service*100).toFixed(0)+'%':'—')
    row(4,'CREW',p?p.checked?'READY':'WAIT':'—')
    banner(5,'PROPULSION')
    row(0,'MASS kg',show(p?.mass??0,1))
    row(1,'FLOW kg/s',show(p?.flow??0,1))
    row(2,'THRUST kN',show((p?.thrust??0)/1000,1))
    row(3,'REPORT',r.veto?'NO GO':'NO VETO',r.veto?red:blue)
    row(4,'STATION','SHAR')
    cell(6)
    const chart=data.chart
    if(chart){
      seaChart(ctx,rect,ink,chart,best)
    }else{
      ink('OPTICAL TRACKER',25,61,24,blue)
      ink('NO VIEW',25,149,42,amber)
      ink(r.optical.state==='horizon'?'BELOW CAMERA HORIZON':'BELOW RESOLUTION',25,233,20)
    }
    banner(7,'EVENT LOG')
    for(const [j,n] of r.notices.slice(0,5).entries()){
      ink((Number(n.tick)/20).toFixed(1),18,82+j*36,16,blue,false,100)
      ink(label(n),128,82+j*36,18,white,false,235)
    }
    banner(10,'CREW SYSTEMS')
    row(0,'AIR kPa',show((p?.airPa??0)/1000,3))
    row(1,'O2 kPa',show((p?.o2Pa??0)/1000,3))
    row(2,'CO2 Pa',show(p?.co2Pa??0,1))
    row(3,'TEMP K',show(p?.kelvin??0,2))
    row(4,'CAUTIONS',p?p.alarms?'ACTIVE':'NONE':'—',p?.alarms?amber:white)
    banner(11,'CABIN CHECK')
    row(0,'BATTERY',p?show(p.charge*100,1)+'%':'—')
    row(1,'LOAD W',show(p?.drawnW??0,1))
    row(2,'COOLING',p?p.switches&8?'ON':'OFF':'—')
    row(3,'BELTS',p?[1,2,4].filter(m=>m&p.belts).length+' / 3':'—')
    row(4,'REPORT',r.crewVeto?r.canReviewCrew?'REVIEW':'NO GO':'NO VETO',r.crewVeto?red:blue)
    banner(12,'WEATHER  /  TEST')
    row(0,'PAD m/s',show(p?.wind??0,2),p&&p.wind>r.windLimit?red:white)
    row(1,'CELL km',p?p.cellRange===null?'NONE':show(p.cellRange/1000,2):'—')
    row(2,'FLASHES',show(p?.flashes??0,0))
    row(3,'MIN WAIT s',show(Math.ceil(p?.holdSeconds??0),0))
    row(4,'REPORT',r.weatherVeto?r.canReviewWeather?'REVIEW':'NO GO':'NO VETO',r.weatherVeto?red:blue)
    banner(13,'PROFILE  m/s')
    row(0,'EAST',show(p?.eastWind??0,2))
    row(1,'NORTH',show(p?.northWind??0,2))
    row(2,'2 km',show(p?.wind2km??0,2))
    row(3,'6 km',show(p?.wind6km??0,2))
    row(4,'SHEAR 2 km',show(p?.shear??0,2))
    const track=r.tracking,fix=track.sample,error=fix?.offset
    const amount=(v?:number,d=1)=>v==null?'—':v.toFixed(d)
    banner(14,'RTN  /  '+tracks[track.body].toUpperCase(),true)
    row(0,'RADIAL m',amount(error?.radial))
    row(1,'TRANS. m',amount(error?.transverse))
    row(2,'NORMAL m',amount(error?.normal))
    row(3,'OFFSET m',amount(error?.distance),error&&error.distance>track.limit?amber:white)
    row(4,'DELTA m/s',amount(error?.deltaV),error&&error.deltaV>track.speedLimit?amber:white)
    banner(15,'GROUND TRACK',true)
    row(0,'LAT deg',amount(fix?.latitude,4))
    row(1,'LON deg',amount(fix?.longitude,4))
    row(2,'ALT km',amount(fix?fix.altitude/1000:undefined,2))
    row(3,'SPEED m/s',amount(fix?.speed))
    row(4,'REPORT',!track.flag?'—':track.flag.ack?'ACK':'OPEN',track.flag?.ack===null?amber:blue)
    // Ground has only delivered samples. A new carrier can precede the
    // first complete frame. A crew copy in storage is never a delivery.
    for(const i of [16,17]){
      const reply=i===17,sample=reply?n.report:n.latest
      const live=reply?n.stage==='received':n.fresh
      const tone=live?ok:amber
      cell(i)
      rect(0,0,384,50,'#14365d')
      rect(0,0,6,50,blue)
      ink(reply?'CABIN REPORT':'ORBITAL RADIO',19,34,24)
      ink(!n.active?'OFF':live?'RX':sample?reply?'PRIOR':'HELD':'WAIT',368,31,18,tone,true,106)
      ink(sample?'PACKET  '+sample.tick:n.active?'AWAITING '+(reply?'REPLY':'DATA'):'AFTER SEPARATION',18,271,17,tone)
      ink(reply?data.replyAge:data.netAge,366,271,17,tone,true,120)
    }
    // Redraw the two bodies without disturbing their independent age lines.
    align(16)
    row(0,'CARRIER',n.station?stationName(n.station):'NONE',n.station?ok:amber)
    n.stations.forEach((site,j)=>{
      const e=Number(site.edge)-Number(f.tick)
      row(j+1,(j===0?'SHAR':'KOU')+(site.visible?' SET':' RISE'),e>0?elapsed(e):'—')
    })
    row(3,'DELAY s',n.station?amount(n.stations[n.station-1].delay,2):'—')
    row(4,'MISSED',n.active?String(n.missed):'—',n.missed?amber:white)
    align(17)
    const packet=n.report
    row(0,'VIA',packet?stationName(packet.station):'—')
    row(1,'AIR kPa',amount(packet?packet.airPa/1000:undefined,2))
    row(2,'CO2 Pa',amount(packet?.co2Pa))
    row(3,'BATTERY',packet?amount(packet.charge*100)+'%':'—')
    row(4,'DELIVERED',n.active?String(n.completed):'—')
    // A predicted landing epoch can be in the future. Age always refers
    // to an observation, never to the prediction's target time.
    const forecast=best?.source==='prediction'
    const fixTone=!best||forecast||rescue?.plot?.held?amber:ok
    const strip=(slot:number,title:string,status:string,footer:string,tone:string)=>{
      cell(slot)
      rect(0,0,384,50,'#14365d')
      rect(0,0,6,50,blue)
      ink(title,19,34,24)
      ink(status,365,32,18,tone,true,107)
      ink(footer,18,271,17,tone)
    }
    strip(18,'RECOVERY',positionSource(best,rescue?.plot?.held).toUpperCase(),
      !best?'NO POSITION REPORT':(forecast?'LANDING TICK  ':'FIX TICK  ')+best.epoch,fixTone)
    row(0,'LAT deg',amount(best?.latitude,5))
    row(1,'LON deg',amount(best?.longitude,5))
    row(2,'RADIUS m',amount(best?.uncertainty),fixTone)
    row(3,'AGE s',best&&!forecast?amount((Number(f.tick)-Number(best.epoch))/20,2):'—')
    row(4,'SHIP km',amount(best?best.range/1000:undefined,3))
    strip(19,'APPROACH',sea?'LOCAL':'STANDBY',sea?'WAVE GAUGE  '+sea.tick:'AWAITING SPLASHDOWN',sea?ok:amber)
    row(0,'LEVEL m',amount(sea?.level,2))
    row(1,'RISE m/s',amount(sea?.vertical,2))
    row(2,'BOAT',rescue?.boat.order.toUpperCase()??'—')
    row(3,'TRANSFER',rescue?.egress?.active?'ACTIVE':rescue?.well?.start?'WELL DECK':'—')
    row(4,'ON SHIP',sea?data.transferred+' / 3':'—',data.transferred===3?ok:white)
    for(let i=8;i<10;i++){
      cell(i)
      const clock=i%2===0
      rect(0,0,384,288,'#070a11')
      ink(clock?'MISSION TIME':'UT  /  SHAR',18,98,22,blue)
      ink(clock?data.met:data.utc,367,161,50,clock?red:ok,true,351)
      ink(clock?stage:indication,18,217,26,clock?accent:tint)
    }
    map.needsUpdate=true
  }
  return {map,draw,report:()=>receipt}
}
