// Camera-only counterpart to ASitaraMode::SurveyCamera. Metres, east / up / south.
import * as T from 'three/webgpu'
import type {Frame} from './coordinates'

export function survey(n:number, frame:Frame, camera:T.PerspectiveCamera) {
  const offset=frame.ground
  const centre=frame.vector(frame.s.r).negate(), sun=frame.light
  const eye=camera.position
  const up=camera.up.set(0,1,0)
  const aim=new T.Vector3()
  let angle:number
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
