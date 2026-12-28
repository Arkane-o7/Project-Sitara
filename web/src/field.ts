import * as T from 'three/webgpu'
import {local,type Part} from './assembly'
import type {Frame} from './coordinates'
import type {Survey,Command} from './pilot'
import './field.css'

type XY=[number,number]
const finished=(s:Survey,n:number)=>!!(s.logged&(1<<(n-1)))

export function nextPoint(s:Survey){
  for(let i=1;i<=s.stops.length;i++){
    const n=(s.station-1+i)%s.stops.length+1
    if(!finished(s,n))return n
  }
  return s.station%s.stops.length+1
}

export function surveyCard(s:Survey):[string,string,string,Command]{
  const atMark=s.gap<=1.2
  const done=finished(s,s.station)
  const reading=(s.recorded??s.plan).toFixed(2)+' m horizontal'
  return ['0'+s.station+' / '+s.name,
    atMark?reading+(done?' · Logged':s.heading>=0?' · Stop to log':' · Estimate'):
      s.gap.toFixed(1)+' m to point '+s.station+' · Walk or jump',
    atMark&&!done?'Log range · F':'Next point · F',atMark&&!done?'use':'field']
}

export function centreSurvey(s:Survey){
  const [x,y,z]=s.feet
  const [u,v,h]=s.target
  // Face the target on arrival. Keep the horizon in view above the lip.
  return {yaw:-Math.atan2(u-x,v-y),tilt:T.MathUtils.clamp(Math.atan2(h-z-1.64,s.plan)+.14,-.5,.35)}
}

// Yaw is in the local walk frame. The two pads share the same parent.
// Recover the actual rail direction from the moving tower's parking socket.
export function surveyFrame(s:Survey,frame:Frame,c:T.PerspectiveCamera,parts:Map<string,Part>){
  const observer=local(s.feet)
  const up=new T.Vector3(0,1,0)
  const ahead=new T.Vector3(0,0,-1)
  if(s.at>=4){
    const origin=local(parts.get('FLP.Trench')!.pivot_enu)
    const end=local(parts.get('FLP.MST')!.sockets.Park)
    up.copy(origin);up.y+=6378136.6+7;up.normalize()
    const right=end.sub(origin).projectOnPlane(up).normalize()
    ahead.crossVectors(up,right).normalize()
    const [x,y,h]=s.feet
    observer.copy(origin).addScaledVector(right,x).addScaledVector(ahead,y).addScaledVector(up,h)
  }
  c.position.copy(frame.padPoint(observer.addScaledVector(up,1.64)))
  c.up.copy(up).applyQuaternion(frame.rail)
  c.fov=c.aspect<.8?82:66
  c.near=.035
  return ahead.applyQuaternion(frame.rail).add(c.position)
}

const byId=(id:string)=>document.getElementById(id)!
function shape(tag:string,a:Record<string,string|number>){
  const el=document.createElementNS('http://www.w3.org/2000/svg',tag)
  for(const [key,value] of Object.entries(a))el.setAttribute(key,String(value))
  return el
}
export function surveyPlan(select:HTMLSelectElement){
  const area=byId('fieldGround'),marks=byId('fieldPoints'),arrow=byId('fieldPerson')
  const ray=byId('fieldRay'),pad=byId('fieldPad'),progress=byId('fieldProgress')
  let fingerprint='',position=''
  let xy:(x:number,y:number)=>XY
  const number=(x:number)=>x.toFixed(2)
  return (s:Survey,yaw:number)=>{
    const first=s.at>=4
    const key=[first,s.logged,s.station].join('/')
    if(key!==fingerprint){
      fingerprint=key;position=''
      pad.textContent=first?'First Pad':'Second Pad'
      progress.textContent=s.stops.filter((_,i)=>finished(s,i+1)).length+' / '+s.stops.length+' logged'
      if(!select.options.length){
        const move=new Option('Go to point','0')
        move.disabled=true
        select.add(move)
        for(const [i,stop] of s.stops.entries()){
          if(i===0||i===3){
            const group=document.createElement('optgroup')
            group.label=i?'First Pad':'Second Pad'
            select.append(group)
          }
          select.lastElementChild!.append(new Option((i+1)+' · '+stop.name,String(i+1)))
        }
      }
      const lo=Math.min(...s.areas.map(a=>a[0])),hi=Math.max(...s.areas.map(a=>a[2]))
      const front=Math.min(...s.areas.map(a=>a[1])),back=Math.max(...s.areas.map(a=>a[3]))
      const scale=Math.min(190/(hi-lo),88/(back-front))
      xy=(x,y)=>[104+(x-(lo+hi)/2)*scale,53-(y-(front+back)/2)*scale]
      area.replaceChildren();marks.replaceChildren()
      for(const [x,y,X,Y] of s.areas){
        const [a,b]=xy(x,Y)
        area.append(shape('rect',{x:a,y:b,width:(X-x)*scale,height:(Y-y)*scale,fill:'#32566d'}))
      }
      for(const [i,stop] of s.stops.entries()){
        if((i>=3)!==first)continue
        const [u,v]=xy(stop.stand[0],stop.stand[1])
        const [a,b]=xy(stop.target[0],stop.target[1])
        const ink=finished(s,i+1)?'#64dfad':'#ffd094'
        marks.append(shape('circle',{cx:u,cy:v,r:8,fill:'#071422',stroke:ink,'stroke-width':1.2}),
          shape('path',{d:'M'+(a-3)+' '+b+'h6m-3 -3v6',stroke:ink,'stroke-width':1.5}))
        const label=shape('text',{x:u+(first?0:14),y:v+(first?18:4),fill:ink,'text-anchor':'middle'})
        label.textContent=String(i+1)
        if(first&&v>82)label.setAttribute('y',String(v-13))
        marks.append(label)
      }
    }
    const target=s.gap<.05?String(s.station):'0'
    if(select.value!==target)select.value=target
    const [x,y]=xy(s.feet[0],s.feet[1]),r=-yaw*180/Math.PI
    const point=number(x)+' '+number(y)
    const transform='translate('+point+') rotate('+number(r)+')'
    if(position!==transform){
      position=transform
      arrow.setAttribute('transform',transform)
      ray.setAttribute('d','M'+point+'L'+xy(s.target[0],s.target[1]).map(number).join(' '))
    }
  }
}
