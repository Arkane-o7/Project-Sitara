import type {RadioPacket,RadioReading,Snapshot} from './pilot'

const pad=(n:number)=>String(n).padStart(2,'0')
export function elapsed(ticks:number,precise=false){
  const seconds=Math.floor(ticks/20)
  return [Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(pad).join(':')+
    (precise?'.'+pad(ticks%20*5):'')
}

export function sky(azimuth:number,elevation:number){
  const angle=azimuth*Math.PI/180,r=1-Math.max(elevation,0)/90
  return {x:r*Math.sin(angle),y:-r*Math.cos(angle)}
}

export const stationName=(id:number)=>['Auto','Sriharikota','Kourou'][id]
export type RadioCommand='call'|'cancelCall'|'readback'
export type Panel=ReturnType<typeof contact>

export function contact(s:Snapshot){
  const n=s.network,stage=n.stage,ground=s.role===6
  const now=Number(s.tick),origin=Number(s.releaseTick)
  const ended=s.phase==='failed'||s.phase==='scrub'
  const idle=stage==='idle'||stage==='received'
  const local=ground?null:s.habitat
  const bus=!!local?.powered
  const stored=bus?n.stored:null
  const clock=(t:string)=>'T+'+elapsed(Number(t)-origin,true)
  function readings(h:RadioReading,status:string,packet?:RadioPacket){
    return {status,receiver:packet?.received?stationName(packet.station):'',
      at:clock(packet?.tick??s.tick),age:packet?elapsed(now-Number(packet.tick),true):'',
      reception:packet?.received?clock(packet.received):'',
      pressure:(h.airPa/1000).toFixed(2)+' kPa',co2:h.co2Pa.toFixed(1)+' Pa',
      charge:(100*h.charge).toFixed(1)+'%',temperature:(h.kelvin-273.15).toFixed(1)+' °C',
      load:Math.round(h.drawnW)+' W',alarms:h.alarms}
  }
  const source=ground?n.latest&&readings(n.latest,n.fresh?'Telemetry':'Held',n.latest):
    local?.powered?readings(local,'On board'):null
  const reply=stored?readings(stored,'Stored on board',stored):
    (ground||bus)&&n.report?readings(n.report,stage==='received'?'Reply received':'Previous reply',n.report):null
  const sites=n.stations.map((site,i)=>{
    const {azimuth,elevation,range,lightSeconds,visible,edge}=site
    const linked=i+1===n.station
    return {name:site.name,visible,linked,position:sky(azimuth,elevation),
      label:linked?'Linked':visible?'In view':'Below horizon',
      bearing:azimuth.toFixed(1)+'°',angle:elevation.toFixed(1)+'°',
      distance:(range/1000).toFixed(0)+' km',light:(lightSeconds*1000).toFixed(1)+' ms',
      delay:linked?site.delay.toFixed(2)+' s':'',
      forecast:edge&&Number(edge)>now?(visible?'Set in ':'Rise in ')+elapsed(Number(edge)-now):'No edge predicted'}
  })
  const next=ground?idle?'call':stage==='queued'?'cancelCall':null:
    bus&&stage==='readback'?'readback':null
  const command:RadioCommand|null=s.paused||ended?null:next
  const caption=ended?'Mission ended':s.paused?'Resume to operate':
    next==='call'?'Request cabin report':next==='cancelCall'?'Cancel queued request':
    next==='readback'?'Record and send reply':ground?'Awaiting crew reply':
    !bus?'Instruments offline':stored?'Retry automatically':'Awaiting request'
  const guidance=ended?'Review this attempt in the flight log.':s.paused?'Resume to change station or exchange reports.':
    local&&!bus?'Return to systems and restore bus power.':
    local&&!local.radio?'Radio offline. F4 opens the circuits from flight.':
    idle?ground?'Choose the uplink and request a cabin report.':'Switch to ground to request a report.':
    stage==='queued'?'Waiting for a carrier on the selected route.':
    stage==='uplink'?'Request in transit to the crew.':
    ground?'Switch to crew for the readback. The ground is waiting.':
    stage==='stored'?'Reply stored. The next link will retry the original sample.':
    stage==='downlink'?'Reply in transit to the ground.':'Record the cabin readings for ground.'
  const steps=[n.queued?clock(n.queued):'Standby',n.via?stationName(n.via):'Pending',
    n.asked?clock(n.asked):'Pending',stage==='received'&&reply?reply.receiver:stored?'On board':'Pending']
  const count=[!!n.queued,!!n.via,!!n.asked,stage==='received'].filter(Boolean).length
  return {ground,command,caption,guidance,source,reply,sites,steps,count,completed:n.completed,
    link:n.station?stationName(n.station):'No carrier',selectable:ground&&idle&&!ended,
    time:'T+'+elapsed(now-origin),speed:s.paused?'Paused':s.rate+'×'+(s.rate<s.requested?' · limited':'')}
}
