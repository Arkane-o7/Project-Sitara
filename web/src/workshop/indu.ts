import * as T from 'three/webgpu'
import {batch,cells,ripples,texture} from './parts'
import type {State} from './vehicle'
import type {V3} from '../pilot'

// Original 1.90 × 1.90 × 1.166 m cabin, in metres. X43/49/50/51 give
// independent views of the four feet, inclined arrays, head and sensors.
// The smaller bus, thermal patterns and linkage dimensions are estimates.
const axis=new T.Vector3(0,1,0)
const gold=0xffb936,honey=0xe09a29,copper=0xad5623,silver=0xd8d9d6,white=0xf1eee8
const grey=0x84909e,black=0x1e222c,carbon=0x383b42,shadow=0x0b0c13
const signs=[-1,1],pi=Math.PI
const turn=(phi:number,elevation=0)=>new T.Quaternion().setFromEuler(new T.Euler(elevation,phi,0,'YXZ'))

export function indu(low:boolean){
  const root=new T.Group()
  root.name='Indu'
  const finish=(roughness:number,metalness:number,extra:T.MeshStandardMaterialParameters={})=>
    new T.MeshStandardMaterial({vertexColors:true,roughness,metalness,...extra})
  const metal=finish(.32,low?.25:.65),dark=finish(.48,.21),paint=finish(.59,.07)
  const foil=finish(.34,low?.24:.52,{normalMap:ripples(low),normalScale:new T.Vector2(.54,.77)})
  const panel=finish(.255,.23,{map:cells(low)})
  const optics=finish(.115,.43),body=batch(root,low),n=low?14:32
  const tag=texture(512,128,g=>{
    g.fillStyle='#e3e5dc';g.fillRect(0,0,512,128)
    g.fillStyle='#102942';g.font='bold 80px sans-serif';g.fillText('INDU',32,92)
    g.fillStyle='#a14a10';g.fillText('01',267,92)
    g.fillStyle='#e48337';g.fillRect(397,36,78,16)
    g.fillStyle='#198b65';g.fillRect(397,68,78,16)
  })
  const badge=finish(.44,.12,{map:tag})
  function insulation(p:V3,size:V3,c:number,q?:T.Quaternion){
    const dims=size.map(v=>Math.max(2,Math.ceil(v*(low?8:20)))) as V3
    const g=new T.BoxGeometry(...size,...dims)
    const pos=g.getAttribute('position')
    const r=.021
    const hi=new T.Vector3(...size).multiplyScalar(.5).addScalar(-r)
    const lo=hi.clone().negate(),a=new T.Vector3(),b=new T.Vector3()
    for(let i=0;i<pos.count;i++){
      a.fromBufferAttribute(pos,i)
      b.copy(a).clamp(lo,hi)
      const crease=Math.cos(37*a.x+25*a.z-42*a.y)*Math.sin(31*a.y+47*a.z+59*a.x)
      b.addScaledVector(a.sub(b).normalize(),r+.008*crease)
      pos.setXYZ(i,b.x,b.y,b.z)
    }
    g.computeVertexNormals()
    body.put(g,foil,c,p,q)
  }
  // Cut corners leave room for the leg hinges and attitude jets.
  const ring=new T.Shape()
  for(const [i,[x,z]] of [[.72,.95],[-.72,.95],[-.95,.72],[-.95,-.72],[-.72,-.95],[.72,-.95],[.95,-.72],[.95,.72]].entries()){
    if(i===0)ring.moveTo(x,z)
    else ring.lineTo(x,z)
  }
  ring.closePath()
  function octagon(y:number,h:number,tint:number,mat:T.Material){
    const g=new T.ExtrudeGeometry(ring,{depth:h,bevelThickness:.005,bevelSize:.005,bevelSegments:1})
    g.rotateX(-pi*.5)
    if(!g.index)g.setIndex(Array.from({length:g.getAttribute('position').count},(_,i)=>i))
    body.put(g,mat,tint,[0,y,0])
  }
  octagon(-.553,1.106,carbon,dark)
  octagon(-.583,.038,honey,metal)
  octagon(.545,.038,silver,metal)
  // Three slanted cell decks. The aft instrument bay is unobstructed.
  for(const [i,theta] of [pi,pi/2,-pi/2,0].entries()){
    const q=turn(theta)
    const p=(x:number,y:number,z:number):V3=>new T.Vector3(x,y,z).applyQuaternion(q).toArray()
    for(const side of signs){
      insulation(p(side*.356,0,.954),[.697,1.06,.068],i===3?honey:gold,q)
      body.tile(metal,grey,p(side*.698,0,.997),[.024,1.116,.028],q)
      for(const k of signs)body.tube(metal,silver,p(side*.672,k*.48,.96),p(side*.672,k*.48,1.055),.041,.026)
    }
    if(i===3){
      for(const side of signs){
        body.tile(metal,silver,p(.468*side,.075,1),[.36,.65,.068],q)
        for(let k=0;k<10;k++)body.tile(paint,k%2?grey:white,p(.468*side,.359-k*.062,1.041),[.318,.055,.014],q)
        body.wire(dark,black,[p(.402*side,-.16,1.063),p(.412*side,-.33,1.112),p(.54*side,-.436,1.045),p(.782*side,-.42,.943)],.017)
      }
      body.tile(metal,black,[0,.09,1.03],[.41,.42,.111])
      body.tube(metal,grey,[0,.09,1.06],[0,.09,1.214],.181,.127,n)
      body.tube(dark,shadow,[0,.09,1.214],[0,.09,1.224],.102,.104,n)
      body.tube(optics,0x185573,[0,.09,1.222],[0,.09,1.232],.085,.081,n)
      body.put(new T.PlaneGeometry(.64,.16),badge,0xffffff,[0,-.372,1.05])
      continue
    }
    const tilt=turn(theta,-.213)
    const point=(x:number,y:number,z:number):V3=>new T.Vector3(x,y,z).applyQuaternion(tilt).add(new T.Vector3(...p(0,-.018,1.143))).toArray()
    body.tile(metal,copper,point(0,0,0),[1.574,1.018,.026],tilt)
    for(const side of signs){
      body.put(new T.PlaneGeometry(.754,.969),panel,0xffffff,point(side*.387,0,.016),tilt)
      body.tile(metal,silver,point(side*.781,0,.003),[.014,1.02,.021],tilt)
      body.tile(metal,honey,point(0,side*.5,.014),[1.577,.014,.024],tilt)
      body.tube(metal,grey,p(side*.52,-.369,.944),point(side*.53,-.446,-.01),.018)
      body.tube(metal,black,p(side*.41,.51,1.014),p(side*.58,.51,1.014),.037)
      if(!low)for(let k=-4;k<=4;k++)body.tile(paint,white,point(k*.164,side*.488,.021),[.018,.009,.009],tilt)
    }
  }
  // Radio-transparent cap, skirt, arch and reflector cluster.
  body.tube(metal,black,[0,.565,0],[0,.636,0],.466,.44,n)
  body.tube(foil,honey,[0,.63,0],[0,.817,0],.431,.43,n)
  body.put(new T.SphereGeometry(.431,n,low?8:18,0,pi*2,0,pi*.5),foil,gold,[0,.814,0])
  body.tube(metal,silver,[0,1.23,0],[0,1.257,0],.087,.075,n)
  body.tube(metal,grey,[0,1.257,0],[0,1.266,0],.031)
  for(const sign of signs){
    body.tube(metal,silver,[sign*.69,.56,.37],[sign*.33,1.381,.37],.018)
    body.tube(metal,honey,[sign*.62,.59,-.26],[sign*.23,1.381,.37],.013)
    body.tube(metal,black,[sign*.556,.57,sign*.48],[sign*.556,.714,sign*.48],.121,.106,n)
    body.tube(metal,silver,[sign*.556,.714,sign*.48],[sign*.556,.734,sign*.48],.093,.093,n)
    body.tube(metal,honey,[sign*.685,.58,0],[sign*.685,.653,0],.066)
    body.wire(metal,copper,[[sign*.62,.593,-.64],[sign*.48,.626,-.52],[sign*.43,.648,-.32],[sign*.24,.642,-.22]],.009)
  }
  body.tube(metal,silver,[-.35,1.38,.37],[.35,1.38,.37],.016)
  body.tube(metal,grey,[0,1.364,.37],[0,1.41,.37],.098,.121,n)
  for(let k=0;k<6;k++){
    const x=.083*Math.cos(k*pi/3),z=.37+.083*Math.sin(k*pi/3)
    body.tube(optics,white,[x,1.41,z],[x,1.45,z],.019,.026)
  }
  body.tube(metal,silver,[0,1.409,.37],[0,1.559,.37],.011,.006)
  for(const x of signs)for(const z of signs){
    // The two side-facing attitude jets share a small corner manifold.
    const p=(a:number,b:number,c:number):V3=>[a*x,b,c*z]
    body.tube(metal,silver,p(.773,-.548,.777),p(.773,.573,.777),.041)
    body.tile(metal,black,p(.835,.26,.84),[.136,.32,.137],turn(pi*.25*x*z))
    body.tube(metal,honey,p(.826,.29,.826),p(.998,.29,.998),.065,.104,n)
    for(const swap of [false,true]){
      const end=(len:number):V3=>swap?p(.984,.29,len):p(len,.29,.984)
      body.tube(metal,grey,end(.97),end(1.128),.034,.065)
      body.tube(dark,shadow,end(1.127),end(1.132),.053)
    }
    const mount=turn(x*z*pi/4+(z<0?pi:0),.58)
    body.tile(metal,silver,p(.85,-.236,.85),[.19,.166,.215],mount)
    body.tube(dark,black,p(.851,-.237,.851),p(.94,-.345,.94),.08,.072,n)
    body.tube(optics,0x153352,p(.94,-.345,.94),p(.948,-.353,.948),.059,.059,n)
    // Four skirted engines with flared bells, external hoops and feeds.
    const at=p(.553,0,.553)
    const nozzle=[[.114,-.557],[.121,-.63],[.068,-.676],[.051,-.731],[.067,-.819],[.152,-1.027],[.154,-1.042],[.14,-1.042],[.054,-.82],[.039,-.744]]
    const bell=new T.LatheGeometry(nozzle.reverse().map(([r,y])=>new T.Vector2(r,y)),n)
    body.put(bell,metal,grey,at)
    for(const [y,r] of [[-.65,.122],[-.792,.068],[-1.038,.16]]){
      body.tube(metal,y< -1?carbon:honey,p(.553,y-.007,.553),p(.553,y+.007,.553),r,r,n)
    }
    body.tube(dark,shadow,p(.553,-1.045,.553),p(.553,-1.044,.553),.14,.14,n)
    for(const k of signs)body.wire(metal,k===1?copper:silver,[p(.724,-.567,.556+k*.155),p(.704,-.693,.536+k*.105),
      p(.651,-.764,.543+k*.082),p(.555,-.746,.556+k*.04)],.012)
  }
  body.tube(metal,carbon,[0,-.569,0],[0,-.643,0],.332,.316,n)
  body.tube(metal,silver,[0,-.642,0],[0,-.672,0],.301,.294,n)
  body.tube(optics,0x344456,[0,-.672,0],[0,-.681,0],.258,.248,n)
  body.build()
  const feet=new T.Group()
  root.add(feet)
  const shoe=batch(feet,low)
  shoe.tube(metal,carbon,[0,0,0],[0,.027,0],.171,.175,n)
  shoe.tube(metal,silver,[0,.027,0],[0,.069,0],.175,.143,n)
  shoe.tube(metal,honey,[0,.069,0],[0,.101,0],.081,.057,n)
  for(let i=0;i<8;i++){
    const x=.109*Math.sin(i*pi*.25),z=.109*Math.cos(i*pi*.25)
    shoe.tube(metal,grey,[0,.107,0],[x,.066,z],.011)
    if(!low)shoe.tube(metal,black,[x,.066,z],[x,.08,z],.012)
  }
  shoe.build()
  const strut=new T.Group(),brace=new T.Group()
  for(const group of [strut,brace]){
    const rod=batch(group,low)
    const k=group===brace?.46:1
    for(const [a,b,r,tint] of [[0,.13,.046,grey],[.13,.32,.042,honey],[.32,.39,.049,copper],
      [.39,.82,.058,silver],[.82,.92,.052,black],[.92,1,.041,honey]]){
      rod.tube(metal,tint,[0,a,0],[0,b,0],k*r,k*r,low?7:12)
    }
    rod.tube(dark,carbon,[0,-.013,0],[0,.026,0],k*.068)
    if(group===strut){
      for(const t of [.13,.33,.41,.804,.92])rod.tube(metal,black,[0,t,0],[0,t+.009,0],.064)
      rod.tube(foil,gold,[0,.47,0],[0,.751,0],.061,.061)
      rod.wire(dark,carbon,[[0,.195,.043],[0,.52,.077],[0,.806,.082],[0,.941,.041]],.009)
    }
    rod.build()
  }
  function link(obj:T.Group,from:T.Vector3,to:T.Vector3){
    const v=to.clone().sub(from)
    obj.position.copy(from)
    obj.scale.y=v.length()
    obj.quaternion.setFromUnitVectors(axis,v.normalize())
  }
  const legs:{x:number,z:number,pad:T.Group,main:T.Group,across:T.Group,along:T.Group}[]=[]
  for(const x of signs)for(const z of signs){
    const pad=legs.length?feet.clone():feet
    const main=strut.clone(),across=brace.clone(),along=brace.clone()
    root.add(pad,main,across,along)
    legs.push({x,z,pad,main,across,along})
  }
  // Vacuum exhaust is faint and expands rapidly. No smoke or wake.
  const flow=new T.Group()
  root.add(flow)
  const gas=new T.MeshBasicMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexColors:true,side:T.DoubleSide,forceSinglePass:true})
  const plume=batch(flow,low)
  for(const x of signs)for(const z of signs){
    const g=new T.LatheGeometry([[.14,0],[.176,-.078],[.229,-.175],[.332,-.309],[.604,-.563],[1.07,-.865]]
      .map(([r,y])=>new T.Vector2(r,y)),low?12:24)
    plume.put(g,gas,0x9eafff,[x*.553,-1.045,z*.553])
  }
  plume.build()
  for(const piece of flow.children as T.Mesh[]){
    piece.castShadow=piece.receiveShadow=false
    const points=piece.geometry.getAttribute('position'),color=piece.geometry.getAttribute('color')
    for(let i=0;i<points.count;i++){
      const k=Math.max(0,1+(points.getY(i)+1.045)/.85)**4
      color.setXYZ(i,k*.45,k*.55,k*.96)
    }
  }
  let open=0
  function place(s:State,surface:(p:T.Vector3)=>number){
    const d=s.landing!
    open=T.MathUtils.smootherstep((s.tick-d.release)*.05,2.5,10)
    for(const {x,z,pad,main,across,along} of legs){
      const span=T.MathUtils.lerp(1.126,1.78,open)
      const base=pad.position.set(x*span,-d.foot+.24*(1-open),z*span)
      // Visual stroke of a telescoping foot near contact. The core
      // evaluates the centre clearance, velocity, slope and attitude.
      if(d.clearance<.7&&d.mode!=='crashed'){
        const w=1-T.MathUtils.smoothstep(d.clearance,0,.7)
        base.y+=w*T.MathUtils.clamp(surface(base),-.38,.38)
      }
      const tip=base.clone().addScaledVector(axis,.089)
      link(main,tip,new T.Vector3(.831*x,-.086,.831*z))
      const knee=tip.clone().lerp(new T.Vector3(.831*x,-.086,.831*z),.274)
      link(across,knee,new T.Vector3(.916*x,-.56,.325*z))
      link(along,knee,new T.Vector3(.325*x,-.56,.916*z))
    }
    flow.visible=s.thrust>0
    gas.opacity=(.12+.055*Math.sin(s.tick*17)) * Math.sqrt(s.throttle)
  }
  function inspection(camera:T.PerspectiveCamera,yaw:number,tilt:number){
    // A down-looking camera on the instrument bay, with the left
    // foot visible near the edge of its field of view.
    const here=new T.Vector3(-.573,-.512,1.098)
    const ray=new T.Vector3(-.47+Math.sin(yaw),-1,.86+tilt).normalize()
    camera.position.copy(here).applyQuaternion(root.quaternion)
    camera.up.set(0,0,1).applyQuaternion(root.quaternion)
    camera.lookAt(ray.applyQuaternion(root.quaternion).add(camera.position))
  }
  return {root,place,inspection,stats:()=>({open,plumes:flow.visible,
    legs:legs.map(v=>v.pad.position.toArray())})}
}
