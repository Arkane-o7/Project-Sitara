import './orbital.css'
import type {coastPanel} from './coast'
import {returnChart} from './return-chart'
import {selector as $,low} from './platform'
import {carrier,flightView,type CameraName,type Cameras} from './cameras'
import type {Forecast,Pilot,Snapshot,V3} from './pilot'
import type {Frame} from './coordinates'

const D=3.4
const clamp=(n:number,lo:number,hi:number)=>Math.min(hi,Math.max(lo,n))
const angle=Math.PI/180
const soon=(t:number)=>{
  const s=Math.round(t)
  return '+'+String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')
}
const write=(el:Element,value:string)=>{if(el.textContent!==value)el.textContent=value}
const set=(id:string,value:string)=>write($('#'+id),value)
const point=(a:number[],i=0):V3=>[a[i],a[i+1],a[i+2]]
const rotate=([x,y,z]:V3,turn:number):V3=>[x*Math.cos(turn)-y*Math.sin(turn),x*Math.sin(turn)+y*Math.cos(turn),z]
const scaled=([x,y,z]:V3,k:number):V3=>[x*k,y*k,z*k]
const dot=(a:V3,b:V3)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
type XY=[number,number]
type Label={name:string,x:number,y:number,width:number}
type Pin={xy:XY,colour:string,name:string,r:number,dy:number}
const ink='#020a13ef',ice='#6fedf2',sky='#b3cfff',station='#b6f3d2',gold='#ffb15d',red='#ff907c'

export function orbitalMap(cameras:Cameras,pilot:Pilot,request:()=>void,notice:(message:string)=>void,returnDesk:()=>void,coast:ReturnType<typeof coastPanel>){
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')!
  canvas.id='paths'
  canvas.setAttribute('aria-hidden','true')
  const pane=$('#orbit'),display=$('#hud'),slider=$<HTMLInputElement>('#previewPoint')
  const meter=$<HTMLProgressElement>('#revolution')
  const details=['elements','passes','clear','burn']
  let burn=false,coasting=false
  const fields=['Height · sphere','Speed · inertial','Perigee','Apogee','Inclination','Period'].map(label=>{
    const line=document.createElement('div'),caption=document.createElement('dt'),number=document.createElement('dd')
    caption.textContent=label
    line.append(caption,number)
    $('#elements').append(line)
    return number
  })
  const offices=['Sriharikota','Kourou'].map(name=>{
    const row=document.createElement('div'),caption=document.createElement('span'),value=document.createElement('output')
    caption.textContent=name
    row.append(caption,value);$('#links').append(row)
    return {caption,value}
  })
  let layer=0,preview=0,follow=true,zoom=1,yaw=0,tilt=0,detail=0
  let axis:V3=[1,0,0],east:V3=[0,1,0],north:V3=[0,0,1]
  let cx=0,cy=0,radius=0,focal=0,ratio=1,last=''
  let labels:Label[]=[]
  let lastCamera:CameraName='director'
  const compact=matchMedia('(max-width:760px), (max-height:570px)')
  const plan=()=>{
    const p=pilot.forecast
    const selected=pilot.mapBody?pilot.state.parts[pilot.mapBody-1].id:'stack'
    return p?.target===selected&&p.tick===pilot.state.tick?p:undefined
  }
  const chart=returnChart(resetView,resetView,returnDesk)
  function returnView(){
    if(pilot.mapBody===null)return
    if(pilot.mapBody!==0){pilot.mapBody=0;request()}
    chart.show()
  }
  function reset(){
    if(chart.active())chart.show()
    else resetView()
  }
  function resetView(){
    follow=true;zoom=1;preview=0
    last=''
    update()
  }
  function enter(from:CameraName){
    pane.prepend(canvas)
    lastCamera=from
    const f=pilot.state
    const body=flightView(from)?carrier(from,f):null
    pilot.mapBody=body&&!body.attached&&!body.pending&&body.landed===null?1+f.parts.indexOf(body):0
    layer=0;detail=0;burn=false
    reset()
    request()
  }
  function leave(){
    chart.close()
    pilot.mapBody=null
    pilot.forecast=undefined
    canvas.remove()
    pane.hidden=true
    display.classList.remove('orbiting')
  }
  function back(){
    if(flightView(lastCamera)&&carrier(lastCamera,pilot.state).landed!==null)return 'chase'
    return lastCamera
  }
  function cycle(){
    let next=pilot.mapBody??0
    do{next=(next+1)%(pilot.state.parts.length+1)}while(next&&
      (pilot.state.parts[next-1].attached||pilot.state.parts[next-1].pending||pilot.state.parts[next-1].landed!==null))
    if(next===pilot.mapBody){notice('No other airborne body');return}
    pilot.mapBody=next
    reset()
    request()
  }
  function seek(index:number){
    preview=clamp(index,0,Math.max(0,(plan()?.path.length??0)/7-1))
    follow=true
    update()
  }
  function layers(){
    layer=(layer+1)%3
    update()
  }
  function key(k:string){
    if(chart.active())return chart.key(k)
    if(k==='g')layers()
    else if(k==='d')cycle()
    else if(k==='w')seek(preview+4)
    else if(k==='s')seek(preview-4)
    else if(k==='home')reset()
    else return false
    return true
  }
  $('#pathLayer').onclick=layers
  $('#bodyNext').onclick=cycle
  $('#followVehicle').onclick=reset
  $('#whichData').onclick=e=>{
    detail=burn&&!compact.matches?(detail===3?1:3):(detail+1)%(burn?4:3)
    last=''
    update()
    if(burn&&e.detail)document.querySelector<HTMLCanvasElement>('canvas[tabindex]')?.focus({preventScroll:true})
  }
  slider.oninput=()=>seek(slider.valueAsNumber)
  function update(){
    if(pilot.mapBody===null)return
    pane.hidden=false
    display.classList.add('orbiting')
    const f=pilot.state
    const part=pilot.mapBody?f.parts[pilot.mapBody-1]:null
    if(part&&(part.attached||part.pending||part.landed!==null)){
      pilot.mapBody=0;preview=0;follow=true
      if(part.landed!==null)notice(part.id+' reached the surface. Following the crew.')
    }
    if(coasting!==coast.active()){
      coasting=coast.active()
      if(coasting){layer=0;preview=0;zoom=1}
      follow=true
      last=''
    }
    const p=plan()
    if(chart.active()){
      chart.sync(f,p,follow)
      if(chart.active())return
      follow=true;zoom=1;last=''
    }
    const primary=pilot.mapBody===0
    const name=primary?(f.attached===48?'Orbital module':'HLVM3'):part!.id
    set('mapName',name)
    const available=pane.classList.contains('burnAvailable')
    if(available!==burn){
      burn=available
      detail=burn?3:0
      last=''
    }
    pane.dataset.detail=details[detail]
    pane.classList.toggle('risk',f.phase==='failed'||p?.status==='surface')
    set('whichData',burn&&!compact.matches?(detail===3?'Passes':'Burn'):
      ['Passes','Hide',burn?'Burn':'Data','Data'][detail])
    set('testStage',f.phase==='failed'?'Insertion failed':f.phase==='orbit'?(f.manoeuvre?'Initial lap verified':'Orbit verified'):
      f.phase==='qualifying'?'Orbit check':'Orbit pending')
    meter.value=clamp(f.turns,0,1)
    set('turnCount',(meter.value*100).toFixed(1)+'%')
    $('#arcKey').hidden=layer===2
    $('#groundKey').hidden=layer===1
    set('pathLayer',['Both paths','Orbit only','Ground'][layer])
    set('bodyNext',primary?'Target':name)
    $('#bodyNext').setAttribute('aria-label','Next tracked body. Current target '+name)
    set('followVehicle','Follow')
    $('#followVehicle').setAttribute('aria-pressed',String(follow&&!preview))
    const anchored=p?.status==='restrained'
    const values=[p?.altitude,p?.speed,p?.perigee,p?.apogee,p?.inclination,p?.status==='period'?p.period:null]
    const units=['km','m/s','km','km','°','min']
    values.forEach((v,i)=>{
      const numeric=v==null||anchored&&i>1?'—':(v*[.001,1,.001,.001,1/angle,1/60][i]).toFixed([3,1,2,2,2,2][i])
      write(fields[i],numeric+(numeric==='—'?'':' '+units[i]))
    })
    if(!p){
      set('coastStop','Computing…')
      for(const {caption,value} of offices){caption.dataset.visible='false';write(value,'—')}
      slider.disabled=true
      set('previewValue','—')
      return
    }
    const duration=p.path.at(-7)!
    const description=p.status==='surface'?'Surface crossing':p.status==='period'?'One period':'Time limit'
    set('coastStop',anchored?'Awaiting release':description+'\n'+soon(duration))
    offices.forEach(({caption,value},i)=>{
      const current=p.sites[i],pass=p.windows.find(row=>row[0]===i)
      caption.dataset.visible=String(current.visible)
      write(caption,current.name+(current.visible?' · In view':''))
      write(value,pass?(pass[1]===0?'Now':soon(pass[1]))+' – '+soon(pass[2]):anchored?'No flight estimate':'No pass in forecast')
    })
    const count=p.path.length/7
    preview=Math.min(preview,count-1)
    slider.disabled=count<=1
    slider.max=String(count-1)
    slider.value=String(preview)
    const altitude=(Math.hypot(...point(p.path,preview*7+1))-f.radius)/1000
    const cursor=preview?soon(p.path[preview*7])+'\n'+Math.max(0,altitude).toFixed(1)+' km':'Now'
    set('previewValue',cursor)
    slider.setAttribute('aria-valuetext',cursor)
  }

  function place(frame:Frame){
    const f=frame.s, p=plan()
    const ground=chart.active()&&chart.position()
    if(follow&&ground){
      yaw=Math.atan2(ground[1],ground[0])
      tilt=Math.atan2(ground[2],Math.hypot(ground[0],ground[1]))
    }else if(follow){
      let focus=coast.position()??f.r
      const part=pilot.mapBody?f.parts[pilot.mapBody-1]:null
      if(part&&!part.attached&&!part.pending)focus=part.r
      if(preview&&p){
        focus=layer===2?rotate(point(p.path,preview*7+4),f.rotation):point(p.path,preview*7+1)
      }
      yaw=Math.atan2(focus[1],focus[0])-f.rotation
      tilt=clamp(Math.atan2(focus[2],Math.hypot(focus[0],focus[1]))+13*angle,-85*angle,85*angle)
    }
    const lon=yaw+f.rotation,c=Math.cos(lon),s=Math.sin(lon),a=Math.cos(tilt),b=Math.sin(tilt)
    axis=[a*c,a*s,b]
    east=[-s,c,0]
    north=[-b*c,-b*s,a]
    const w=innerWidth,h=innerHeight
    const small=compact.matches,wide=small&&w>h&&h<=570
    const burnView=small&&!wide&&detail===3
    const room=burnView?Math.min(w*.93,h-496):wide?Math.min(w-480,h-144):small?Math.min(w*.93,h-(detail===2?296:detail===1?405:384)):
      Math.min(w-(w>980?540:425),h-260)
    radius=Math.max(56,room*.49)*zoom
    cx=w*.5+(wide?18:0)
    cy=h*.5+(burnView?55:wide?0:small?detail===2?-30:detail===1?34:16:-8)
    if((coasting||pane.classList.contains('plotting'))&&!display.hidden){
      const controls=(coasting?coast.element:$('#orbitPanel')).getBoundingClientRect()
      const graph=$('#arcPlot').getBoundingClientRect()
      const stacked=controls.width>w*.75
      const right=stacked?w:controls.left
      const top=stacked?controls.bottom+4:$('#hud header').getBoundingClientRect().bottom+12
      const bottom=(graph.height?graph.top:$('#hud footer').getBoundingClientRect().top)-6
      cx=right/2
      cy=(top+bottom)/2
      radius=Math.max(28,Math.min(right-18,bottom-top)*.46)*zoom
    }
    if(display.classList.contains('reviewing')&&!display.hidden){
      const bottom=$('#timeline').getBoundingClientRect().top-10
      const top=Math.max($('#acceptance').getBoundingClientRect().bottom,
        small&&!wide?$('#mapNumbers').getBoundingClientRect().bottom:0)+10
      if(wide)cx=(w+208)*.5
      cy=(top+bottom)*.5
      radius=Math.max(40,Math.min(room,bottom-top)*.483)*zoom
    }
    if(chart.active()){
      const box=chart.room(!!display.hidden)
      cx=box.cx;cy=box.cy;radius=box.radius*zoom
    }
    focal=radius*Math.sqrt(D*D-1)
    const cam=cameras.map
    cam.near=.1
    cam.clearViewOffset()
    cam.aspect=w/h
    cam.fov=2*Math.atan(h*.5/focal)/angle
    cam.position.copy(frame.vector(axis)).multiplyScalar(D)
    cam.up.copy(frame.vector(north))
    cam.lookAt(0,0,0)
    cam.setViewOffset(w,h,w*.5-cx,h*.5-cy,w,h)
    cam.updateProjectionMatrix()
  }
  function move(dx:number,dy:number){
    follow=false
    const sensitivity=.005/(zoom*chart.scale())
    yaw+=dx*sensitivity
    tilt=clamp(tilt+dy*sensitivity,-88*angle,88*angle)
    update()
  }
  function magnify(r:number){zoom=clamp(zoom/r,.62,3)}
  cameras.orbital={move,reset,magnify,place}
  function project(r:V3):XY|null{
    const v=scaled(r,1/pilot.state.radius)
    const depth=dot(axis,v)
    if(depth>=D||D*depth+Math.sqrt((D*D-1)*Math.max(0,dot(v,v)-1))<.9999999)return null
    const factor=focal/(D-depth)
    return [cx+dot(east,v)*factor,cy-dot(north,v)*factor]
  }

  function renderPaths(f:Snapshot,p:Forecast){
    const samples:XY[]=[],route:XY[]=[],pins:Pin[]=[]
    const risk=p.status==='surface'
    const stroke=(colour:string,size:number)=>{ctx.lineWidth=size;ctx.strokeStyle=colour;ctx.stroke()}
    const pin=(v:V3,colour:string,name:string,r:number,dy:number)=>{
      const xy=project(v)
      if(xy&&xy[0]>0&&xy[1]>0&&xy[0]<innerWidth&&xy[1]<innerHeight)
        pins.push({xy,colour,name,r,dy})
    }
    if(chart.active()){
      const corner=Math.hypot(Math.max(cx,innerWidth-cx),Math.max(cy,innerHeight-cy))
      const theta=Math.atan(Math.min(corner,radius)/focal)
      const extent=Math.asin(Math.min(1,D*Math.sin(theta)))-theta
      chart.draw(ctx,f.radius,v=>project(rotate(v,f.rotation)),
        (v,...options)=>pin(rotate(v,f.rotation),...options),route,tilt,yaw,extent)
      drawPins(route,pins,stroke)
      // Keep chart ink out of the translucent flight controls.
      for(const id of ['#hud header','#showRadio','#rateNote','#chartReadout','#chartBar','#hud footer','#caption']){
        const b=$(id).getBoundingClientRect()
        if(b.width)ctx.clearRect(b.x-1,b.y-1,b.width+2,b.height+2)
      }
      return
    }
    const drawn=pilot.preview
    const draw=(list:number[],ground:boolean,old:boolean,proposed=false)=>{
      const colour=proposed?'#c2a6ff':old?sky:ground?ice:risk?red:gold
      let previous=false
      ctx.beginPath()
      ctx.setLineDash(proposed?[5,7]:ground&&!old?[9,5]:[])
      for(let i=0;i<list.length+(old&&list.length?7:0);i+=7){
        const r=point(i===list.length?p.path:list,(i===list.length?0:i)+(ground?4:1))
        const q=project(ground?rotate(r,f.rotation):r)
        if(q){
          if(previous)ctx.lineTo(...q)
          else ctx.moveTo(...q)
          if(ground&&!old)samples.push(q)
          route.push(q)
        }
        previous=!!q
      }
      stroke(ink,ground?3.4:4.25)
      stroke(colour,ground||old?1.7:2.35)
      ctx.setLineDash([])
    }
    if(drawn){
      draw(p.history,false,true)
      draw(p.path,false,false)
      draw(drawn.path,false,false,true)
    }else{
      if(layer!==1){draw(p.history,true,true);draw(p.path,true,false)}
      if(layer!==2){if(layer===1)draw(p.history,false,true);draw(p.path,false,false)}
    }
    let a=-1000,b=-1000
    for(const [x,y] of samples)if(Math.hypot(x-a,y-b)>=4){
      ctx.fillStyle=ink;ctx.fillRect(x-1.5,y-1.5,3,3)
      ctx.fillStyle=ice;ctx.fillRect(x-1,y-1,2,2)
      a=x;b=y
    }
    const gap=(v:V3)=>Math.hypot(v[0]-p.path[1],v[1]-p.path[2],v[2]-p.path[3])/f.radius
    for(const site of p.sites){
      const v=rotate(scaled(site.normal,f.radius),f.rotation)
      pin(v,station,gap(v)>.24?site.name:'',4,21)
    }
    if(!coasting&&!risk&&p.status!=='restrained'&&p.periDirection&&layer!==2){
      if(p.perigee!==null&&p.perigee>0)pin(scaled(p.periDirection,f.radius+p.perigee),gold,'Pe',4,-16)
      if(p.apogee!==null)pin(scaled(p.periDirection,-(f.radius+p.apogee)),gold,'Ap',4,-16)
    }
    if(drawn)pin(drawn.r,'#c2a6ff','Cutoff',4,29)
    if(risk)pin(point(p.path,p.path.length-6),red,'Surface',5,26)
    if(pilot.mapBody)pin(f.r,sky,gap(f.r)>.09?'Stack':'',4,16)
    f.parts.forEach(part=>{
      if(!part.attached&&!part.pending&&part.landed===null&&part.id!==p.target)
        pin(part.r,sky,gap(part.r)>.09?part.id:'',4,16)
    })
    pin(point(p.path,1),'#fff',$('#mapName').textContent!,8,-26)
    const destination=coast.position()
    if(destination)pin(destination,ice,coast.label(),7,27)
    if(preview)pin(layer===2?rotate(point(p.path,7*preview+4),f.rotation):point(p.path,7*preview+1),
      gold,soon(p.path[7*preview]),6,34)
    drawPins(route,pins,stroke)
  }
  function drawPins(route:XY[],pins:Pin[],stroke:(colour:string,size:number)=>void){
    for(const {xy,colour,r} of pins){
      ctx.beginPath();ctx.arc(...xy,r-1,0,Math.PI*2);stroke(ink,3.5);stroke(colour,1.65)
      ctx.beginPath();ctx.arc(...xy,1.5,0,Math.PI*2);ctx.fillStyle=colour;ctx.fill()
    }
    ctx.font='550 12px "SFMono-Regular", Menlo, Consolas, monospace'
    ctx.textBaseline='middle'
    const forbidden=['#chartReadout','#chartBar','#orbitPanel','#coastPane','#arcPlot','#caption','#serviceBurn','#mapNumbers','#passes','#mapNav','#timeline','#acceptance','#hud header','#hud footer']
      .map(id=>$(id).getBoundingClientRect()).filter(r=>r.width)
    for(const item of pins.reverse()){
      const {xy:[x,y],colour,name,dy}=item
      if(!name)continue
      const width=Math.ceil(ctx.measureText(name).width)+14
      let best=Infinity,chosen:Label|undefined,tip:XY=[0,0]
      for(const delta of [dy,-dy,-46,46,-68,68])for(const side of [1,-1]){
        const left=x+side*18-(side<0?width:0),top=y+delta-11
        if(left<6||left+width>innerWidth-6||top<6||top+23>innerHeight-6)continue
        if(forbidden.some(r=>left<r.right+3&&left+width>r.left-3&&top<r.bottom+3&&top+23>r.top-3))continue
        if(labels.some(b=>left<b.x+b.width+4&&b.x<left+width+4&&Math.abs(top-b.y)<27))continue
        const inside=([x,y]:XY,m:number)=>x>left-m&&x<left+width+m&&y>top-m&&y<top+23+m
        if(pins.some(pin=>inside(pin.xy,pin.r+3)))continue
        let cost=Math.abs(delta)*.1
        for(const q of route)if(inside(q,3))cost+=2
        if(cost<best){
          best=cost;chosen={name,x:left,y:top,width};tip=[x+side*18,y+delta]
        }
      }
      if(!chosen)continue
      const t=item.r/Math.hypot(tip[0]-x,tip[1]-y)
      ctx.beginPath();ctx.moveTo(x+t*(tip[0]-x),y+t*(tip[1]-y));ctx.lineTo(...tip)
      stroke(ink,2.5);stroke(colour,1)
      ctx.fillStyle=ink
      ctx.fillRect(chosen.x,chosen.y,width,23)
      ctx.fillStyle=colour
      ctx.fillText(name,chosen.x+7,chosen.y+12)
      labels.push(chosen)
    }
  }
  function render(){
    if(display.hidden||pane.hidden)return
    const p=plan(),f=pilot.state
    const signature=[f.tick,f.events,pilot.preview?.seconds,!!pilot.preview?.plane,p?.target,f.model,yaw,tilt,zoom,layer,preview,detail,
      coast.label(),chart.signature(),p?.returnPath?.at,innerWidth,innerHeight,devicePixelRatio,radius,cx,cy].join('/')
    if(signature===last)return
    last=signature
    ratio=Math.min(devicePixelRatio,low?1:2)
    const w=Math.round(innerWidth*ratio),h=Math.round(innerHeight*ratio)
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
    ctx.setTransform(ratio,0,0,ratio,0,0)
    ctx.clearRect(0,0,innerWidth,innerHeight)
    ctx.lineJoin=ctx.lineCap='round'
    labels=[]
    if(p)renderPaths(f,p)
  }
  function report(){
    return {plan:plan(),chart:chart.report(),manoeuvre:pilot.preview,follow,preview,layer,zoom,labels,axis,east,north,cx,cy,focal,radius}
  }
  function bookmark(){
    const resumeChart=chart.bookmark()
    const view={follow,zoom,yaw,tilt,preview,layer,detail,burn,lastCamera,body:pilot.mapBody}
    return ()=>{
      const changed=pilot.mapBody!==view.body
      pilot.mapBody=view.body
      resumeChart()
      ;({follow,zoom,yaw,tilt,preview,layer,detail,burn,lastCamera}=view)
      last=''
      update()
      if(changed)request()
    }
  }
  return {enter,leave,back,key,update,render,report,bookmark,returnView}
}
