// Camera-only counterpart to ASitaraMode::SurveyCamera. Metres, east / up / south.
import * as T from 'three/webgpu'
import type {Frame} from './coordinates'
import {firstLens} from './first'
import type {Part} from './assembly'

// Optical control only. Rotate the incident light about the vehicle axis
// by the pedestal yaw for the pre-registration shadow comparison. Frame
// belongs to a single draw. Never write to the pilot's Sun or attitude.
export function crownReference(frame:Frame){
  const axis=new T.Vector3(0,1,0).applyQuaternion(frame.ship)
  frame.light.applyAxisAngle(axis,frame.s.railYaw)
}

export function survey(n:number, frame:Frame, camera:T.PerspectiveCamera,parts:Map<string,Part>,dx=0) {
  if(n>=35){
    // Installed pad metres, east / up / south. Every shot sees the live
    // mobile table from the same stationary ground frame.
    const [from,to,fov]=[
      [[0,-2.6,41],[0,-3.4,7],34],
      [[37,-3.7,4],[0,-4.3,1],38],
      [[13,-5.39,27],[4,-4,9],49],
      [[0,36.43,-6.6],[0,37.27,-4.45],58],
      [[74,19,9],[0,15,0],55]
    ][n-35] as [number[],number[],number]
    const pad=(p:number[])=>frame.padPoint(new T.Vector3().fromArray(p))
    from[0]+=dx
    camera.position.copy(pad(from))
    camera.up.set(0,1,0)
    camera.fov=fov
    camera.near=.04
    camera.lookAt(pad(to))
    return
  }
  if(n>=23)return firstLens(frame,camera,parts.get('FLP.Rail')!,n-23)
  const offset=frame.ground
  const centre=frame.vector(frame.s.r).negate(), sun=frame.light
  const eye=camera.position
  const up=camera.up.set(0,1,0)
  const aim=new T.Vector3()
  let angle:number
  if(n>=16){
    // G34 P20, P21 and G15 m625. Same pinholes as the Mac 16:9 review.
    const lens=[
      {eye:[188.92173,95.61515,189.44721],dir:[-0.70535435,-0.15539774,-0.69161173],up:[-0.11270389,0.98784891,-0.10701569],angle:68.513453},
      {eye:[116.79235,16.16413,116.2936],dir:[-0.70712158,-0.03895995,-0.70601784],up:[-0.02620935,0.99923892,-0.02889035],angle:60.344796},
      {eye:[118.43332,-3.87508,130.00152],dir:[-0.60866696,0.36391949,-0.70504407],up:[0.2429775,0.93140868,0.2709978],angle:71.282158},
      // R12 registration, gate, changeover and integration floor.
      {eye:[-92.4865408,45.9347689,-16.0365452],dir:[-0.5113849,-0.0936333,0.8542355],up:[-0.0405538,0.9955683,0.0848475],angle:31.514701},
      {eye:[-308.7452202,27.975,1061.4412112],dir:[-0.7688477,0.0337751,-0.6385393],up:[0,1,0],angle:67},
      {eye:[-242.8992172,139,1658.9220704],dir:[-0.2966375,-0.3141573,-0.9018378],up:[0,1,0],angle:61},
      {eye:[-433.1401167,-6.025,945.8950744],dir:[-0.4823578,0.636173,-0.6021751],up:[0,1,0],angle:88}
    ][n-16]
    eye.fromArray(lens.eye).add(offset)
    aim.fromArray(lens.dir).multiplyScalar(100).add(eye)
    up.fromArray(lens.up)
    camera.fov=T.MathUtils.radToDeg(2*Math.atan(Math.tan(lens.angle*Math.PI/360)/camera.aspect))
    camera.near=n>=19 && n<=21?2:.1
    camera.lookAt(aim)
    return
  }
  if(n===14||n===15){
    // The graphic shield and arm markings are a rehearsal interpretation.
    // Inspect the actual last transfer, preserving all seats and the ship.
    const p=frame.s.recovery?.view?.poses.find(p=>p.id==='REC.Landing')
    if(!p)throw Error('Receiving platform is not in view')
    const q=frame.orientation(p.q)
    const origin=frame.point(p.r)
    const local=(x:number,y:number,z:number)=>new T.Vector3(x,z,-y).applyQuaternion(q).add(origin)
    up.applyQuaternion(q)
    eye.copy(n===14?local(0,2.47,2.605):local(1.817,4.188,2.344))
    aim.copy(n===14?local(0,4.42,2.381):local(1.088,4.246,2.227))
    camera.fov=n===14?32:92
    camera.near=.025
    camera.lookAt(aim)
    return
  }
  if(n>=11){
    const p=frame.s.recovery?.view?.poses.find(p=>p.id==='REC.Ship')
    if(!p)throw Error('Ship is not in view')
    const q=frame.orientation(p.q)
    const origin=frame.point(p.r)
    const local=(x:number,y:number,z:number)=>new T.Vector3(x,z,-y).applyQuaternion(q).add(origin)
    up.applyQuaternion(q)
    if(n===11){
      // G109 fit to envelope and deck shoulders in tools/compare_ship.py.
      eye.copy(local(19.0398,285.8045,112.3948))
      aim.copy(local(4.5095,111.2762,9))
      camera.fov=25.704887
    }else if(n===12){
      // Port quarter, door closed, crew-module view hidden by hull.
      eye.copy(local(-86,-242,6.89))
      aim.copy(local(-2.2,0,3.19))
      camera.fov=4.31
    }else{
      eye.copy(local(-5.9,5.9,3.99))
      aim.copy(local(1.9,.16,.81))
      camera.fov=41.6
    }
    camera.near=n===13?.05:2
    camera.lookAt(aim)
    return
  }
  if(n===9||n===10) {
    // Single pinhole fit to the G10 and G85 CMUS test views. See
    // tools/compare_floats.py. Keep the actual live hull and pose.
    const second=n===10
    eye.copy(frame.shipPoint(second?[1.92127,3.71726,41.60892]:[2.96130,2.96878,40.79194]))
    aim.copy(frame.shipPoint(second?[1.59390,2.85794,41.21600]:[2.38671,2.32996,40.28032]))
    up.fromArray(second?[-.14858,.91953,.36384]:[-.34890,.85918,.37427])
    up.applyQuaternion(frame.ship).normalize()
    camera.fov=second?51.69594:44.25387
    camera.near=.025
    camera.lookAt(aim)
    return
  }
  if(n===0) {
    eye.copy(offset).add(new T.Vector3(36,11,0))
    aim.copy(eye).add(new T.Vector3(1,0,.35))
    angle=75
  }else if(n===1){
    eye.copy(offset).add(new T.Vector3(25.6,-3.1,132))
    aim.copy(offset).y+=25.5
    angle=52
  }else if(n===2||n===6){
    aim.copy(offset).add(new T.Vector3(248.76,-8,-724.67))
    eye.copy(aim).y+=2480
    up.set(0,0,-1)
    angle=68
  }else if(n===3||n===7){
    aim.copy(offset).add(new T.Vector3(-5400,-14,-1000))
    eye.copy(aim).y+=26500
    up.set(0,0,-1)
    angle=72
  }else if(n===4){
    const R=frame.s.radius
    const dip=Math.acos(R/(R+400000))-T.MathUtils.degToRad(.25)
    up.addScaledVector(sun,-sun.y).normalize().multiplyScalar(Math.cos(dip)).addScaledVector(sun,-Math.sin(dip))
    eye.copy(centre).addScaledVector(up,R+400000)
    aim.copy(eye).addScaledVector(sun,1000)
    angle=T.MathUtils.radToDeg(2*Math.atan(18/170))
  }else{
    eye.copy(centre).y+=19000000
    aim.copy(centre)
    up.set(0,0,-1)
    angle=76
  }
  camera.fov=T.MathUtils.radToDeg(2*Math.atan(Math.tan(angle*Math.PI/360)/camera.aspect))
  camera.near=n<2?.1:10
  camera.lookAt(aim)
}
