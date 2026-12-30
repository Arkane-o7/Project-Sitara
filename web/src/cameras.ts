import * as T from 'three/webgpu'
import {desktopAscent,launchArea} from './ascent-layout'
import {approachLens} from './transport'
import {decodeKey} from './keyboard'
import {visitLens,firstIndex,type FirstView} from './first'
import { local } from './assembly'
import {isCabin,portraits,type Portrait} from './cabin-lens'
import { Frame } from './coordinates'
import {transferInsets,transferRange} from './transfer-view'
import {surveyFrame} from './field'
import {placeWorkLens,type WorkWindow} from './ground-optics'
import type {V3, Snapshot} from './pilot'
import type {Part} from './assembly'

// Fixed pad viewpoints. The corresponding UE optics use the same horizontal FOV.
const mounts:Record<string,{eye:V3;aim:V3;fov:number}>={
  table:{eye:[-45.22,-42.419,14.284],aim:[-2.507,0,2.775],fov:43.361},
  bridge:{eye:[-8.1,2.9,41.24],aim:[1.4,5.55,38.63],fov:60},
  cryo:{eye:[-11.31,4.2,33.8],aim:[-1.81,5.74,30.72],fov:65},
  leads:{eye:[-9.35,6.28,3.68],aim:[-3.92,2.96,1.87],fov:59}
}
export const serviceView=(name:string)=>Object.hasOwn(mounts,name)
export type CameraName=Portrait|FirstView|'table'|'bridge'|'cryo'|'leads'|'director'|'chase'|'tower'|'remote'|FlightView|'onboard'|'map'|'walk'|'seat'|'left'|'right'
const lenses={
  west:['CY','west',46],
  east:['CY','east',46],
  booster:['HS.1','rear',66],
  eastBooster:['HS.2','rear',66]
} as const
type FlightView=keyof typeof lenses
export const flightView=(name:string):name is FlightView=>Object.hasOwn(lenses,name)
export const carrier=(name:FlightView,f:Snapshot)=>f.parts.find(p=>p.id===lenses[name][0])!
export const signal=(name:FlightView,f:Snapshot)=>{
  const part=carrier(name,f)
  return !part.pending&&part.landed===null
}
export function nextFlight(current:CameraName,f:Snapshot):CameraName {
  const names=Object.keys(lenses) as FlightView[]
  return names.slice(flightView(current)?names.indexOf(current)+1:0).find(n=>signal(n,f))??'chase'
}
// Check an approximate point by the southwest coast against the horizon
// and the real starboard aperture. Never steer the capsule for a shot.
export function coastalRay(frame:Frame){
  const s=frame.s
  if(!s.boarded||!s.sunlit||(s.attached&64)||!['qualifying','orbit'].includes(s.phase))return
  const lon=s.rotation+T.MathUtils.degToRad(76.5),lat=T.MathUtils.degToRad(9.5)
  const normal=new T.Vector3(Math.cos(lon)*Math.cos(lat),Math.sin(lon)*Math.cos(lat),Math.sin(lat))
  const ray=normal.clone().multiplyScalar(s.radius).sub(frame.centre).normalize()
  if(ray.dot(normal)>-.13)return
  const axis=new T.Vector3(1,0,0).applyQuaternion(frame.ship)
  ray.applyQuaternion(frame.toLocal)
  return ray.dot(axis)>.82?ray:undefined
}

// A boat shot is private to the team. Once the capsule comes under
// the winches, its director must also stay within the well in crew view.
export function recoveryShot(f:Snapshot) {
  const shot=f.recovery?.view?.shot
  return shot&&(f.role===7||shot.subject!=='boat')?shot:null
}

function clearWell(frame:Frame,eye:T.Vector3){
  const r=frame.s.recovery
  if(!r?.well.start)return
  const hull=r.view?.poses.find(p=>p.id==='REC.Ship')
  const sill=r.view?.poses.find(p=>p.id==='REC.Gate')
  if(!hull||!sill)return
  const q=frame.orientation(hull.q)
  const origin=frame.point(sill.r)
  const p=eye.clone().sub(origin).applyQuaternion(q.clone().invert())
  // Three local X is starboard, Y is up, +Z points aft.
  if(p.z>.38&&r.well.gate===0)return
  const side=r.well.width*.5-.68
  p.x=T.MathUtils.clamp(p.x,-side,side)
  p.y=T.MathUtils.clamp(p.y,.92,r.well.height-.32)
  p.z=Math.max(p.z,2.06-r.well.length)
  if(r.well.gate>0)p.z=Math.min(-.46,p.z)
  eye.copy(p.applyQuaternion(q).add(origin))
}

export const remoteOrigin=(s:Snapshot)=>local(s.range.optical.pier)
// Virtual, fixed pad camera for the P sequence only. The range receiver
// and player-operated tracker still use the pilot's optical pier.
// Hold the long view until the lower datum clears the service steel.
export function filmOrigin(frame:Frame,portrait=false){
  const lift=frame.shipPoint([0,0,0]).y-frame.ground.y
  // The pier foreshortens the pair of boosters on tall screens. When
  // the motor mouths clear the mount, cut to the frontal tripod sooner.
  const hold=frame.s.releaseTick===null?frame.s.met>=-6:lift<(portrait?9:52)
  return hold?remoteOrigin(frame.s):new T.Vector3(0,1.6,78)
}
const axis=new T.Vector3(0,1,0)
const ease=(x:number)=>T.MathUtils.smoothstep(x,0,1)
export const filmAim=(frame:Frame,portrait=false)=>frame.shipPoint([0,0,26.5-(portrait?10.5:6.4)*ease(frame.s.met/5)])

export const ingressTicks=36

export class Cameras {
  ingress?:number
  lookBack=false
  cabinPeek=false
  cabinPanel=false
  camera=new T.PerspectiveCamera(40,1,.05,45000)
  map=new T.PerspectiveCamera(41,1,.00000035,10)
  mode:CameraName='director'
  tower=new T.Vector3()
  sockets!:Record<string,V3>
  parts!:Map<string,Part>
  wingBoxes!:readonly T.Box3[]
  override?:()=>void
  composition?:{
    frame:(frame:Frame,camera:T.PerspectiveCamera,subject?:number)=>void
    finish?:(draw:()=>void,contact:boolean|'assembly')=>boolean
    move:(dx:number,dy:number)=>void
    magnify:(ratio:number)=>void
  }
  firstParkedReview=false
  review?:(frame:Frame,camera:T.PerspectiveCamera)=>void
  orbital?:{
    place:(frame:Frame)=>void
    move:(dx:number,dy:number)=>void
    magnify:(ratio:number)=>void
    reset:()=>void
  }
  crewView=0
  crewWindow?:{top:number,bottom:number,left:number,right:number}
  workView=0
  workWindow?:WorkWindow
  siteWindow?:WorkWindow
  receiverAspect=0
  yaw=0
  tilt=0
  zoom=1
  constructor(canvas:HTMLCanvasElement) {
    const fingers=new Map<number,{x:number,y:number,mode:CameraName}>()
    canvas.addEventListener('pointerdown',e=>{
      if(e.isPrimary)this.override?.()
      canvas.focus()
      if(fingers.size>=2||fingers.size&&e.pointerType!=='touch')return
      canvas.setPointerCapture(e.pointerId)
      fingers.set(e.pointerId,{x:e.clientX,y:e.clientY,mode:this.mode})
    })
    canvas.addEventListener('pointermove',e=>{
      const start=fingers.get(e.pointerId)
      if(!start||this.mode!==start.mode)return
      if(fingers.size===1)this.move(start.x-e.clientX,start.y-e.clientY)
      else for(const other of fingers.values())if(other!==start&&other.mode===this.mode){
        const before=Math.hypot(other.x-start.x,other.y-start.y)
        const after=Math.hypot(other.x-e.clientX,other.y-e.clientY)
        if(before>5&&after>5)this.magnify(before/after)
      }
      start.x=e.clientX
      start.y=e.clientY
    })
    const release=(e:PointerEvent)=>{fingers.delete(e.pointerId)}
    for(const name of ['lostpointercapture','pointerup','pointercancel'] as const)
      canvas.addEventListener(name,release)
    window.addEventListener('blur',()=>fingers.clear())
    canvas.addEventListener('wheel',e=>{
      e.preventDefault()
      this.override?.()
      this.magnify(Math.exp(Math.sign(e.deltaY)*.12))
    },{passive:false})
    canvas.addEventListener('keydown',e=>{
      if(!decodeKey(e))return
      if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','=','-'].includes(e.key))this.override?.()
      switch(e.key) {
        case 'ArrowLeft':this.move(14,0);break
        case 'ArrowRight':this.move(-14,0);break
        case 'ArrowUp':this.move(0,14);break
        case 'ArrowDown':this.move(0,-14);break
        case '+':case '=':this.magnify(.85);break
        case '-':this.magnify(1/.85);break
        default:return
      }
      e.preventDefault()
    })
  }
  reset(){this.ingress=undefined;this.lookBack=false;this.cabinPeek=false;if(this.mode==='map')this.orbital?.reset();this.yaw=0;this.tilt=this.mode==='walk'?-.087:0;this.zoom=1}
  move(dx:number,dy:number) {
    if(this.composition)return this.composition.move(dx,dy)
    if(this.mode==='map'&&this.orbital)return this.orbital.move(dx,dy)
    if(flightView(this.mode))return
    this.yaw+=dx*.005
    this.tilt=T.MathUtils.clamp(this.tilt+dy*.005,-1.36,this.mode==='walk'?1.51:1.1)
  }
  magnify(r:number){
    if(this.composition)return this.composition.magnify(r)
    if(this.mode==='map'&&this.orbital)return this.orbital.magnify(r)
    this.zoom=T.MathUtils.clamp(this.zoom*r,.52,flightView(this.mode)?1.5:2.85)
  }
  home(elapsed:number,frame:Frame) {
    const c=this.map, portrait=innerWidth<innerHeight
    c.near=.1
    c.fov=portrait?72:36
    c.aspect=innerWidth/innerHeight
    const lon=T.MathUtils.degToRad(94)+Math.sin(elapsed*.018)*.12+this.yaw
    const lat=T.MathUtils.degToRad(14)+this.tilt*.67
    const focal=.5/Math.tan(T.MathUtils.degToRad(c.fov*.5))
    const radius=portrait?Math.min(.25,.592*c.aspect):Math.min(.354*c.aspect,.684)
    const distance=Math.hypot(1,focal/radius)
    c.position.set(Math.cos(lat)*Math.cos(lon),Math.sin(lat),-Math.cos(lat)*Math.sin(lon))
    c.position.multiplyScalar(1+(distance-1)*this.zoom).applyQuaternion(frame.planet)
    c.up.copy(axis).applyQuaternion(frame.planet)
    c.lookAt(0,0,0)
    c.rotateZ(.22)
    c.setViewOffset(innerWidth,innerHeight,portrait?-.085*innerWidth:-.277*innerWidth,
      portrait?.27*innerHeight:-.03*innerHeight,innerWidth,innerHeight)
    c.updateProjectionMatrix()
  }
  globe(frame:Frame) {
    if(!this.orbital)throw Error('The orbital map is unavailable.')
    this.orbital.place(frame)
  }
  optics(){
    const c=this.camera
    return {forward:new T.Vector3(0,0,-1).applyQuaternion(c.quaternion).toArray(),
      upward:axis.clone().applyQuaternion(c.quaternion).toArray(),vertical:c.fov,near:c.near,
      shift:c.view?.enabled?[c.view.offsetX/c.view.fullWidth,c.view.offsetY/c.view.fullHeight]:[0,0]}
  }
  place(frame:Frame,directed=false) {
    const f=frame.s
    const c=this.camera
    c.aspect=this.receiverAspect||innerWidth/innerHeight
    c.fov=40
    c.near=.12
    c.far=65000
    if(f.role===1&&f.prep?.trip){
      return this.project(frame,approachLens(frame,this))
    }
    const station=firstIndex(this.mode)
    if(station>=0&&!f.yard?.live){
      if(c.view?.enabled)c.clearViewOffset()
      visitLens(frame,c,this.parts.get('FLP.Rail')!,station,this.zoom,this.siteWindow)
      c.rotateY(this.yaw)
      c.rotateX(this.tilt)
      return this.project(frame)
    }
    if(f.yard?.live){
      const v=f.yard.views?.[this.workView]
      if(!v)throw Error('Ground camera data missing. Rebuild the pilot.')
      placeWorkLens(c,frame,v,this.yaw,this.tilt,this.zoom,this.workWindow)
      return this.project(frame)
    }
    if(c.view?.enabled)c.clearViewOffset()
    const air=ease((f.met-1.4)/12)
    const chase=this.mode==='chase' ? 1:air
    const short=!(f.attached&4)
    const capsule=!(f.attached&8)
    // Each stage keeps its geometry at separation. Give it a second to part
    // before closing in on the surviving crew, even after a seek or restore.
    const carry=(id:string)=>{
      const released=f.parts.find(p=>p.id===id)!.released
      return released===null?0:ease(((Number(f.tick)-Number(released))*.05-1)/10)
    }
    const escape=carry('ES'), core=carry('LC'), upper=carry('CY')
    const frameSize=(full:number,bare:number,stage:number,module:number)=>
      full+(bare-full)*escape+(stage-bare)*core+(module-stage)*upper
    // The wing telemetry belongs to the service module even after release.
    // Keep it in shot for separation, then frame the returning capsule.
    const returning=f.escape?.fired?0:carry('SM')
    const length=frameSize(53,41,20,7)-returning*1.24
    const reach=(1-returning)*Math.sin(Math.PI*.5*ease(f.habitat.deployed))
    // Keep the swept wings clear of the mission clock and footer. On a
    // phone the two telemetry rows and current task further reduce the view.
    const portrait=c.aspect<.8
    // Ease ahead of the vehicle before certification. The direction
    // follows the orbital frame, so the player can watch the body turn.
    const coast=this.mode==='chase'?ease((f.turns-.94)/.06)*(1-returning):0
    const live=this.mode==='chase'&&!this.receiverAspect&&!this.composition&&!this.review
    const service=live&&!directed&&f.role===1&&!f.escape?.fired?upper*(1-returning)*(1-coast):0
    const openSpan=T.MathUtils.lerp(portrait?(innerHeight<=650?43:32):20.5-4.5*coast,12.2,service)
    const span=length*(portrait?1.45:1)+(openSpan-7*(portrait?1.45:1))*reach
    const offset=new T.Vector3(-.5,.22,1).normalize()
    const aimZ=frameSize(26.5,20.5,30.5,36.85)+returning*1.14
    const centre=frame.shipPoint([0,0,aimZ])
    const pad=frame.ground
    let aim=centre.clone(),glance=0
    const reveal=directed&&live?coast:0
    const lens=frameSize(42,39,30,23)+34*reveal
    const dirUp=frame.up
    c.up.copy(dirUp)
    switch(this.mode) {
      case 'portProfile':case 'starboardProfile':
      case 'cabin':case 'portCrew':case 'centreCrew':case 'starboardCrew': {
        if(!f.boarded)return false
        const aboard=!!f.mobility&&this.mode==='cabin'&&!this.composition&&!this.review
        // Look from the clear side of the rail, below the headlining.
        // A tall screen cuts between fixed mounts over the three seats.
        const position=f.mobility?.hip[0]??0
        const short=this.cabinPanel&&innerHeight<=510&&innerWidth<=800
        const station=c.aspect<.88?.48:short?.18:0
        const mount=Math.abs(position)>.24?Math.sign(position)*station:0
        const lens=aboard?{eye:[mount,.472,39.148] as V3,aim:[mount,.382,38.17] as V3}:portraits[this.mode]
        c.position.copy(frame.shipPoint(lens.eye))
        if(this.mode.endsWith('Profile'))c.up.copy(axis)
        else c.up.set(0,.48,-.877)
        c.up.applyQuaternion(frame.ship)
        aim=frame.shipPoint(lens.aim)
        c.fov=this.mode==='cabin'?52:39
        // Preserve keyed Director lenses. In live view the side windows
        // share the landscape frame with a face. Pivot toward the face
        // as the screen narrows, keeping the actual mount where it is.
        if(!this.composition&&!this.review){
          const tight=1-T.MathUtils.smoothstep(c.aspect,.55,1.64)
          if(aboard){
            // Leave the right side clear for movement commands. Changing
            // the projection leaves the mount fixed. No offset in capture.
            c.fov=Math.min(97,2*Math.atan((short?1.88:1.53)/c.aspect)*180/Math.PI)
            if(c.aspect>=.88&&this.cabinPanel&&!this.receiverAspect){
              const rail=innerHeight<=510?Math.min(innerWidth*.44,294):innerWidth<=1000?217:258
              c.setViewOffset(innerWidth,innerHeight,rail*.48,0,innerWidth,innerHeight)
            }
          }else if(this.mode==='cabin')c.fov=59+8*tight
          else if(this.mode.endsWith('Profile')){
            const side=this.mode==='portProfile'?-1:1
            aim.lerp(frame.shipPoint([side*.68,.542,38.023]),.36+.64*tight)
            c.fov=43+25*tight
          }else c.fov=42+21*tight
        }
        c.near=.018
        break
      }
      case 'seat':case 'left':case 'right': {
        if(!f.boarded)return false
        const side=this.mode==='left'?-1:this.mode==='right'?1:0
        const name=side===-1?'portL':side===1?'portR':'eye'+f.crew
        const moving=!side?f.mobility:undefined
        const eye=moving?.eye??this.sockets[name]
        c.position.copy(frame.shipPoint(eye))
        c.up.copy(axis).applyQuaternion(frame.ship)
        aim=side?frame.shipPoint([eye[0]+side,eye[1],eye[2]]):frame.shipPoint(this.sockets['panel'+f.crew])
        const coast=directed&&side===1?coastalRay(frame):undefined
        if(coast)aim.lerp(c.position.clone().add(coast),.67)
        c.fov=c.aspect<.8?(side?92:82):T.MathUtils.clamp(2*Math.atan((side?.933:.824)/c.aspect)*180/Math.PI,42,76)
        c.near=.018
        if(moving){
          // Turn the eye around the head socket within the helmet.
          // The line through the upper bore clears the raised sleeve.
          const head=this.cabinPeek&&moving.overhead?moving.poses.find(p=>p.id==='REC.Head'+moving.seat):undefined
          if(head){
            const [x,y,z]=head.r,sign=Math.sign(x)||1
            c.position.copy(frame.shipPoint([x+sign*.050,y-.026,z+.065]))
            aim=frame.shipPoint([sign*1.39,-.086,38.428])
            c.fov=Math.min(21,Math.max(7.9,14.1/c.aspect))
          }else{
            aim=frame.shipPoint([eye[0],.072,38.536])
            c.fov=Math.min(93,c.fov+moving.lift*38)
          }
        }
        if(!side&&!moving&&this.cabinPanel&&!this.composition&&!this.review&&!this.lookBack){
          // At the seated lens the key row is around 64% down a portrait
          // viewport. In short landscape keep the instrument between the
          // seat selector at left and engine controls at right.
          const controls=f.pilot||f.insertion||f.entry.active
          if(f.entry.active&&innerWidth<=innerHeight){
            const rise=Math.min(48,Math.max(0,279-innerHeight*.36))
            if(rise)c.setViewOffset(innerWidth,innerHeight,0,rise,innerWidth,innerHeight)
          }else if(innerWidth<=600&&innerWidth<innerHeight){
            const rise=Math.min(68,Math.max(0,331-innerHeight*.36))
            if(rise)c.setViewOffset(innerWidth,innerHeight,0,rise,innerWidth,innerHeight)
          }else if(controls&&innerHeight<=510&&innerWidth>innerHeight){
            // The short landscape controls leave the strip from 103 px
            // to width - 244 px clear for the four physical switches.
            const left=innerHeight<=355?70.5:85
            // At the widest seat framing the keys are 81.6% down the
            // image. Leave the label above each cap and clear the footer.
            const rise=f.entry.active?Math.max(5,Math.min(86-innerHeight*.184,
              innerHeight*.26-(innerWidth<=800?66:75))):5
            c.setViewOffset(innerWidth,innerHeight,left,rise,innerWidth,innerHeight)
          }
        }
        if(!side&&f.phase==='pad'&&f.access.manual){
          const a=f.access
          const t=this.ingress===undefined?1:(Number(f.tick)-this.ingress)/ingressTicks
          if(this.lookBack){
            // An estimated 88 mm lean from this seat clears the headrest.
            c.position.copy(frame.shipPoint([eye[0],eye[1],eye[2]+.088]))
            aim=frame.shipPoint([0,1.49,38.095])
            c.fov=c.aspect<.8?87:68
          }else if(t>=0&&t<1&&!a.door&&!a.sealed){
            // Keep the approach centred between both jambs. Look towards
            // the selected panel before traversing above the headrests.
            const line=ease(t/.77),settle=ease((t-.535)/.465)
            const start=frame.padPoint(local(a.feet))
            start.y+=.63
            c.position.lerpVectors(start,frame.shipPoint([0,.94,38.15]),line)
              .lerp(frame.shipPoint(eye),settle)
            const forward=frame.shipPoint([0,.12,38.06])
            aim.lerpVectors(forward,aim.clone(),ease((t-.40)/.60))
            c.fov=T.MathUtils.lerp(c.aspect<.8?81:63,c.fov,settle)
          }
        }
        break
      }
      case 'walk':
        if(f.boarded)return false
        if(f.field){aim=surveyFrame(f.field,frame,c,this.parts);break}
        c.up.copy(axis)
        c.position.copy(frame.padPoint(local(f.access.feet)))
        {
          const crouch=T.MathUtils.smoothstep(f.access.travel,.08,.68)
          const facing=T.MathUtils.smoothstep(-Math.cos(this.yaw),.45,.89)
          const lower=f.access.feet[2]>37 ? facing*(1-T.MathUtils.smoothstep(f.access.feet[1],2.98,5.99)):0
          c.position.y+=1.64-1.01*crouch
          glance=-.803*lower*(1-crouch)
        }
        aim.set(0,0,-2).applyQuaternion(frame.rail).add(c.position)
        c.fov=c.aspect<.8?81:63
        c.near=.03
        break
      case 'director': case 'chase': {
        const rescue=recoveryShot(f)
        if(rescue) {
          aim.copy(frame.point(rescue.centre))
          const scale=portrait?1.32:1.14
          const hFov=49*Math.PI/180
          c.fov=T.MathUtils.radToDeg(2*Math.atan(Math.tan(.5*hFov)/Math.max(.70,c.aspect)))
          const range=rescue.width*scale*.5/Math.tan(.5*hFov)*Math.max(1,.70/c.aspect)
          c.position.copy(aim).addScaledVector(frame.vector(rescue.direction),range)
          break
        }
        const observer=frame.padPoint(new T.Vector3(-22,1.7,82))
        if(f.rig.start===null&&f.phase!=='entry'){
          const follow=f.escape?.fired?1-ease((f.met-19)/9):1
          offset.applyAxisAngle(axis,follow*f.railYaw)
        }
        const trajectory=frame.vector(f.v).normalize()
        if(f.altitude>2000) {
          // Move just ahead of broadside for a grazing view of the shield.
          // Ease back above the drogues and preserve player orbit and zoom.
          const rim=returning*ease((f.altitude-9200)/21000)
          const side=trajectory.clone().cross(dirUp).normalize()
          // Once the stack has completed the first circuit, carry the
          // orbital reveal around the lit quarter. Projecting onto velocity
          // takes us smoothly from the service end at sunset to the crew
          // end at dawn. Pass over the stack to keep its broad wing axis
          // across the frame. Always retain a radial component in the blend.
          const lead=directed&&live?.54*frame.light.dot(trajectory):.78
          const distant=side.multiplyScalar(.96-.26*coast-1.4*reveal)
            .addScaledVector(trajectory,-.36+.78*rim+(.36+lead)*coast+.048*service)
            .addScaledVector(dirUp,.32-.244*rim+.135*coast-.031*service+.087*reveal).normalize()
          offset.lerp(distant,ease((f.altitude-2000)/17000)).normalize()
        }
        // Look across the two drogues while the view widens. Ease out
        // after pilot extraction so the default view also separates the mains.
        const sincePilot=f.rig.pilots===null?0:(Number(f.tick)-Number(f.rig.pilots))*.05
        const across=f.phase==='entry'||f.rig.start!==null?
          ease((7750-f.altitude)/700)*(1-ease(sincePilot/7)):0
        offset.applyAxisAngle(dirUp,across*82*Math.PI/180)
        let distance=span/(1.46*Math.tan(Math.PI*lens/360))
        // The cover chutes are already 8 m away after 0.4 s. Widen
        // during the approach so the departing cover clears the clock.
        // A pad escape keeps its own post-fire camera movement.
        const ready=returning*ease((8050-f.altitude)/650)
        const compact=portrait&&innerHeight<=650
        // Reserve the area between the flight instruments and the arrival
        // report before first contact. A saved composition keeps its lens.
        const pilot=this.mode==='chase'&&!this.receiverAspect&&!this.composition&&!this.review&&
          f.role===1&&f.home.entry!==null&&f.rig.start!==null&&f.recovery?.well.start==null
        const settle=pilot?ease((120-(f.terrain?.height??f.altitude))/90):0
        const stacked=innerWidth<=600&&innerHeight>innerWidth
        const gutter=innerWidth<800?18:Math.min(86,.04*innerWidth)
        const left=gutter+(innerHeight<=570?110:141)
        const right=gutter+(innerHeight<=610?258:Math.max(288,Math.min(340,innerWidth*.23)))
        const roomX=stacked?innerWidth-24:innerWidth-left-right-20
        const roomY=innerHeight-(stacked?453:150)
        const slope=Math.max(.12,Math.min(roomX,roomY)/innerHeight)*Math.tan(Math.PI*lens/360)
        let lift=returning
        if(ready>0||f.rig.start!==null){
          const age=(tick:string|null)=>tick===null?0:(Number(f.tick)-Number(tick))*.05
          const afloat=ease(age(f.sea.touch)/4.2)
          const pull=(ready+(1-ready)*ease(age(f.rig.start)/1.35))*(1-afloat)
          const expand=ease(age(f.rig.pilots)/2.1)
          lift=Math.max(returning,afloat)*(1-pull)
          const open=(21+43*expand)*(portrait?Math.max(compact?2.10:1.56,.98/c.aspect):1)
          // Include the 39 m from the shield to the crown of the mains
          // through cutaway, even in the short gap on compact phones.
          const fitRig=Math.max(49*innerHeight/Math.max(75,roomY),37*innerHeight/Math.max(120,roomX))
          const capture=open+Math.max(0,fitRig-open)*settle
          const vertical=6+13*expand-open*(compact?.098-.016*expand:portrait?.044:0)*(1-settle)
          centre.lerp(dirUp.clone().multiplyScalar(vertical),pull)
          // Follow the local horizon at the recovery site, including when it
          // has rotated far from Sriharikota. Keep orbit and zoom available.
          const tangent=offset.clone().addScaledVector(dirUp,-offset.dot(dirUp)).normalize()
          offset.lerp(tangent.addScaledVector(dirUp,.085+.07*afloat).normalize(),pull+afloat).normalize()
          aim.copy(centre).lerp(dirUp.clone().multiplyScalar(.34),afloat)
          centre.copy(aim)
          distance+=(capture/(2*Math.tan(Math.PI*lens/360))-distance)*pull
          const range=portrait?Math.max(compact?40:21,11.5/c.aspect):15.2
          // Bound a 2.55 m sphere about the waterline aim, including its
          // near edge. Leave deliberate orbit and zoom adjustments intact.
          const fit=2.55*Math.hypot(1,1/slope)
          const seaRange=range+Math.max(0,fit-range)*settle
          distance+=(seaRange-distance)*afloat
        }
        // Compact phones have a shallow strip between the instrument
        // and procedure rows. Shift the lens as the rig passes the aim
        // back to the capsule. Preserve the orbit axis and user zoom.
        if((compact&&lift>0||settle>0)&&!this.receiverAspect){
          const x=stacked?0:.5*(right-left)*(1-ease((innerWidth-900)/320))
          const y=T.MathUtils.lerp(compact?.076*innerHeight*lift:0,stacked?83:0,settle)
          c.setViewOffset(innerWidth,innerHeight,x*settle,y,innerWidth,innerHeight)
        }
        c.position.copy(observer).lerp(centre.clone().addScaledVector(offset,distance),chase)
        if(c.aspect<.8)c.position.z+=43*(1-chase)
        c.fov=43+(lens-43)*chase
        break
      }
      case 'table':case 'bridge':case 'cryo':case 'leads':{
        const mount=mounts[this.mode]
        c.position.copy(frame.padPoint(local(mount.eye)))
        aim.copy(frame.padPoint(local(mount.aim)))
        c.up.copy(axis)
        c.fov=2*Math.atan(Math.tan(mount.fov*Math.PI/360)/Math.max(c.aspect,.68))*180/Math.PI
        c.near=.04
        break
      }
      case 'tower':
        c.position.copy(frame.padPoint(this.tower))
        aim.copy(frame.shipPoint([0,0,38]))
        c.fov=74
        c.near=.04
        break
      case 'remote':
        c.position.copy(frame.padPoint(directed&&!this.receiverAspect?filmOrigin(frame,portrait):remoteOrigin(f)))
        if(this.receiverAspect) {
          c.up.copy(axis)
          const height=capsule?7.8+12*reach:short?21:53
          aim.copy(frame.shipPoint([0,0,capsule?36.8:short?30.5:26.5]))
          const framing=height*.79/Math.min(1,c.aspect*1.52)/c.position.distanceTo(aim)
          c.fov=2*Math.atan(Math.max(framing,f.range.optical.width/(2*c.aspect)))*180/Math.PI
        }else{
          let film=1
          if(directed){
            // A close fixed lens sees an increasingly foreshortened stack.
            // Follow its projected height and leave room under the bells.
            const view=c.position.clone().sub(aim).normalize()
            const projected=view.cross(dirUp).length()
            const opening=portrait?1-.175*ease((c.aspect-.3)/.2):1
            film=opening*(.41+.59*projected)
            aim.copy(filmAim(frame,portrait))
          }
          c.fov=Math.max(.25,2*Math.atan(span*.73*film/c.position.distanceTo(aim))*180/Math.PI)
        }
        c.near=10
        break
      case 'west':case 'east':case 'booster':case 'eastBooster':{
        const [id,name,angle]=lenses[this.mode]
        const body=carrier(this.mode,f)
        if(body.pending||body.landed!==null)return false
        const sockets=this.parts.get(id)!.sockets
        const point=(key:string)=>{
          const v=sockets[name+key]
          if(body.attached)return frame.shipPoint(v)
          return local(v).sub(local(body.station)).applyQuaternion(frame.orientation(body.q)).add(frame.point(body.r))
        }
        c.position.copy(point('Eye'))
        aim=point('Look')
        c.up.copy(point('Up')).sub(c.position).normalize()
        c.fov=angle;c.near=.03
        break
      }
      case 'onboard':
        c.position.copy(frame.shipPoint([0,-3.15,37.74]))
        aim=frame.shipPoint([0,-5.5,21])
        c.up.set(1,0,0).applyQuaternion(frame.ship)
        c.fov=65;c.near=.03
        break
    }
    const mount=serviceView(this.mode)||isCabin(this.mode)||this.mode==='walk'||flightView(this.mode) || this.mode==='onboard' || this.mode==='tower' || this.mode==='remote'
    const orbit=c.position.clone().sub(aim)
    if(mount) {
      c.lookAt(aim)
      c.rotateY(this.yaw)
      c.rotateX(Math.max(-1.48,this.tilt+glance))
      c.fov*=this.zoom
    } else {
      orbit.applyAxisAngle(dirUp,this.yaw)
      orbit.applyAxisAngle(orbit.clone().cross(dirUp).normalize(),this.tilt)
      c.position.copy(aim).addScaledVector(orbit,this.zoom)
      if(f.sea.water)c.position.addScaledVector(dirUp,Math.max(0,.95-f.altitude-c.position.dot(dirUp)))
      if(f.releaseTick===null) c.position.y=Math.max(c.position.y,pad.y+1.55)
      if(this.mode==='chase'||this.mode==='director')clearWell(frame,c.position)
      c.lookAt(aim)
      const room=live?coast:0
      // Retain the C32-G framing through cutoff, separation and the
      // start of the dolly. Timing and steering may be delegated separately.
      const upperFlight=f.role===1&&(!!f.upper||f.phase==='ascent'&&!f.pilot&&!!(f.attached&8)||
        !!f.insertion&&upper<1)
      const launch=live&&(upperFlight||!!f.pilot&&!!f.authority&&!f.insertion)
      const deck=launch&&!directed&&desktopAscent(f)?launchArea(innerWidth,innerHeight):null
      const narrow=innerWidth<=600&&innerHeight>innerWidth
      const side=innerHeight<=500&&innerWidth>=innerHeight
      const entryFit=live&&(narrow||side)?returning*ease((130000-f.altitude)/9600)*
        (1-ease((17500-f.altitude)/9300)):0
      if((deck||c.aspect<1.2||launch&&side||room>0||entryFit>0)&&service<1&&!recoveryShot(f)){
        // The stack turns broadside in ascent. Fit its projected lateral
        // extent at the actual attitude, including the near end of the box.
        // Dolly instead of changing the lens. Retain intentional user zoom.
        const extent=new T.Vector3(frameSize(2.9,2.2,2.2,1.76)+3.36*(1-carry('HS.1'))+9.3*reach,
          length*.5,frameSize(2.9,2.2,2.2,1.76))
        const back=new T.Vector3(0,0,1).applyQuaternion(c.quaternion)
        const right=new T.Vector3(1,0,0).applyQuaternion(c.quaternion)
        const intoBody=frame.ship.clone().invert()
        // The touch controls reserve a fixed part of the view across stage
        // prompts. Fit the actual rotated stack in the remaining rectangle.
        const tangent=Math.tan(c.fov*Math.PI/360)
        const panel=innerWidth<=800?220:Math.max(254,Math.min(295,innerWidth*.19))
        const usable=side?1-486/innerWidth:narrow?.86:1-2*(panel+Math.min(86,.04*innerWidth)+10)/innerWidth
        const width=deck?1-2*deck.side/innerWidth:side&&launch?upperFlight?Math.max(.16,1-464/innerWidth):Math.max(.28,1-410/innerWidth):.86
        const slope=T.MathUtils.lerp(width,Math.max(.13,usable),room)*c.aspect*tangent
        const edge=(sign:number)=>back.clone().addScaledVector(right,sign/slope).applyQuaternion(intoBody)
        const support=(a:T.Vector3)=>Math.abs(a.x)*extent.x+Math.abs(a.y)*extent.y+Math.abs(a.z)*extent.z
        let distance=this.zoom*Math.max(support(edge(1)),support(edge(-1)))
        const base=c.position.distanceTo(aim)
        if(!launch&&c.aspect>=1.2)distance=T.MathUtils.lerp(base,distance,room)
        if(deck||launch&&(narrow||side)||room>0){
          // The radio wraps above the instrument below 431 px. Fit all
          // twelve deployed solar panels between it and the stick.
          const pocket=upperFlight&&innerHeight<=650
          const top=deck?deck.top:narrow?launch?pocket&&innerWidth<=430?201:158:innerWidth<=430?205:166:72
          const bottom=deck?deck.bottom:narrow?launch?upperFlight?pocket?304:366:322:292:98
          const height=Math.max(launch?(upperFlight?.067:.185):.105,1-(top+bottom)/innerHeight)*tangent
          const vertical=new T.Vector3(0,1,0).applyQuaternion(c.quaternion)
          const limit=(sign:number)=>support(back.clone().addScaledVector(vertical,sign/height).applyQuaternion(intoBody))
          const verticalFit=this.zoom*Math.max(limit(1),limit(-1))
          const blend=launch?1:room
          distance=Math.max(distance,T.MathUtils.lerp(base,verticalFit,blend))
          if(deck||narrow||side){
            const left=side?launch?upperFlight?31:45:13:0
            c.setViewOffset(innerWidth,innerHeight,left*blend,(bottom-top)*.5*blend,innerWidth,innerHeight)
          }
        }
        if(entryFit>0){
          // Fit the shield, cabin and collar between the two entry panels.
          // Each station contributes its support in the four frustum planes.
          // Keep an unchanging window through bank closeout and blend back
          // to the original chase before parachute tracking takes over.
          const padX=side?Math.min(38,innerWidth*.033):0
          const left=side?106+padX:10, rightInset=side?230+padX:10
          const top=side?69:innerHeight<=665?163:178
          // Leave two lines for a muted or accelerated sound caption.
          const bottom=side?110:innerHeight<=665?296:338
          const height=Math.max(.16,1-(top+bottom)/innerHeight)*tangent
          const across=Math.max(.21,1-(left+rightInset)/innerWidth)*tangent*c.aspect
          const fit=(axis:T.Vector3,k:number)=>{
            const a=back.clone().addScaledVector(axis,1/k).applyQuaternion(intoBody)
            const radial=Math.hypot(a.x,a.z)
            return Math.max(1.15*radial-1.30*a.y,1.77*radial-.92*a.y,
              1.22*radial+1.06*a.y,.92*radial+1.72*a.y)
          }
          const vertical=new T.Vector3(0,1,0).applyQuaternion(c.quaternion)
          const keep=Math.max(fit(right,across),fit(right,-across),fit(vertical,height),fit(vertical,-height))
          distance=Math.max(distance,T.MathUtils.lerp(base,this.zoom*keep,entryFit))
          const from=c.view?.enabled?c.view.offsetY:0
          c.setViewOffset(innerWidth,innerHeight,(rightInset-left)*.5*entryFit,
            T.MathUtils.lerp(from,(bottom-top)*.5,entryFit),innerWidth,innerHeight)
        }
        if(distance>c.position.distanceTo(aim))c.position.copy(aim).addScaledVector(back,distance)
      }
      if(service>0){
        const pad=transferInsets(innerWidth,innerHeight)
        const reach=transferRange(frame,c,this.wingBoxes,aimZ,this.parts.get('SM')!.pivot_enu[2],pad)
        const base=orbit.length()*this.zoom
        const range=T.MathUtils.lerp(c.position.distanceTo(aim),Math.max(base,reach*this.zoom),service)
        c.position.copy(aim).addScaledVector(orbit.normalize(),range)
        const view=c.view?.enabled?c.view:null
        c.setViewOffset(innerWidth,innerHeight,
          T.MathUtils.lerp(view?.offsetX??0,(pad.right-pad.left)*.5,service),
          T.MathUtils.lerp(view?.offsetY??0,(pad.bottom-pad.top)*.5,service),innerWidth,innerHeight)
      }
    }
    c.fov=T.MathUtils.clamp(c.fov,.1,99)
    if(directed&&!this.receiverAspect&&!this.composition&&!this.review&&
       !matchMedia('(prefers-reduced-motion: reduce)').matches&&f.releaseTick!==null){
      // Long lenses respond only once the acoustic front reaches the
      // tripod. Attached optics see motor vibration and a release kick.
      const tripod=this.mode==='remote',fixed=flightView(this.mode)
      const age=f.met-(tripod?c.position.distanceTo(pad)/Math.max(1,f.padSound):0)
      const release=f.parts[0].released
      const shock=release===null?0:Math.exp(-Math.abs(+f.tick-Number(release))*.13)
      const excitation=tripod?ease(age*4)*Math.exp(-.29*Math.max(0,age)):
        fixed?Math.min(1,f.thrust/9e6)*.34+shock:0
      const a=c.fov*Math.PI/180*.00152*excitation,t=f.world
      c.rotateX(a*(Math.sin(t*26.4)+.41*Math.sin(t*46.7)))
      c.rotateY(a*.55*Math.sin(t*32.7+.68))
    }
    c.far=Math.max(c.far,c.position.distanceTo(aim)*1.2)
    if(c.far>120000)c.near=Math.max(c.near,15)
    return this.project(frame)
  }
  private project(frame:Frame,subject?:number) {
    const c=this.camera
    if(this.receiverAspect)c.aspect=this.receiverAspect
    this.composition?.frame(frame,c,subject)
    this.review?.(frame,c)
    c.updateProjectionMatrix()
    this.map.clearViewOffset()
    this.map.position.copy(frame.projectCamera(c.position))
    // Leave enough depth resolution to separate the atmospheric shell from the
    // surface in orbit without clipping the ground from a pad-level viewpoint.
    this.map.near=T.MathUtils.clamp((this.map.position.length()-1)*.22,3.5e-7,.1)
    this.map.quaternion.copy(c.quaternion)
    this.map.fov=c.fov
    this.map.aspect=c.aspect
    if(c.view?.enabled){
      const v=c.view
      this.map.setViewOffset(v.fullWidth,v.fullHeight,v.offsetX,v.offsetY,v.width,v.height)
    }
    this.map.updateProjectionMatrix()
    return true
  }
}
