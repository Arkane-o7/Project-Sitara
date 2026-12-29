import {fields} from '../../missions/gaganyaan/mission.json'
import type {Pilot,Snapshot,V3} from './pilot'
import {selector as $} from './platform'
import {flightDirection} from './flight-direction'
import './navigation.css'

const R=80
const rad=Math.PI/180
const bands=[-75,-60,-45,-30,-15,15,30,45,60,75].map(a=>[Math.sin(a*rad),Math.cos(a*rad)])
const xy=(x:number,y:number)=>x.toFixed(3)+' '+y.toFixed(3)
const rotate=(x:number,y:number)=>'rotate('+(Math.atan2(x,y)/rad).toFixed(3)+')'
const move=(x:number,y:number)=>'translate('+xy(x,y)+')'
const graduations=Array.from({length:72},(_,i)=>{
  const a=i*5*rad,x=Math.sin(a),y=-Math.cos(a),start=i%6?i%3?91:88:84
  return 'M'+xy(x*start,y*start)+'L'+xy(x*94,y*94)
}).join('')

// The visible part of a parallel on a sphere is an elliptic arc.
// With the local zenith at the top of the dial, a point is visible if
// sin(elevation)*sin(latitude) + cos(elevation)*cos(latitude)*cos(t) >= 0.
function graticule(s:number,h:number){
  let path=''
  for(const [sl,cl] of bands){
    const along=s*sl,span=h*cl
    if(along<=-span)continue
    const x=R*cl,cy=-R*h*sl,ry=x*s
    if(along>=span){
      const arc='A'+xy(x,Math.abs(ry))+' 0 1 1 '
      path+='M'+xy(-x,cy)+arc+xy(x,cy)+arc+xy(-x,cy)
    }else{
      const t=-along/span,ex=x*Math.sqrt(Math.max(0,1-t*t)),ey=cy+ry*t
      path+='M'+xy(-ex,ey)+'A'+xy(x,Math.abs(ry))+' 0 '+(t<0?1:0)+' '+(s>0?0:1)+' '+xy(ex,ey)
    }
  }
  return path
}

// Great circles through the cardinal points also rotate with actual roll.
// Orthographic projection clips each to a single half ellipse.
function meridian(node:Element,normal:V3){
  const [x,y,z]=normal
  node.setAttribute('transform',rotate(x,y))
  node.setAttribute('d','M-80 0A80 '+(R*Math.abs(z)).toFixed(3)+' 0 0 '+(z>0?0:1)+' 80 0')
}

export const navMarkup=`
  <div id="readPage3" hidden>
    <button id="navFrame" aria-label="Inertial velocity" aria-describedby="navValues" aria-pressed="false" aria-keyshortcuts="8" title="Switch surface or inertial velocity · 8">
      <svg id="navBall" viewBox="-100 -100 200 200" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id="navSky" x2="0" y2="100%">
            <stop stop-color="#123456"/><stop offset=".73" stop-color="#23638a"/><stop offset="1" stop-color="#4697af"/>
          </linearGradient>
          <linearGradient id="navGround" x2="0" y2="100%">
            <stop stop-color="#aa6337"/><stop offset="1" stop-color="#482b29"/>
          </linearGradient>
          <radialGradient id="navGlass" fx=".34" fy=".21">
            <stop stop-color="#e4fbff" stop-opacity=".12"/><stop offset=".78" stop-color="#071320" stop-opacity="0"/>
            <stop offset="1" stop-color="#020817" stop-opacity=".57"/>
          </radialGradient>
        </defs>
        <circle r="98" fill="#040d17" stroke="#5e7d90" stroke-width="1"/>
        <path d="${graduations}" stroke="#a9c8d9" stroke-width="1.6"/>
        <g id="navLevel">
          <circle r="80" fill="url(#navSky)"/>
          <path id="navSoil" fill="url(#navGround)"/>
          <path id="navRings" stroke="#d6f7ff" stroke-opacity=".44" stroke-width=".95" fill="none"/>
          <path id="navHorizon" stroke="#fff4df" stroke-width="2.5" fill="none"/>
          <path d="M-5 -84L0 -94 5 -84Z" fill="#fff8cf"/>
        </g>
        <g id="navLines" stroke="#dbf1ff" stroke-opacity=".4" stroke-width="1.1" fill="none">
          <path/><path/>
        </g>
        <circle r="80" fill="url(#navGlass)" stroke="#a3c7df" stroke-width=".8"/>
        <g id="navNorth">
          <circle r="10" fill="#071829" stroke="#a6cad9"/>
          <text y="4.5" text-anchor="middle" fill="white" font-size="13" font-weight="bold">N</text>
        </g>
        <path d="M-32 0H-15L-7 7M32 0H15L7 7" stroke="#081727" stroke-width="8" fill="none"/>
        <path d="M-32 0H-15L-7 7M32 0H15L7 7" stroke="#ffbe66" stroke-width="4.5" fill="none"/>
        <circle r="2.7" fill="#fff7d2" stroke="#101a24" stroke-width="1.1"/>
        <g id="navMarker" fill="none" stroke-linecap="round">
          <path d="M-17 0H-9M17 0H9M0-9V-15M-9 0a9 9 0 1 0 18 0a9 9 0 1 0-18 0" stroke="#01191e" stroke-width="5"/>
          <path d="M-17 0H-9M17 0H9M0-9V-15M-9 0a9 9 0 1 0 18 0a9 9 0 1 0-18 0" stroke="#76ffde" stroke-width="2.7"/>
        </g>
      </svg>
      <span id="navValues" class="navData">
        <span class="navSpeedLine"><span id="navReference">Surface</span><span><b id="navSpeed"></b> m/s</span></span>
        <span><span>Nose</span><span><b id="navElevation"></b>°</span></span>
        <span><span>Heading</span><span><b id="navBearing"></b><i>°</i></span></span>
        <span><span id="navPath">Offset</span><span><b id="navOffset"></b><i>°</i></span></span>
      </span>
    </button>
  </div>`

export function navigation(pilot:Pilot,canvas:HTMLCanvasElement){
  const button=$<HTMLButtonElement>('#navFrame'),speed=$('#navSpeed'),heading=$('#navBearing')
  const elevation=$('#navElevation'),offset=$('#navOffset'),label=$('#navReference'),path=$('#navPath')
  const level=$('#navLevel'),soil=$('#navSoil'),arc=$('#navHorizon'),rings=$('#navRings')
  const marker=$('#navMarker'),north=$('#navNorth'),lines=$('#navLines')
  const write=(node:HTMLElement,text:string)=>{if(node.textContent!==text)node.textContent=text}
  const decimal=(v:number|null)=>v===null?'—':(Math.abs(v)<.05?0:v).toFixed(1).replace('-','−')
  let inertial=false,prior:Snapshot|undefined
  function update(f:Snapshot){
    if(f===prior)return
    prior=f
    const d=flightDirection(f,fields.heading.value,inertial)
    const [x,y,s]=d.up,h=Math.hypot(x,y)
    const horizon='M-80 0A80 '+(R*Math.abs(s)).toFixed(3)+' 0 0 '+(s>0?0:1)+' 80 0'
    level.setAttribute('transform',h<.005?'rotate(0)':rotate(x,y))
    level.lastElementChild!.setAttribute('visibility',h<.005?'hidden':'visible')
    arc.setAttribute('d',h<.005?'':horizon)
    soil.setAttribute('d',h<.005&&s>0?'':horizon+'A80 80 0 0 1 -80 0Z')
    rings.setAttribute('d',graticule(s,h))
    const n=d.north
    north.style.display=n&&Math.hypot(n[0],n[1])>.04?'':'none'
    lines.style.display=n?'':'none'
    if(n){
      // North × radial is east. The display axes form a left-handed triple.
      const east:V3=[y*n[2]-s*n[1],s*n[0]-x*n[2],x*n[1]-y*n[0]]
      const k=89/Math.max(.01,Math.hypot(n[0],n[1]))
      north.setAttribute('transform',move(k*n[0],-k*n[1]))
      meridian(lines.children[0],n)
      meridian(lines.children[1],east)
    }
    const v=d.path
    // Tangential velocity on a vertical launch pad can project a few
    // ulps either side of the rim. A true stern vector has no azimuth.
    const rear=v!==null&&v[2]<-1e-8
    marker.style.display=v&&(!rear||Math.hypot(v[0],v[1])>.0001)?'':'none'
    if(v){
      const k=rear?80/Math.max(.0001,Math.hypot(v[0],v[1])):R
      marker.setAttribute('transform',move(v[0]*k,-v[1]*k))
      marker.setAttribute('stroke-dasharray',rear?'4 5':'none')
    }
    write(speed,decimal(d.speed))
    write(label,inertial?'Inertial':'Surface')
    write(heading,decimal(d.bearing!==null&&d.bearing>=359.95?0:d.bearing))
    write(elevation,decimal(d.elevation))
    write(offset,decimal(d.offset))
    write(path,rear?'Aft':'Offset')
    heading.nextElementSibling!.toggleAttribute('hidden',d.bearing===null)
    offset.nextElementSibling!.toggleAttribute('hidden',!v)
    button.setAttribute('aria-pressed',String(inertial))
  }
  function toggle(focus=true){
    inertial=!inertial
    prior=undefined
    update(pilot.state)
    if(focus)canvas.focus({preventScroll:true})
  }
  button.onclick=e=>toggle(e.detail!==0)
  return {update,toggle,reset(){inertial=false;prior=undefined}}
}
