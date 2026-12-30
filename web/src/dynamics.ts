import {selector as $} from './platform'
import type {RangeTrack,Snapshot} from './pilot'

export const tracks=['Primary','HS.1','HS.2','L110','C32','Service','Crew','Escape']
export const trackChannels=['','Latitude · °','Longitude · °','Altitude · km','Speed · m/s','Radial · m','Transverse · m','Normal · m','Velocity error · m/s']
export const trackUnits=[1,1e-6,1e-6,1e-5,.001,.01,.01,.01,.001]
const number=(v:number|null|undefined,n=2)=>v==null?'—':v.toFixed(n)
const km=(v?:number|null)=>v==null?undefined:v/1000
const fixOf=(t:RangeTrack)=>t.sample?.tick??''
export function pathNotice(t:RangeTrack){
  const a=t.flag
  return a&&a.ack===null?tracks[a.body]+' off plan · '+number(a.distance/1000,2)+' km · Δv '+number(a.deltaV,1)+' m/s':''
}
export function navigationNote(f:Snapshot) {
  const t=f.range.tracking
  if(t.canBias)return 'Use Test +2° to rehearse a guidance error before launch.'
  if(!t.sample)return f.pitchFaultDeg?'Training bias armed. Return to the director for launch.':'The reference starts at release. Await a fix.'
  if(!t.fresh)return t.link==='ended'?'Track ended. Last fix held.':'Signal lost. Last fix held. No projection.'
  if(t.flag?.ack===null)return 'Path report sent. Read it back as director.'
  if(t.canFlag)return 'Outside the exercise limits. Flag this path for review.'
  if(!t.sample.offset)return 'No matching ascent plan. Showing the received fix.'
  return 'Exercise limits · '+t.limit+' m or '+t.speedLimit+' m/s'
}
export function differences(t:RangeTrack) {
  const p=t.sample?.offset
  return [
    ['Radial',number(p?.radial,1)+' m','Out from Earth'],
    ['Transverse',number(p?.transverse,1)+' m','In the orbital plane'],
    ['Normal',number(p?.normal,1)+' m','Across the plane'],
    ['Position',number(p?.distance,1)+' m','Test limit '+t.limit+' m'],
    ['Velocity',number(p?.deltaV,2)+' m/s','Test limit '+t.speedLimit+' m/s']
  ]
}
export function navigationFields(t:RangeTrack,orbit:boolean){
  const p=t.sample,a=p?.offset
  return orbit?[
    ['Perigee',number(km(p?.perigee)),'km'],
    ['Apogee',number(km(p?.apogee)),'km'],
    ['Inclination',number(p?.inclination,3),'°'],
    ['Period',number(p?.period==null?null:p.period/60),'min'],
    ['Surface crossing',p?p.intersects?'Yes':'No':'—','']
  ]:[
    ['Altitude',number(km(p?.altitude),3),'km'],
    ['Plan altitude',number(km(a?.altitude),3),'km'],
    ['Inertial speed',number(p?.speed),'m/s'],
    ['Plan speed',number(a?.speed),'m/s'],
    ['Source epoch',p?number(Number(p.tick)/20):'—','s']
  ]
}
const info=(t:RangeTrack)=>{
  const p=t.projection
  if(p)return '+30 s coast  ·  '+number(p.altitude/1000,2)+' km'
  return {inactive:'',waiting:'Ideal SHAR fixes · waiting for release',stale:'Projection expired',powered:'Thrust · no coast forecast',
    configuration:'No coast model',surface:'Surface within 30 s',coast:''}[t.forecast]
}

// Plate carrée window on the same December mosaic as the 3D Earth.
// Enclose the pad, the received track and the conditional coast endpoint.
// No frame can append a predicted position to the observed trace.
export function rangeMap(image:()=>HTMLImageElement){
  const box=$('#groundScope'),status=$('#mapStatus'),foot=$('#scopeInfo')
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')!
  const release=()=>{canvas.remove();last='';current=undefined}
  const field=$<HTMLSelectElement>('#trackField')
  let last='',seen=-1,current:Snapshot|undefined
  new ResizeObserver(()=>{if(canvas.isConnected&&current)paint(current)}).observe(box)
  function paint(f:Snapshot){
    current=f
    if(!canvas.isConnected)box.append(canvas)
    const t=f.range.tracking,p=t.sample,a=t.projection
    if(t.mask!==seen){
      seen=t.mask
      field.replaceChildren(...tracks.flatMap((name,i)=>i===0||t.mask&(1<<i)?[new Option(name,String(i))]:[]))
    }
    if(+field.value!==t.body)field.value=String(t.body)
    field.disabled=f.paused||field.length<2
    const w=box.clientWidth,h=box.clientHeight
    if(!w||!h)return
    const [x,y,z]=f.origin
    const deg=180/Math.PI
    const lat0=Math.asin(z/Math.hypot(x,y,z))*deg
    const lon0=(Math.atan2(y,x)-f.rotation)*deg
    const origin=((lon0+180)%360+360)%360-180
    const key=[w,h,t.body,t.fresh,t.forecast,fixOf(t),t.plot.length,f.branch,f.run,origin.toFixed(4)].join('/')
    if(last===key)return
    last=key
    box.dataset.fix=fixOf(t)
    const coord=(v:number,s:string)=>Math.abs(v).toFixed(2)+'°'+s[v<0?0:1]
    const pos=p?coord(p.latitude,'SN')+'  '+coord(p.longitude,'WE'):'Ground track'
    status.textContent=pos
    foot.textContent=info(t)
    box.setAttribute('aria-label',tracks[t.body]+' · '+pos+' · '+info(t))
    const ratio=Math.min(2,devicePixelRatio)
    if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){
      canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio)
    }
    ctx.setTransform(ratio,0,0,ratio,0,0)
    const lon=p?.longitude??origin,lat=p?.latitude??lat0
    const aspect=w/h
    const dx=lon-origin,dy=lat-lat0
    const spread=Math.max(10,Math.abs(dx)*1.45,Math.abs(dy)*aspect*1.7)
    const width=Math.max(6*aspect,spread),height=width/aspect
    const west=origin+dx*.5-width/2,north=lat0+dy*.5+height/2
    const unit=w/width,px=(l:number)=>(l-west)*unit,py=(b:number)=>(north-b)*unit
    ctx.fillStyle='#071423';ctx.fillRect(0,0,w,h)
    ctx.globalAlpha=.73
    for(const shift of [-360,0,360]){
      if(px(shift+180)<=0||px(shift-180)>=w)continue
      ctx.drawImage(image(),px(shift-180),py(90),360*unit,180*unit)
    }
    ctx.globalAlpha=1
    const grid=unit>55?1:unit>26?2:5
    ctx.lineWidth=1
    ctx.strokeStyle='#a3cee436'
    ctx.fillStyle='#b9d1e8'
    ctx.font='11px ui-monospace, monospace'
    ctx.textAlign='center'
    ctx.beginPath()
    for(let i=Math.ceil(west/grid)*grid;i<west+width;i+=grid){
      const x=px(i)
      ctx.moveTo(x,0);ctx.lineTo(x,h)
      if(x>22&&x<w-22&&h>110)ctx.fillText(i+'°',x,15)
    }
    for(let i=Math.floor(north/grid)*grid;i>north-height;i-=grid){
      const y=py(i)
      ctx.moveTo(0,y);ctx.lineTo(w,y)
      if(y>25&&y<h-30)ctx.fillText(i+'°',18,y-5)
    }
    ctx.stroke()
    const padX=px(origin),padY=py(lat0)
    ctx.fillStyle='#ebf2ff'
    ctx.fillRect(padX-3,padY-3,6,6)
    ctx.textAlign=padX>65?'right':'left'
    ctx.font='600 12px ui-monospace, monospace'
    ctx.fillText('SHAR',padX+(padX>65?-10:10),padY+4)
    if(!p)return
    const x1=px(lon),y1=py(lat),tint=t.fresh?'#76edd2':'#ffc178'
    ctx.strokeStyle=tint
    ctx.lineWidth=2.2
    ctx.beginPath()
    t.plot.forEach((r,i)=>{
      const x=px(r[2]/1e6),y=py(r[1]/1e6),prev=t.plot[i-1]
      if(!i||r[0]-prev[0]>10||Math.abs(r[2]-prev[2])>180e6)ctx.moveTo(x,y)
      else ctx.lineTo(x,y)
    })
    ctx.stroke()
    if(a){
      const dest=px(a.longitude),dy=py(a.latitude)
      ctx.strokeStyle='#fbc064';ctx.lineWidth=1.8
      ctx.setLineDash([4,4])
      ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(dest,dy);ctx.stroke()
      ctx.setLineDash([])
      ctx.strokeRect(dest-4,dy-4,8,8)
    }
    ctx.fillStyle=tint
    ctx.beginPath();ctx.arc(x1,y1,4,0,Math.PI*2);ctx.fill()
    ctx.lineWidth=1.3;ctx.strokeStyle=tint
    ctx.beginPath();ctx.arc(x1,y1,9,0,Math.PI*2);ctx.stroke()
    ctx.textAlign='left'
    const description=tracks[t.body].toUpperCase()+(t.fresh?'':' · LAST')
    const labelWidth=ctx.measureText(description).width+14
    const left=Math.min(w-labelWidth-4,x1+12),top=Math.max(3,y1-28)
    ctx.fillStyle='#091622ed';ctx.fillRect(left,top,labelWidth,20)
    ctx.fillStyle=tint;ctx.fillText(description,left+7,top+14)
  }
  return {paint,field,release}
}
