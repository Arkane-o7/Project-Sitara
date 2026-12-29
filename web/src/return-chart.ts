import './return-chart.css'
import {mapShore} from './map-shore'
import {selector as $} from './platform'
import {hint} from './keyboard'
import {groundAt,returnGeometry,returnPlan,zoneRing,type ReturnGeometry} from './return-geometry'
import type {Forecast,Snapshot,V3} from './pilot'

type View='route'|'site'|'sample'
type XY=[number,number]
type Project=(p:V3)=>XY|null
type Marker=(v:V3,colour:string,name:string,r:number,dy:number)=>void
const set=(id:string,msg:string)=>{
  const el=$('#chart'+id)
  if(el.textContent!==msg)el.textContent=msg
}
const km=(x:number)=>(Math.abs(x)<50?0:x/1000).toFixed(1)+' km'
const coordinate=(x:number,a:string,b:string)=>Math.abs(x).toFixed(2)+'°'+(x<0?a:b)
const elapsed=(x:number)=>{
  const t=Math.round(x)
  return '+'+String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0')
}
const colours=['#ffb55f','#68f3e5','#68f3e5','#ff937a','#f9fcff']
const names=['Ignition','Cutoff','Separation','Entry','Estimate']

export function returnChart(refresh:()=>void,leave:()=>void,desk:()=>void){
  const root=$('#returnChart'),pane=$('#orbit'),info=$('#chartReadout'),bar=$('#chartBar')
  const slider=$<HTMLInputElement>('#chartPoint'),jump=$<HTMLSelectElement>('#chartEvent')
  const site=$('#chartSite'),route=$('#chartRoute'),orders=$('#chartDesk')
  const shore=mapShore()
  let view:View='route',index=0,event=0
  let data:ReturnGeometry|undefined
  const active=()=>!root.hidden
  const close=()=>{
    data=undefined
    root.hidden=true
    pane.classList.remove('charting')
  }
  function show(mode:View='route',sample=0,mark=0){
    view=mode
    // A new site does not have a projected shoreline until the next
    // camera pass, even if its source bytes are already in memory.
    shore.invalidate()
    if(view==='site')void shore.load()
    index=sample
    event=mark
    root.hidden=false
    pane.classList.add('charting')
    refresh()
  }
  function seek(i:number,snap=-1){
    if(!data)return
    const sample=Math.min(data.count-1,Math.max(0,Math.round(i)))
    show('sample',sample,snap<0?data.indices.indexOf(sample):snap)
  }
  const landing=()=>{if(data)show('site',data.count-1,4)}
  slider.oninput=()=>seek(slider.valueAsNumber)
  jump.onchange=()=>{
    const mark=Number(jump.value)
    if(data&&Number.isInteger(mark)&&mark>=0&&mark<5)seek(data.indices[mark],mark)
  }
  site.onclick=landing
  route.onclick=()=>show()
  orders.onclick=desk
  $('#chartOrbit').onclick=()=>{
    close()
    leave()
    $('body>canvas').focus({preventScroll:true})
  }
  function key(k:string){
    if(k==='w'||k==='s')seek(index+(k==='w'?1:-1))
    else if(k==='home')show()
    else return false
    return true
  }
  function sync(f:Snapshot,p:Forecast|undefined,following:boolean){
    if(!active())return
    if(!returnPlan(f)||pane.classList.contains('plotting')||$('#hud').classList.contains('reviewing')){
      close()
      return
    }
    set('Desk',hint('Return · N'))
    data=returnGeometry(f,p)
    slider.disabled=jump.disabled=!data
    route.setAttribute('aria-pressed',String(following&&view==='route'))
    site.setAttribute('aria-pressed',String(following&&view==='site'))
    $('#chartActual').hidden=!data?.actual
    if(!data){
      set('Source','Return forecast')
      set('Result',p?'Track unavailable':'Computing…')
      for(const k of ['Zone','Coords','Reading'])set(k,'')
      return
    }
    const {zone,hit,source,actual,indices,miss,path,count}=data
    const danger=hit.surface==='land'||hit.nearShore
    const name=source==='burn'?'At ignition':source==='aim'&&!zone?'Manual aim':
      zone?.early?'Early pass':'Day three'
    set('Source',name+' · lift-up estimate')
    info.classList.toggle('caution',danger||!!(zone&&miss!==null&&miss>zone.radius))
    set('Result',hit.surface==='land'?'Land impact':hit.nearShore?'Near shore':
      miss===null?'Open water':km(miss)+' off target')
    set('Coords',coordinate(hit.latitude,'S','N')+'  '+coordinate(hit.longitude,'W','E'))
    set('Zone',view==='site'&&shore.state()==='failed'?'Shoreline unavailable':zone?Math.round(zone.radius/1000)+' km zone · '+(source==='burn'?'ignited':
      zone.consent===null?'review':'approved'):'No recovery target')
    if(actual)set('Actual','Contact · '+(actual.surface==='land'?'land':
      actual.miss!=null?km(actual.miss)+' off':actual.surface))
    index=event>=0?indices[event]:Math.min(index,count-1)
    const mark=indices.indexOf(index)
    jump.value=mark<0?'sample':String(mark)
    slider.max=String(count-1)
    slider.value=String(index)
    const t=path[index*7],h=Math.hypot(...path.slice(index*7+1,index*7+4))-f.radius
    const clock=elapsed(t),alt=km(h)
    set('Reading',clock+'\n'+alt)
    slider.setAttribute('aria-valuetext',(mark<0?'':names[mark]+', ')+clock+' from ignition, altitude '+alt)
  }
  function position(){
    if(!data)return
    if(view==='site')return data.target??data.end
    return view==='route'?data.midpoint:groundAt(data.path,index)
  }
  // A site view shows the target ring in geographic scale. Zoom out
  // for large observed misses so that first contact stays in view.
  function scale(){
    if(!active()||view==='route'||!data)return 1
    if(view==='sample')return 2.35
    const span=Math.max(data.zone?.radius??150000,data.miss??0,data.actual?.miss??0)
    return Math.max(1,Math.min(13,1900000/span))
  }
  let framing:{cx:number;cy:number;radius:number;w:number;h:number}|undefined
  function room(hidden:boolean){
    // Display:none removes the controls from layout. Preserve the same
    // lens and composition for HUD-free footage, including a paused photo.
    if(hidden&&framing){
      const {cx,cy,radius,w,h}=framing
      return {cx:cx*(innerWidth/w),cy:cy*(innerHeight/h),radius:radius*(innerHeight/h)*scale()}
    }
    const card=info.getBoundingClientRect(),tools=bar.getBoundingClientRect()
    const side=innerHeight<=500
    const stack=!side&&card.width>innerWidth*.55
    const top=stack?card.bottom+3:$('#hud header').getBoundingClientRect().bottom+8
    const right=stack?innerWidth:card.left
    const bottom=(side?$('#hud footer').getBoundingClientRect().top:tools.top)-6
    const cx=right/2,cy=(top+bottom)/2,radius=Math.max(26,Math.min(right-16,bottom-top)*.485)
    framing={cx,cy,radius,w:innerWidth,h:innerHeight}
    return {cx,cy,radius:radius*scale()}
  }
  function draw(ctx:CanvasRenderingContext2D,r:number,project:Project,pin:Marker,routePoints:XY[],
                lat:number,lon:number,extent:number){
    if(!data)return
    if(view==='site')shore.draw(ctx,project,r,lat,lon,extent)
    const {path,indices,zone,hit,contact}=data
    const line=(colour:string,width:number)=>{
      ctx.strokeStyle='#020d19ed';ctx.lineWidth=width+2.8;ctx.stroke()
      ctx.strokeStyle=colour;ctx.lineWidth=width;ctx.stroke()
    }
    function pathLine(points:V3[],colour:string,width:number){
      let connected=false
      ctx.beginPath()
      for(const v of points){
        const xy=project(v)
        if(xy){
          routePoints.push(xy)
          if(connected)ctx.lineTo(...xy)
          else ctx.moveTo(...xy)
        }
        connected=!!xy
      }
      line(colour,width)
    }
    if(zone){
      ctx.setLineDash([5,4])
      pathLine(zoneRing(zone,r),'#9fffe3',1.65)
      ctx.setLineDash([])
      if(view==='site'&&data.target){
        const q=project(data.target)
        if(q){
          ctx.beginPath()
          for(const d of [-1,1]){
            ctx.moveTo(q[0]+d*7,q[1]);ctx.lineTo(q[0]+d*14,q[1])
            ctx.moveTo(q[0],q[1]+d*7);ctx.lineTo(q[0],q[1]+d*14)
          }
          line('#9fffe3',1.5)
        }
      }
    }
    for(let j=0;j<4;j++){
      const segment=[]
      for(let i=indices[j];i<=indices[j+1];i++)segment.push(groundAt(path,i))
      pathLine(segment,colours[j],2.45)
    }
    const selected=project(groundAt(path,index))
    if(selected){
      ctx.beginPath()
      ctx.arc(...selected,9,0,Math.PI*2)
      line('#fff',1.35)
    }
    for(let j=0;j<5;j++){
      const risk=j===4&&(hit.surface==='land'||hit.nearShore)
      pin(groundAt(path,indices[j]),risk?'#ff987f':colours[j],risk?'Check site':names[j],j===4?6:4,j%2?26:-30)
    }
    if(contact)pin(contact,'#ffe483','Contact',3.5,32)
  }
  const signature=()=>active()?[view,index,shore.state()].join('/'):'off'
  const report=()=>active()?{view,index,event,shore:view==='site'?shore.report():{state:shore.state(),segments:0},at:data?.plan.at,source:data?.source,miss:data?.miss,
    indices:data?.indices,contact:data?.contact,focus:position()}:null
  function bookmark(){
    const saved=report()
    return ()=>{if(saved)show(saved.view,saved.index,saved.event);else close()}
  }
  return {active,show,close,key,sync,position,room,scale,draw,report,signature,bookmark}
}
