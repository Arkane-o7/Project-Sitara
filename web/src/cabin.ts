import * as T from 'three/webgpu'
import {local,type Assembly} from './assembly'
import type {LandingEstimate,Snapshot} from './pilot'
import {paintEntry} from './entry-cue'
import {guidance} from './flight-cues'
import {burnCue,paintBurn} from './burn-cue'
import type {SeatPages} from './seat-pages'
import {windowLight} from './port-light'
import {isCabin} from './cabin-lens'
import type {CameraName} from './cameras'

// One canvas atlas for three instrument stations. No client-side counters.
function layout(g:CanvasRenderingContext2D,f:Snapshot,pages:SeatPages,estimate?:LandingEstimate){
  const burn=burnCue(f)
  const a=f.access,h=f.habitat
  const free=f.releaseTick!==null&&f.phase!=='ascent'
  const pale='#e6f4ff',muted='#97becf',accent='#ffb557',green='#78f1c0'
  g.fillStyle='#061420'
  g.fillRect(0,0,1536,304)
  for(let i=0;i<3;i++){
    const x=512*i
    const draw=(u:number,v:number,message:string,ink=pale,size=24)=>{
      g.fillStyle=ink
      g.font='600 '+size+'px ui-monospace, Menlo, monospace'
      g.fillText(message,x+u,v)
    }
    const bar=(u:number,v:number,w:number,c:string,h=2)=>{
      g.fillStyle=c
      g.fillRect(x+u,v,w,h)
    }
    const focused=i+1===f.crew
    const page=pages.current(f,i)
    if(page==='entry'){
      paintEntry(g,x,i,f,estimate)
      continue
    }
    const header=page==='guide'?'GUIDANCE':page==='burn'&&burn?burn.header:['FLIGHT','CREW','VEHICLE'][i]
    draw(20,37,'0'+(i+1)+'   '+header,focused?accent:muted)
    draw(297,37,'T '+(f.met>=0?'+':'')+f.met.toFixed(1)+' s')
    bar(20,54,472,'#345465')
    bar(20,53,57,focused?accent:muted,5)
    bar(20,235,472,'#345465')
    if(page==='burn'&&burn){
      paintBurn(g,x,burn,f.paused)
      continue
    }
    if(page==='guide'){
      guidance(g,x,f)
      continue
    }
    if(i===1&&free){
      draw(20,98,'O2 kPa',muted)
      draw(227,98,(h.o2Pa/1000).toFixed(2),h.alarms&4?accent:pale,31)
      draw(20,149,'CO2 Pa',muted)
      draw(227,149,h.co2Pa.toFixed(1),h.alarms&8?accent:pale,31)
      draw(20,210,'TEMP C',muted)
      draw(227,210,(h.kelvin-273.15).toFixed(1),h.alarms&32?accent:pale,31)
    }else if(i===1||(f.phase==='pad'&&focused)){
      draw(20,98,'ACCESS',muted)
      draw(227,98,a.sealed?'SEALED':a.door?'MOVING':'OPEN',a.sealed?green:accent,31)
      draw(20,149,'RESTRAINTS',muted)
      for(let k=0;k<3;k++){
        const colour=a.restraints&(1<<k)?green:accent
        draw(227+k*90,149,''+(k+1),colour,31)
        bar(227+k*90,158,55,colour,5)
      }
      draw(20,210,'POLL',muted)
      draw(227,210,f.checked?'READY':'PENDING',f.checked?green:accent,31)
    }else{
      const data=i===0?
        [['ALT km',(f.altitude/1000).toFixed(3)],['ECI m/s',f.speed.toFixed(1)],['VERT m/s',f.vertical.toFixed(1)]]:
        [['MASS t',(f.mass/1000).toFixed(2)],['LOAD g',(f.proper/9.80665).toFixed(2)],['Q kPa',(f.dynamic/1000).toFixed(3)]]
      data.forEach(([title,value],j)=>{
        draw(20,98+j*54,title,muted)
        draw(204,98+j*54,value,pale,33)
      })
    }
    draw(20,278,f.paused?'PAUSED':f.hold?'HOLD':f.phase.toUpperCase(),f.paused||f.hold?accent:pale,25)
    if(free)draw(310,278,h.alarms?'CAUTION':'BAT '+Math.round(h.charge*100)+'%',h.alarms?accent:green,22)
    else draw(310,278,f.umbilical===1?'BOTH CLEAR':f.umbilical>0?'UMB '+Math.floor(f.umbilical*100)+'%':
      f.arm===1?'ARM CLEAR':f.arm>0?'ARM '+Math.floor(f.arm*100)+'%':'ARM IN',muted,22)
  }
}

export function installCabin(m:Assembly,low:boolean,pages:SeatPages){
  const cm=m.objects.get('CM')!,es=m.objects.get('ES')!
  const part=m.parts.get('CM')!
  const pivot=local(part.pivot_enu)
  const windows=windowLight(cm,pivot,part.sockets)
  const plate=(body:T.Object3D)=>{
    const list=body.children.filter(child=>child.userData.surface==='hatch')
    if(list.length!==1)throw Error('Missing access cover for '+body.userData.part)
    return list[0]
  }
  const inner=plate(cm),outer=plate(es)
  const cabin=new T.Group()
  cm.add(cabin)
  const atlas=document.createElement('canvas')
  const scale=low?.75:1
  atlas.width=1536*scale
  atlas.height=304*scale
  const g=atlas.getContext('2d',{alpha:false})!
  g.scale(scale,scale)
  const texture=new T.CanvasTexture(atlas)
  texture.colorSpace=T.SRGBColorSpace
  texture.generateMipmaps=false
  texture.minFilter=T.LinearFilter
  // The monitor canvas must stay crisp. Filter a small copy only for the
  // shield, where the entire bank spans a few dozen pixels and subpixel text
  // on a turning head otherwise sparkles. Never read back the GPU.
  const mirror=document.createElement('canvas')
  mirror.width=60;mirror.height=12
  const relay=mirror.getContext('2d',{alpha:false})!
  relay.imageSmoothingQuality='high'
  const reflection=new T.CanvasTexture(mirror)
  reflection.colorSpace=T.SRGBColorSpace
  reflection.minFilter=T.LinearFilter
  reflection.generateMipmaps=false
  const paint=new T.MeshBasicMaterial({map:texture,toneMapped:false,fog:false})
  const s=Math.sin(.775),c=Math.cos(.775)
  const up=new T.Vector3(0,s,-c),normal=new T.Vector3(0,-c,-s)
  const axes=new T.Matrix4().makeBasis(new T.Vector3(-1,0,0),up,normal)
  const monitors:T.Mesh[]=[]
  for(let i=0;i<3;i++){
    const geo=new T.PlaneGeometry(.3925,.2323)
    const uv=geo.attributes.uv
    for(let k=0;k<uv.count;k++)uv.setX(k,(uv.getX(k)+i)/3)
    const monitor=new T.Mesh(geo,paint)
    monitor.position.copy(local(part.sockets['panel'+(i+1)])).sub(pivot)
      .addScaledVector(up,.014).addScaledVector(normal,.0258)
    monitor.quaternion.setFromRotationMatrix(axes)
    monitors.push(monitor)
    cabin.add(monitor)
  }
  const lamps=[-1,1].map(side=>{
    const source=new T.PointLight(0xe1f7ff,0,1.83)
    source.position.copy(local([side*.46,.68,1.76]))
    cm.add(source)
    return source
  })
  let painted=-1,event=-1,page=-1
  let lastEstimate:string|undefined,branch=-1,run=-1,paused=false
  function update(f:Snapshot,view:CameraName,atHatch:boolean,estimate?:LandingEstimate){
    inner.position.copy(local(f.access.inner))
    outer.position.copy(local(f.access.outer))
    cabin.visible=f.habitat.powered&&(isCabin(view)||!f.access.sealed)
    // Approaching either hatch keeps both lamp slots in the lighting
    // layout. They stay dark while sealed outside and without power.
    for(const lamp of lamps){
      lamp.visible=cabin.visible||atHatch
      lamp.intensity=cabin.visible?1.05:0
    }
    const period=(f.pilot||f.insertion||f.entry.active)&&view==='seat'?1:2
    if(cabin.visible&&(painted<0||Math.abs(Number(f.tick)-painted)>=period||event!==f.events||page!==pages.revision||
        estimate?.tick!==lastEstimate||f.branch!==branch||f.run!==run||f.paused!==paused)){
      layout(g,f,pages,estimate)
      lastEstimate=estimate?.tick
      branch=f.branch
      run=f.run
      paused=f.paused
      relay.drawImage(atlas,0,0,mirror.width,mirror.height)
      reflection.needsUpdate=true
      page=pages.revision
      texture.needsUpdate=true
      painted=Number(f.tick)
      event=f.events
    }
  }
  const report=()=>({...windows.report(),painted,inner:inner.position.toArray(),outer:outer.position.toArray(),active:cabin.visible})
  const screen=(seat:number)=>cabin.visible?monitors[seat-1]:undefined
  return {update,report,windows,screen,reflection}
}
