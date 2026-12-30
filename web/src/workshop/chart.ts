import * as T from 'three/webgpu'
import type {Fleet} from './fleet'
import type {State,Route,Reading,MeetingPath} from './vehicle'
import type {V3} from '../pilot'
import {conic} from './conic'
import {fitCoast,pathMap} from './path-map'

export function flightChart(){
  const group=new T.Scene()
  let guide:ReturnType<typeof pathMap>|undefined
  let choose:(close:boolean)=>void
  let preferred:boolean|undefined
  const select=(close?:boolean)=>{preferred=close}
  const onChoice=(fn:typeof choose)=>{choose=fn}
  let overlay:((camera:T.PerspectiveCamera)=>void)|undefined
  const curve=new T.BufferGeometry()
  const buf=new T.BufferAttribute(new Float32Array(3*361),3)
  curve.setAttribute('position',buf)
  const arc=new T.Line(curve,new T.LineBasicMaterial({color:0xffc382,transparent:true,opacity:.92}))
  arc.frustumCulled=false
  const flown=new T.BufferGeometry()
  const marks=new T.BufferAttribute(new Float32Array(320*3),3)
  flown.setAttribute('position',marks)
  const past=new T.Line(flown,new T.LineBasicMaterial({color:0x77ddff}))
  past.frustumCulled=false
  past.visible=false
  group.add(past)
  let log:Reading[]=[]
  function trail(points:Reading[]){
    log=points
    past.visible=false
  }
  const path=new T.BufferGeometry()
  const next=new T.BufferAttribute(new Float32Array(3*361),3)
  path.setAttribute('position',next)
  const forecast=new T.LineSegments(path,new T.LineBasicMaterial({color:0x79f9db}))
  forecast.frustumCulled=false
  group.add(forecast)
  const mask=new T.Mesh(new T.SphereGeometry(.9996,144,90),new T.MeshBasicMaterial({colorWrite:false}))
  mask.renderOrder=-2
  group.add(arc,mask)
  const marker=(color:number)=>{
    const m=new T.Mesh(new T.SphereGeometry(1,16,10),new T.MeshBasicMaterial({color}))
    group.add(m)
    return m
  }
  const leg=(color:number,dotted:boolean)=>{
    const path=new T.BufferGeometry()
    const buffer=new T.BufferAttribute(new Float32Array(141*3),3)
    path.setAttribute('position',buffer)
    const material=new T.LineBasicMaterial({color})
    const orbit=dotted?new T.LineSegments(path,material):new T.Line(path,material)
    orbit.visible=false
    orbit.frustumCulled=false
    group.add(orbit)
    return {orbit,buffer}
  }
  const pursuit=leg(0x62ffcd,false),reference=leg(0xe8a1ff,true)
  const ring=new T.Mesh(new T.RingGeometry(.022,.029,32),new T.MeshBasicMaterial({color:0xffc075,side:T.DoubleSide}))
  group.add(ring)
  let meeting:MeetingPath|undefined
  let extent=1
  const rendezvous=(path?:MeetingPath,radius=1)=>{
    if(path===meeting)return
    meeting=path
    extent=1
    if(!path)return
    const fill=(data:V3[],line:typeof pursuit)=>{
      for(let i=0;i<data.length;++i){
        const v=data[i]
        line.buffer.setXYZ(i,v[0]/radius,v[1]/radius,v[2]/radius)
        extent=Math.max(extent,Math.hypot(...v)/radius)
      }
      line.orbit.geometry.setDrawRange(0,data.length)
      line.buffer.needsUpdate=true
    }
    fill(path.arc,pursuit)
    fill(path.reference,reference)
  }
  const releases:T.Mesh[]=[]
  const current=marker(0xffffff),apo=marker(0x95dfff),peri=marker(0x91ebc0)
  const cutoff=marker(0x79f9db)
  const lunarMask=new T.Mesh(mask.geometry,mask.material)
  lunarMask.renderOrder=-2
  group.add(lunarMask)
  const target=marker(0xbde7ff)
  const trace=new T.BufferGeometry()
  const trip=new T.Line(trace,new T.LineDashedMaterial({color:0x79f9db,dashSize:.56,gapSize:.26}))
  trip.frustumCulled=false
  group.add(trip)
  let active:Route|undefined
  // Labels live outside the flight panel, which is hidden during planning.
  // The dialog repeats the numerical forecast for assistive technology.
  const labels=document.createElement('div')
  labels.className='courseLabels'
  labels.setAttribute('aria-hidden','true')
  labels.hidden=true
  document.body.append(labels)
  const tags=['Earth','Moon at pass','Your rocket','Moon now'].map(value=>{
    const entry=document.createElement('span')
    entry.textContent=value
    labels.append(entry)
    return entry
  })
  function caption(camera:T.PerspectiveCamera,visible:boolean,s:State,width:number,height:number){
    if(visible&&overlay)overlay(camera)
    else guide?.hide()
    labels.hidden=!visible||!trip.visible
    if(labels.hidden)return
    const points=[new T.Vector3(),target.position,current.position,lunarMask.position]
    const placed:T.Vector3[]=[]
    for(const [index,tag] of tags.entries()){
      const point=points[index].clone().project(camera)
      const x=(1+point.x)*width/2,y=(1-point.y)*height/2
      const at=new T.Vector3(x,y,0)
      tag.hidden=point.z<0||point.z>1||x<10||y<10||x>width-10||y>height-32||
        index===3&&!s.journey||placed.some(other=>at.distanceTo(other)<86)
      if(tag.hidden)continue
      placed.push(at)
      tag.style.left=x+'px'
      tag.style.top=y+'px'
    }
  }
  const contacts:T.Mesh[]=[]
  let fleet:Fleet|undefined
  const display=(value?:Fleet)=>{fleet=value}
  const traffic=()=>contacts.filter(m=>m.visible).length
  function position(s:State,local:T.Quaternion,camera:T.PerspectiveCamera,azimuth:number,elevation:number,dolly:number,future?:State,route?:Route,lens?:{width:number,height:number,zoom:number}){
    overlay=undefined
    const j=s.journey
    const zoomMoon=j&&(j.captured||j.moonHeight<8e6||!route||s.tick>=route.arrival)
    const voyage=route&&!zoomMoon
    const offset=(a:V3,b:V3):V3=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
    const orbitOf=(v:State)=>zoomMoon&&v.journey?
      conic({...v.journey,r:offset(v.r,v.journey.moon),v:offset(v.v,v.journey.velocity)}):conic(v)
    const orbit=orbitOf(s)
    const project=(v:V3)=>new T.Vector3(...v).multiplyScalar(1/s.radius).applyQuaternion(local)
    const focus=zoomMoon?project(j.moon):new T.Vector3()
    const radius=zoomMoon?j.radius:s.radius
    const radial=project(orbit.points[0]).normalize(),normal=project(orbit.normal).normalize()
    if(zoomMoon){
      const reach=(future?.journey?.captured?future.journey.apoapsis:j.captured?j.apoapsis:j.moonHeight)
      dolly*=Math.max(1,(reach+j.radius)/(1.13*j.radius))*j.radius/s.radius
    }
    lunarMask.visible=!!j
    if(j){
      lunarMask.position.copy(project(j.moon))
      lunarMask.scale.setScalar(j.radius/s.radius)
    }
    trip.visible=target.visible=!!voyage
    if(route&&voyage){
      if(route!==active){
        active=route
        trace.dispose()
        trace.setAttribute('position',new T.Float32BufferAttribute(route.points.flat().map(k=>k/s.radius),3))
        trace.deleteAttribute('lineDistance')
        trip.computeLineDistances()
      }
      trip.quaternion.copy(local)
      target.position.copy(project(route.moon))
      target.scale.setScalar(.38)
      const axis=target.position.clone().normalize()
      const ahead=project(route.points[Math.floor(route.points.length*.38)])
      normal.crossVectors(axis,ahead).normalize()
      radial.crossVectors(normal,axis)
      focus.copy(target.position).multiplyScalar(.5)
      dolly*=target.position.length()*.49
    }
    const approach=!!meeting&&!j
    pursuit.orbit.visible=reference.orbit.visible=ring.visible=approach
    if(approach&&meeting){
      pursuit.orbit.quaternion.copy(local)
      reference.orbit.quaternion.copy(local)
      ring.position.copy(project(meeting.arc.at(-1)!))
      dolly*=extent
      ring.scale.setScalar(dolly/4)
    }
    const along=new T.Vector3().crossVectors(normal,radial).normalize()
    // With a perspective camera the geometric limb is closer than the
    // equator. Put the default overview just ahead of that tangent.
    const framed=!!lens&&!approach&&!j&&!future&&!s.capsule&&!s.planet
    // For a closed orbit look perpendicular to the plane and leave room
    // for the attitude indicator. The starting angle keeps both apses visible.
    const closed=framed&&!orbit.surface&&s.period>0
    if(closed){
      const {width,height,zoom}=lens!
      const span=Math.min(105,1+Math.max(0,s.apoapsis)/s.radius)
      dolly=Math.max(1.24,zoom*5.82*span)
      camera.setViewOffset(width,height,0,height*.091,width,height)
    }
    const angle=!framed?elevation:elevation-.22+(closed?0:Math.asin(1/dolly)+.07)
    const eye=normal.clone().multiplyScalar(Math.cos(angle)).addScaledVector(radial,Math.sin(angle))
    eye.applyAxisAngle(along,azimuth)
    camera.up.copy(voyage?radial:along)
    camera.position.copy(eye).multiplyScalar(dolly).add(focus)
    camera.lookAt(focus)
    if(approach)ring.quaternion.copy(camera.quaternion)
    camera.far=Math.max(760,2*dolly)
    camera.near=Math.min(.025,Math.max(.001,dolly*.004))
    if(framed&&lens){
      const close=!!orbit.surface&&(preferred??true)
      const {width,height,zoom}=lens
      if(close)dolly=fitCoast(camera,orbit,project,zoom,azimuth,elevation,width,height)
      guide??=pathMap(document.querySelector<HTMLElement>('#flight')!,v=>choose(v))
      overlay=c=>guide?.show(c,s,width,height,orbit,close,project,marks,past.visible?flown.drawRange.count:0)
    }
    current.position.copy(project(s.r))
    current.scale.setScalar(.018*dolly/4)
    function set(m:T.Mesh,p:V3|null){
      m.visible=!approach&&!voyage&&p!==null&&Math.hypot(...p)>radius
      if(p)m.position.copy(project(p)).add(focus)
      m.scale.setScalar(.011*dolly/4)
    }
    set(apo,orbit.highAhead?orbit.apo:null)
    set(peri,orbit.peri)
    let visible=0
    if(fleet)for(const track of fleet.ships){
      if(track.phase!=='flying'||track.id===fleet.active)continue
      const point=contacts[visible]??(contacts[visible]=marker(0xd8a5ff))
      point.visible=true
      point.position.copy(project(track.r))
      point.scale.setScalar(.015*dolly/4)
      visible++
    }
    for(const point of contacts.slice(visible))point.visible=false
    past.visible=!approach&&!j&&!s.planet&&log.length>1
    let released=0
    if(past.visible){
      let seen=0
      const position=new T.Vector3()
      for(const m of log){
        if(m[0]>s.tick||seen>=marks.count)break
        position.set(m[1],m[2],m[3]).multiplyScalar(1/s.radius).applyQuaternion(local)
        const last=log[seen-1]
        if(last&&(m[10]!==last[10]||m[11]!==last[11])&&m[0]<s.tick){
          const pin=releases[released]??(releases[released]=marker(0x77ddff))
          pin.position.copy(position)
          pin.scale.setScalar(.009*dolly/4)
          pin.visible=position.distanceTo(current.position)>.028*dolly/4
          released++
        }
        marks.setXYZ(seen++,position.x,position.y,position.z)
      }
      if(s.tick<=36000&&!s.capsule&&s.tick>log.at(-1)![0]&&seen<marks.count)
        marks.setXYZ(seen++,current.position.x,current.position.y,current.position.z)
      flown.setDrawRange(0,seen)
      marks.needsUpdate=true
    }
    for(let i=released;i<releases.length;++i)releases[i].visible=false
    let k=0
    arc.visible=!approach&&!voyage
    for(const point of orbit.points){
      const p=project(point).add(focus)
      buf.setXYZ(k++,p.x,p.y,p.z)
    }
    curve.setDrawRange(0,k)
    buf.needsUpdate=true
    forecast.visible=cutoff.visible=!!future&&!voyage
    if(future&&!voyage){
      let count=0
      for(const point of orbitOf(future).points){
        const p=project(point).add(focus)
        next.setXYZ(count++,p.x,p.y,p.z)
      }
      path.setDrawRange(0,count-count%2)
      next.needsUpdate=true
      cutoff.position.copy(zoomMoon&&future.journey?project(offset(future.r,future.journey.moon)).add(focus):project(future.r))
      cutoff.scale.setScalar(.015*dolly/4)
    }
  }
  return {group,onChoice,select,position,rendezvous,meetingPoints:()=>meeting?.arc.length??0,display,traffic,caption,trail,samples:()=>past.visible?flown.drawRange.count:0}
}
