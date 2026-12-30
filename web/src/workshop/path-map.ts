import * as T from 'three/webgpu'
import type {V3} from '../pilot'
import type {State} from './vehicle'
import type {conic} from './conic'
import './path-map.css'

type Coast=ReturnType<typeof conic>
type Projection=(v:V3)=>T.Vector3
type Point={x:number,y:number}
type Rect={x:number,y:number,w:number,h:number}

// Only the desktop flight instruments request this lens. The angular extent
// of a launch can be a fraction of one degree. Fit that real arc above the
// real horizon without exaggerating the height relative to the range.
export function fitCoast(camera:T.PerspectiveCamera,orbit:Coast,project:Projection,zoom:number,
    azimuth:number,elevation:number,width:number,height:number){
  const origin=project(orbit.points[0]),end=project(orbit.surface!)
  const radial=origin.clone().add(end).normalize()
  const normal=project(orbit.normal).normalize()
  const along=normal.clone().cross(radial).normalize()
  let left=0,right=0,top=1,bottom=1
  for(const p of orbit.points){
    const q=project(p),x=along.dot(q),y=radial.dot(q)
    left=Math.min(left,x);right=Math.max(right,x)
    top=Math.max(top,y);bottom=Math.min(bottom,y)
  }
  const centre=radial.clone().multiplyScalar(Math.max(1,(top+bottom)*.5))
    .addScaledVector(along,(left+right)*.5)
  const eye=normal.clone().negate().applyAxisAngle(radial,azimuth)
  const tilt=T.MathUtils.clamp(elevation,.035,1.35)
  eye.multiplyScalar(Math.cos(tilt)).addScaledVector(radial,Math.sin(tilt))
  const distance=Math.max(.003,(right-left)/(.39*width/height),(top-bottom)/.245)*zoom
  camera.position.copy(centre).addScaledVector(eye,distance)
  camera.up.copy(radial)
  camera.lookAt(centre)
  camera.setViewOffset(width,height,0,height*.073,width,height)
  camera.near=Math.max(.000001,Math.min(.025,distance*.02))
  camera.far=Math.max(6,2*distance)
  return distance
}

const NS='http://www.w3.org/2000/svg'
const pretty=(m:number)=>m<1000?Math.round(m)+' m':(m/1000).toFixed(m<100000?1:0)+' km'
const collide=(a:Rect,b:Rect)=>a.x<b.x+b.w+5&&b.x<a.x+a.w+5&&a.y<b.y+b.h+5&&b.y<a.y+a.h+5

// Annotations stay in the interface. Clean photography and the 3D chart
// used by trajectory planning and recordings retain their own linework.
export function pathMap(root:HTMLElement,switchLens:(close:boolean)=>void){
  const glass=document.createElement('div')
  glass.id='coastMap'
  glass.hidden=true
  const ink=document.createElementNS(NS,'svg')
  ink.setAttribute('aria-hidden','true')
  const path=(kind:string)=>{
    const p=document.createElementNS(NS,'path')
    p.setAttribute('class',kind)
    ink.append(p)
    return p
  }
  const track=path('trail'),arc=path('coast')
  glass.append(ink)
  root.prepend(glass)
  const name=(key:string)=>{
    const dot=document.createElement('span'),label=document.createElement('div')
    label.className='mapName'
    label.dataset.name=key
    dot.className='mapPin '+key
    glass.append(label,dot)
    return {dot,label}
  }
  const rocket=name('rocket'),high=name('high'),low=name('low'),surface=name('surface')
  const box=document.createElement('div')
  box.id='pathKey'
  box.innerHTML=`<div role="group" aria-label="Map framing">
    <button id="pathClose" type="button">Flight path</button><button id="pathWorld" type="button">Globe</button>
    </div><div class="mapAlt"><span></span><span></span></div><div class="mapKey"><span>Flown</span><span>Coast</span></div>
    <p title="The surface marker is a crossing of the reference sphere in inertial space. Earth rotates during flight.">Coast excludes thrust and air drag.</p>`
  const [near,earth]=box.querySelectorAll('button')
  const altitudes=box.querySelector<HTMLElement>('.mapAlt')!
  const [apo,peri]=altitudes.querySelectorAll('span')
  altitudes.hidden=true
  near.onclick=()=>switchLens(true)
  earth.onclick=()=>switchLens(false)
  const set=(on:boolean)=>{
    if(glass.hidden===on)glass.hidden=box.hidden=!on
  }
  function show(camera:T.PerspectiveCamera,state:State,width:number,height:number,coast:Coast,
      close:boolean,project:Projection,history:T.BufferAttribute,count:number){
    const stack=root.querySelector('#readings')
    if(!stack)return
    if(box.parentElement!==stack)stack.querySelector('#moreData')?.before(box)
    set(true)
    const whole=!coast.surface
    if(near.parentElement!.hidden!==whole){
      near.parentElement!.hidden=whole
      altitudes.hidden=!whole
    }
    if(whole){
      const hi=state.period?'High '+pretty(state.apoapsis):'Escape'
      const lo='Low '+pretty(state.periapsis)
      if(apo.textContent!==hi)apo.textContent=hi
      if(peri.textContent!==lo)peri.textContent=lo
    }
    near.setAttribute('aria-pressed',String(close))
    earth.setAttribute('aria-pressed',String(!close))
    ink.setAttribute('viewBox','0 0 '+width+' '+height)
    const eye=camera.position
    const v=new T.Vector3()
    function screen(p:T.Vector3):Point|undefined{
      const dir=v.copy(p).sub(eye)
      // Occlude the back side, allowing for float32 sampled positions.
      const t=-eye.dot(dir)/dir.lengthSq()
      if(t>0&&t<1&&dir.multiplyScalar(t).add(eye).lengthSq()<.9999995)return
      const ndc=p.project(camera)
      if(ndc.z<0||ndc.z>1||Math.abs(ndc.x)>2||Math.abs(ndc.y)>2)return
      return {x:(ndc.x+1)*width/2,y:(1-ndc.y)*height/2}
    }
    function trace(n:number,read:(i:number)=>T.Vector3){
      let path='',next='M'
      for(let i=0;i<n;i++){
        const p=screen(read(i))
        if(!p){next='M';continue}
        path+=next+p.x.toFixed(1)+' '+p.y.toFixed(1)
        next='L'
      }
      return path
    }
    track.setAttribute('d',trace(count,i=>new T.Vector3().fromBufferAttribute(history,i)))
    arc.setAttribute('d',trace(coast.points.length,i=>project(coast.points[i])))
    const left=width*.016+Math.min(270,Math.max(214,width*.185))
    const foot=height-Math.min(234,Math.max(154,height*.225))-width*.016-50
    const taken:Rect[]=[
      {x:0,y:0,w:width,h:71},{x:0,y:0,w:left,h:height*.55},
      {x:width-345,y:0,w:345,h:148},{x:0,y:height-250,w:left,h:250},
      {x:width-left,y:height-270,w:left,h:270},{x:width*.5-195,y:foot,w:390,h:height-foot}
    ]
    const pins:Point[]=[]
    function place(pin:typeof rocket,r:V3|null,copy:string,side:number,above=false){
      const p=r&&screen(project(r))
      const {dot,label}=pin
      if(!p||p.x<8||p.y<8||p.x>width-8||p.y>height-8||
        pins.some(q=>Math.hypot(p.x-q.x,p.y-q.y)<28)){dot.hidden=label.hidden=true;return}
      pins.push(p)
      dot.style.transform='translate('+p.x+'px,'+p.y+'px)'
      dot.hidden=false
      if(label.textContent!==copy)label.textContent=copy
      const w=copy.length*7.5+30,h=32
      const preferred=side<0?-w-16:16,other=side>0?-w-16:16
      const choices=[[preferred,-16],[other,-16],[-w/2,16],[preferred,12],[other,12],[preferred,-48],[other,-48]]
      if(above)choices.unshift([-w/2,-48])
      else choices.splice(2,0,[-w/2,-48])
      for(const [dx,dy] of choices){
        const a={x:Math.round(p.x+dx),y:Math.round(p.y+dy),w,h}
        if(a.x<7||a.x+w>width-7||a.y<7||a.y+h>height-7||taken.some(rect=>collide(rect,a)))continue
        label.style.transform='translate('+a.x+'px,'+a.y+'px)'
        label.hidden=false
        taken.push(a)
        return
      }
      label.hidden=true
    }
    place(rocket,state.r,'You',close?-1:1)
    place(high,coast.highAhead?coast.apo:null,'High · '+pretty(state.apoapsis),1,true)
    place(low,state.periapsis>=0?coast.peri:null,'Low · '+pretty(state.periapsis),-1)
    place(surface,coast.surface,'Surface',1)
  }
  return {show,hide:()=>set(false)}
}
