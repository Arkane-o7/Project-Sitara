import * as T from 'three/webgpu'
import {cards} from '../workshop/exhaust'
import type {State} from './pilot'
import type {TestVehicle} from './articles'

export function plumes(atlas:T.Texture,low:boolean){
  const flame=cards(atlas,low?176:352,true)
  const steam=cards(atlas,low?136:265,false)
  const point=new T.Vector3(),cross=new T.Vector3(),axis=new T.Vector3()
  const group=new T.Group(),glow=new T.PointLight(0xff9237,0,35,1.77)
  group.add(steam.mesh,flame.mesh,glow)
  function update(s:State,model:TestVehicle,camera:T.Camera,vector:(v:[number,number,number])=>T.Vector3){
    flame.start(camera)
    steam.start(camera)
    const age=s.time-s.escapeTick*.05
    const pad=s.year===2018
    const boost=s.phase==='boost'
    const firing=s.thrust>0
    glow.intensity=0
    if(firing){
      for(const nozzle of model.exits){
        const bottom=nozzle.since<0
        if(bottom!==boost||!bottom&&s.phase!=='escape')continue
        if(!bottom&&(nozzle.since===0?!pad:age>(pad?2.36:2.95)))continue
        const base=nozzle.node.localToWorld(new T.Vector3(...nozzle.at))
        axis.set(...nozzle.axis).applyQuaternion(nozzle.node.quaternion)
        cross.set(0,0,1).cross(axis).normalize()
        const ratio=Math.min(1,s.thrust/(boost?712000:840000))
        const length=nozzle.diameter*(bottom?10:17)*Math.sqrt(ratio)
        const n=(low?19:39)*(bottom?2:1)
        for(let k=0;k<n;k++){
          const u=k/n,phi=u*28-s.time*31
          const span=length*u
          const r=(nozzle.diameter*.51+span*(boost?.067:.122))*(1+.13*Math.cos(phi*3+age))
          point.copy(base).addScaledVector(axis,span+.15*r).addScaledVector(cross,u*r*.16*Math.cos(phi))
          const a=(1-u)**1.4*ratio*(low?1.64:1.12)
          flame.add(point,r,phi*.18,k%16,3.6,1.83-u*1.24,.79-u*.75,a)
          if(k%2===0)flame.add(point,r*1.94,-phi*.27,(k+3)%16,1.75,.52,.093,a*.14)
          if(!bottom&&k%3===0&&u>.22)steam.add(point,r*1.81,phi*.37,k%16,.84,.68,.54,a*.51)
        }
        glow.position.copy(base).addScaledVector(axis,1)
        glow.intensity+=ratio*(bottom?69:18)
      }
    }
    // Delayed exhaust from the pilot's acoustic history. Quarter-second
    // positions are in the actual launch frame, not the current body frame.
    const trail=s.soundPath,wind=vector(s.wind)
    for(let i=0;i<trail.length;i+=6){
      if(trail[i+4]<=0)continue
      const time=trail[i]*.05,life=s.time-time
      const gas=pad||s.escapeTick>=0&&time>=s.escapeTick*.05
      const near=trail[i+3]<8000
      if(life<.03||life>(near?17:gas?7:1.8))continue
      const rise=trail[i+3]*.01
      const n=gas||near?(low?5:10):1
      const weight=Math.min(1,trail[i+4]/570000)
      for(let k=0;k<n;k++){
        const u=k/n,phase=i*1.13+k*5.2+life*.25
        const d=near?1+life*(2.95+u*1.48):1+life*2
        const a=gas||near?.63:.072
        const dx=trail[i+1]*.01,dy=trail[i+2]*.01
        const v=i+6<trail.length&&trail[i+10]>0?u:0
        point.set(dx+((trail[i+7]??0)*.01-dx)*v,rise+((trail[i+9]??0)*.01-rise)*v,-dy-((trail[i+8]??0)*.01-dy)*v)
        point.add(model.furniture.position).addScaledVector(wind,life*.59)
        point.x+=Math.cos(phase)*d
        point.z+=Math.sin(phase)*d
        point.y+=near?d*.64+u*1.9:Math.sin(phase*2)*d*.33
        const rad=(near?4:3.4)+d*.87+2*u
        const alpha=a*weight*Math.exp(-life/(near?6:2))*Math.min(1,life*5)
        steam.add(point,rad,phase*.37,(i+k)%16,.76+u*.14,.63+u*.16,.46+u*.26,alpha)
      }
    }
    flame.end();steam.end()
  }
  return {group,update}
}
