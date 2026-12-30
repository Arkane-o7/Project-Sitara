import {Quaternion,Vector3} from 'three/webgpu'
import type {State} from './vehicle'
import {isBurning,waitingForCore} from './vehicle'
import {$,button,text} from './elements'

const rad=Math.PI/180
const degrees=(x:number)=>Math.round(x)+'°'
const bearing=(x:number)=>String(Math.round(x)%360).padStart(3,'0')+'°'
export const orbit=(s:State)=>s.period>0&&s.periapsis>=150000
export const stageDue=(s:State)=>!s.automatic&&(s.solids>0?!s.solidFuel:!s.fuel[s.active]&&s.active+1<s.fuel.length)
export const hand=(s:State)=>s.phase==='flying'&&!s.assisted&&!s.capsule&&!s.twins&&!s.planet&&!s.journey&&
  (!s.lab||s.lab.mode==='inside')&&!isBurning(s)
export const turnDue=(s:State)=>hand(s)&&!orbit(s)&&!stageDue(s)&&!!(s.solidFuel||s.fuel[s.active]&&s.lever&&!waitingForCore(s))

// View down body +Z, +Y at the top of the dial. The spherical grid is
// orthographic. Roll follows the entire quaternion even at vertical launch.
function paint(ctx:CanvasRenderingContext2D,s:State,orbital:boolean){
  const [w,x,y,z]=s.q
  const back=new Quaternion(x,y,z,w).normalize().conjugate()
  if(s.parts){
    const mount=new Quaternion().setFromAxisAngle(new Vector3(0,0,1),s.railYaw-Math.PI/2)
    back.premultiply(mount)
  }
  const u=new Vector3(...s.r).normalize()
  const e=new Vector3(-u.y,u.x,0).normalize()
  const n=new Vector3().crossVectors(u,e)
  for(const v of [u,e,n])v.applyQuaternion(back)
  const R=86,k=Math.max(-1,Math.min(1,u.z)),r=Math.hypot(u.x,u.y)
  const c=ctx
  c.setTransform(c.canvas.width/220,0,0,c.canvas.height/220,c.canvas.width/2,c.canvas.height/2)
  c.clearRect(-110,-110,220,220)
  c.lineJoin='round'
  c.lineCap='round'
  c.textAlign='center'
  c.textBaseline='middle'
  function disc(radius:number,fill:string){
    c.beginPath()
    c.arc(0,0,radius,0,2*Math.PI)
    c.fillStyle=fill
    c.fill()
  }
  function stroke(col:string,width=1){
    c.strokeStyle=col
    c.lineWidth=width
    c.stroke()
  }
  function leg(x:number,y:number,X:number,Y:number){
    c.beginPath()
    c.moveTo(x,y)
    c.lineTo(X,Y)
  }
  function label(str:string,x:number,y:number,col:string){
    c.lineWidth=2.6
    c.strokeStyle='#0a1a2daa'
    c.strokeText(str,x,y)
    c.fillStyle=col
    c.fillText(str,x,y)
  }
  if(s.parts){
    const rim=c.createLinearGradient(0,-108,0,108)
    rim.addColorStop(0,'#a7b8c3')
    rim.addColorStop(.24,'#3d5365')
    rim.addColorStop(.63,'#263849')
    rim.addColorStop(.9,'#567184')
    rim.addColorStop(1,'#1b2d3c')
    c.beginPath()
    c.arc(0,0,109,0,Math.PI*2)
    c.fillStyle=rim
    c.fill()
  }
  disc(s.parts?103:107,'#07101def')
  stroke('#f1fcff80',1)
  c.save()
  disc(R,'#1c6595')
  c.clip()
  c.save()
  c.rotate(Math.atan2(-u.x,u.y))
  function parallel(lat:number){
    const a=lat*rad,A=Math.cos(a),B=Math.sin(a)
    const t=r*A>1e-8?Math.acos(Math.max(-1,Math.min(1,-k*B/(r*A)))):k*B>0?Math.PI:0
    c.beginPath()
    for(let j=0;j<=64;j++){
      const h=t*(j/32-1)
      c.lineTo(R*Math.sin(h)*A,R*(k*A*Math.cos(h)-r*B))
    }
  }
  // At the pole the horizon coincides with the rim.
  if(r<1e-8){
    if(k<0)disc(R,'#92512e')
  }else{
    parallel(0)
    c.arc(0,0,R,0,Math.PI)
    c.fillStyle='#92512e'
    c.fill()
  }
  for(let a=-75;a<=75;a+=15){
    if(a===0||Math.cos((s.pitch-a)*rad)<=0)continue
    parallel(a)
    stroke(a%30?'#d5edff50':'#eefaffaa',a%30?.8:1.25)
    if(s.parts&&a&&a%30===0&&Math.abs(a-s.pitch)<56){
      c.font='600 9.5px system-ui'
      const cy=-R*Math.sin((a-s.pitch)*rad)
      if(Math.abs(cy)<64)label(String(a),31,cy,'#f3fbff')
    }
  }
  c.restore()
  // The longitude lines and compass letters rotate with the rocket.
  const p=new Vector3()
  const direction=(heading:number,pitch:number)=>{
    const h=heading*rad,a=pitch*rad
    return p.copy(e).multiplyScalar(Math.sin(h)*Math.cos(a))
      .addScaledVector(n,Math.cos(h)*Math.cos(a)).addScaledVector(u,Math.sin(a))
  }
  c.font='bold 13px system-ui'
  for(let j=0;j<8;j++){
    c.beginPath()
    let draw=false
    for(let i=-88;i<=88;i+=4){
      const v=direction(j*45,i)
      if(v.z<=0){draw=false;continue}
      if(draw)c.lineTo(-v.x*R,-v.y*R)
      else c.moveTo(-v.x*R,-v.y*R)
      draw=true
    }
    stroke(j%2?'#ffffff30':'#ffffff63')
    if(j%2)continue
    const v=direction(j*45,s.pitch>45?34:s.pitch< -45?-34:9)
    if(v.z>.38)label('NESW'[j/2],-v.x*R,-v.y*R,j===0?'#ffe4b0':'white')
  }
  c.save()
  c.rotate(Math.atan2(-u.x,u.y))
  if(r>=1e-8){parallel(0);stroke('#fff8e0',2.4)}
  c.restore()
  const shade=c.createRadialGradient(-14,-28,12,0,0,R)
  shade.addColorStop(0,'#c0f2ff19')
  shade.addColorStop(.75,'#0614260c')
  shade.addColorStop(1,'#00081596')
  c.fillStyle=shade
  c.fillRect(-R,-R,R*2,R*2)
  c.restore()
  for(let a=0;a<360;a+=10){
    const h=Math.sin(a*rad),v=Math.cos(a*rad)
    const outer=a%30?94:100
    leg(h*90,v*90,h*outer,v*outer)
    stroke(a%30?'#c1d9e88c':'#e4f4ff',a%30?1:2)
  }
  function marker(v:Vector3,aim:boolean,reverse=false){
    const color=reverse?'#ff9783':aim?'#ffb040':'#71ffdb'
    const d=Math.hypot(v.x,v.y),edge=v.z<=0
    c.save()
    const a=edge?R-5:Math.min(R-5,d*R)
    c.rotate(Math.atan2(-v.x,v.y))
    c.translate(0,-a)
    c.beginPath()
    if(edge){
      c.moveTo(-5,5);c.lineTo(0,-5);c.lineTo(5,5)
    }else if(reverse){
      c.arc(0,0,7,0,2*Math.PI)
      c.moveTo(-8,-8);c.lineTo(8,8);c.moveTo(8,-8);c.lineTo(-8,8)
    }else if(aim){
      c.moveTo(0,-11);c.lineTo(11,0);c.lineTo(0,11);c.lineTo(-11,0);c.closePath()
    }else{
      c.arc(0,0,7,0,2*Math.PI)
      c.moveTo(0,-7);c.lineTo(0,-14)
      c.moveTo(7,0);c.lineTo(14,0);c.moveTo(-7,0);c.lineTo(-14,0)
    }
    stroke('#031422',5)
    stroke(color,2.8)
    c.restore()
  }
  if(orbital||s.speed>1){
    const v=new Vector3(...(orbital?s.v:s.surface)).normalize().applyQuaternion(back)
    if(s.parts&&v.z<0)marker(v.clone().negate(),false,true)
    marker(v,false)
  }
  if(!s.stick)marker(direction(s.heading,s.target),true)
  else if(s.stick.mode&&s.stick.error>1)marker(new Vector3(...s.stick.target).applyQuaternion(back),true)
  c.beginPath()
  c.moveTo(-31,0);c.lineTo(-14,0);c.lineTo(-9,6)
  c.moveTo(31,0);c.lineTo(14,0);c.lineTo(9,6)
  stroke('#081421',6)
  stroke('white',3)
  disc(3,'white')
  stroke('#071627',1.4)
}

export function instruments(){
  const ball=$<HTMLCanvasElement>('#ball')
  const lesson=$('#lesson')
  const ctx=ball.getContext('2d')
  let last:State|undefined,lastFrame=false
  return (s:State,active:boolean,orbital=s.height>=100000)=>{
    const due=active&&turnDue(s)
    const cut=active&&hand(s)&&orbit(s)&&!!s.lever
    lesson.hidden=!due&&!cut
    button('setCue').hidden=button('nextCue').hidden=!due
    button('cutEngine').hidden=!cut
    if(due){
      text('setCue','Aim '+degrees(s.cue))
      button('setCue').disabled=s.target===Math.round(s.cue)
    }
    ball.hidden=!active||!ctx
    if(!active)return
    const heading=Math.abs(s.pitch)>89.5?'—':bearing(s.yaw)
    const nose=degrees(s.pitch)+' '+heading
    const aim=degrees(s.target)+' '+bearing(s.heading)
    text('actualDir',nose)
    text('aimDir',s.stick?(s.stick.mode<2?'—':aim):aim)
    const mode=orbital?'orbital':'surface'
    const summary='Nose pitch and heading '+nose+'. Command '+aim+'. Mint ring shows '+mode+' velocity.'
    $('#angles').title=ball.title=summary
    ball.setAttribute('aria-label',summary)
    if(ctx&&(last!==s||lastFrame!==orbital))paint(ctx,s,orbital)
    last=s
    lastFrame=orbital
  }
}
