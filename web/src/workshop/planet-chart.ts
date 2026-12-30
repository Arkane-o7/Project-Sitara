import * as T from 'three/webgpu'
import type {V3} from '../pilot'
import {conic} from './conic'
import type {PlanetRoute,State} from './vehicle'

// A Sun-centred chart for the departure and cruise. At the destination
// switch to instantaneous Mars-centred conics, including the burn preview.
// Markers and labels stay readable while positions remain to scale.
const AU=149597870700
const difference=(a:V3,b:V3):V3=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const sum=(a:V3,b:V3):V3=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]]
const radial=(s:State)=>difference(s.r,s.planet!.mars)
const solar=(v:V3)=>new T.Vector3(...v).divideScalar(AU)
const loc=(s:State)=>conic({...s.planet!,r:radial(s),v:difference(s.v,s.planet!.velocity)})
const zero=new T.Vector3()
export function planetChart(){
  const scene=new T.Scene()
  const eye=new T.PerspectiveCamera(37)
  const labels=document.createElement('div')
  labels.className='courseLabels planetLabels'
  labels.setAttribute('aria-hidden','true')
  document.body.append(labels)
  const item=(color:number,name:string)=>{
    const mesh=new T.Mesh(new T.SphereGeometry(1,14,8),new T.MeshBasicMaterial({color,toneMapped:false}))
    scene.add(mesh)
    const text=document.createElement('span')
    text.textContent=name
    text.style.color='#'+color.toString(16).padStart(6,'0')
    labels.append(text)
    return {mesh,text}
  }
  const home=item(0x87cfff,'Earth'),red=item(0xf4916e,'Mars'),ship=item(0xffffff,'Probe'),sun=item(0xffce87,'Sun')
  const destination=item(0xa7f5d1,'Mars at pass'),burn=item(0x95efc6,'Cutoff')
  const low=item(0xffcc84,'Low'),high=item(0x83cbff,'High')
  const all=[home,red,ship,sun,destination,burn,low,high]
  function curve(color:number,opacity:number,dash=false){
    const geometry=new T.BufferGeometry()
    const points=new T.BufferAttribute(new Float32Array(3*362),3)
    geometry.setAttribute('position',points)
    const material=new T.LineBasicMaterial({color,transparent:opacity<1,opacity,toneMapped:false})
    const line=dash?new T.LineSegments(geometry,material):new T.Line(geometry,material)
    line.frustumCulled=false
    scene.add(line)
    return {line,plot(path:V3[],transform:(p:V3)=>T.Vector3){
      let n=0
      for(const p of path){
        const v=transform(p)
        points.setXYZ(n++,v.x,v.y,v.z)
      }
      geometry.setDrawRange(0,dash?n-n%2:n)
      points.needsUpdate=true
      line.visible=true
    }}
  }
  const earthArc=curve(0x74bafa,.59),marsArc=curve(0xef8262,.68),course=curve(0x9feaca,1)
  const trajectory=curve(0xffcb85,1),next=curve(0x8deed1,1,true)
  let report:object|undefined
  function hide(){
    report=undefined
    labels.hidden=true
  }
  hide()
  function aim(s:State,path:PlanetRoute|undefined,preview:State|undefined,sidebar:HTMLElement|undefined,
    frame:T.Quaternion,azimuth:number,elevation:number,zoom:number,width:number,height:number){
    const m=s.planet
    const arrival=!!m&&(m.distance<1e8||m.captured||!path)
    for(const obj of all){obj.mesh.visible=false;obj.text.hidden=true}
    for(const obj of [earthArc,marsArc,course,trajectory,next])obj.line.visible=false
    labels.hidden=false
    let size=1,centre=zero,normal=new T.Vector3(),right=new T.Vector3()
    const show=(target:typeof home,where:T.Vector3)=>{
      target.mesh.visible=true
      target.mesh.position.copy(where)
    }
    if(m&&arrival){
      const draw=(p:V3)=>new T.Vector3(...p).divideScalar(m.radius).applyQuaternion(frame)
      const orbit=loc(s)
      const plan=preview?.planet?loc(preview):undefined
      trajectory.plot(orbit.points,draw)
      show(ship,draw(radial(s)))
      if(plan&&preview){
        next.plot(plan.points,draw)
        show(burn,draw(radial(preview)))
      }
      const target=plan??orbit
      normal.copy(draw(orbit.normal)).normalize()
      right.copy(draw(target.peri??radial(s))).normalize()
      if(target.peri&&Math.hypot(...target.peri)>m.radius)show(low,draw(target.peri))
      if(target.apo&&Math.hypot(...target.apo)<500e6){
        const v=draw(target.apo)
        show(high,v)
        centre=v.clone().add(target.peri?draw(target.peri):zero).multiplyScalar(.5)
        size=v.distanceTo(centre)+.52
      }else size=Math.max(1.7,ship.mesh.position.length()*1.6)
    }else if(path){
      const points=path.points.map(solar)
      const a=solar(path.earth),b=solar(path.mars)
      right.subVectors(b,a).normalize()
      normal.crossVectors(a,points[Math.floor(points.length/2)]).normalize()
      const facing=new T.Vector3().crossVectors(normal,right).normalize()
      if(points[Math.floor(points.length/2)].dot(facing)<0)normal.negate()
      size=1.82
      course.plot(path.points,solar)
      earthArc.plot(path.earthTrack,solar)
      marsArc.plot(path.marsTrack,solar)
      show(home,m?solar(m.earth):a)
      show(red,solar(m?sum(m.earth,m.mars):path.marsTrack[0]))
      show(ship,m?solar(m.solarPosition):points[0])
      show(sun,zero)
      show(destination,b)
      if(!m)home.text.textContent='Earth at release'
      else home.text.textContent='Earth'
    }
    const box=sidebar?.getBoundingClientRect()
    const below=box&&box.width>width*.64
    const narrow=width<=730&&height>500
    const left=box||narrow?0:height<=500?Math.round(width*.29)+10:width<=1050?220:266
    const top=box?0:narrow?190:height<=500?48:74
    const bottom=box?(below?box.top:height):height-(height<=500?61:narrow?115:99)
    const edge=box&&!below?box.left:width
    const room=Math.max(60,Math.min(bottom-top,edge-left))
    const centerX=(edge+left)*.5,centerY=(top+bottom)*.5
    eye.aspect=width/height
    eye.clearViewOffset()
    const extent=size*1.134*zoom
    const distance=extent*height/room/Math.tan(eye.fov*Math.PI/360)
    const above=new T.Vector3().crossVectors(normal,right).normalize()
    const direction=normal.clone().applyAxisAngle(above,azimuth).applyAxisAngle(right,elevation)
    eye.position.copy(centre).addScaledVector(direction,distance)
    eye.up.copy(above)
    eye.near=Math.max(.0001,distance*.0003)
    eye.far=Math.max(300,distance*3)
    eye.lookAt(centre)
    eye.setViewOffset(width,height,width/2-centerX,height/2-centerY,width,height)
    eye.updateProjectionMatrix()
    eye.updateMatrixWorld()
    const placed:T.Vector2[]=[]
    const places:Record<string,number[]>={}
    for(const point of [destination,home,ship,red,sun,burn,low,high]){
      const {mesh,text}=point
      if(!mesh.visible)continue
      const radius=point===sun?7:point===ship?4:4.5
      mesh.scale.setScalar(radius*2*extent/room)
      const p=mesh.position.clone().project(eye)
      const x=(1+p.x)*width*.5,y=(1-p.y)*height*.5
      places[text.textContent!]=[x,y]
      const pos=new T.Vector2(x,y)
      if(x>edge-18||x<left+18||y<top||y>bottom-23||p.z<0||p.z>1||
        placed.some(t=>Math.abs(t.x-x)<(width<705?63:89)&&Math.abs(t.y-y)<34))continue
      placed.push(pos)
      text.hidden=false
      text.style.left=x+'px'
      text.style.top=y+'px'
    }
    report={arrival,places}
    return {arrival,eye}
  }
  return {aim,scene,hide,stats:()=>report}
}
