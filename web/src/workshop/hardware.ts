import * as T from 'three/webgpu'
import {batch,texture} from './parts'
import {interfaceAt,offset,tankNames,boosterNames,type Draft,type Catalogue} from './airframe'
import type {Nozzle} from './vehicle-model'
import type {V3} from '../pilot'

const tau=Math.PI*2
const paint=new T.MeshStandardMaterial({vertexColors:true,roughness:.5,metalness:.22})
const alloy=new T.MeshStandardMaterial({vertexColors:true,roughness:.38,metalness:.61})
const coat=new T.MeshStandardMaterial({vertexColors:true,roughness:.91,metalness:.03,side:T.DoubleSide})
const blueGrey=0x589cc1
const white=0xe8e7e0,heat=0x35353a,steel=0xa8adb0,ink=0x253243,orange=0xf08236,bronze=0xbd8559,teal=0x157e78
const polar=(angle:number,r:number,h:number):V3=>[Math.sin(angle)*r,h,Math.cos(angle)*r]
const Y=new T.Vector3(0,1,0)
export type Hardware={draft:Draft,catalogue:Catalogue}
export type Port={id:string,base:number,top:number,r:number}
export function fitParts(hw:Hardware,low:boolean,mount:(i:number)=>T.Group,body:(g:T.Group,id:string,y:number)=>T.Object3D,
  nozzles:Nozzle[],ports:Port[],owned:Set<T.BufferGeometry>,textures:Set<T.Texture>,materials:Set<T.Material>){
  const {draft:d,catalogue:c}=hw
  const skins=new Map<string,T.Material>()
  const sides=low?36:72
  function skin(title:string,length:number,r:number,cryo:boolean){
    if(skins.has(title))return skins.get(title)!
    const dark=/^K(0|2$|8$|4$|14$|36$)/.test(title)
    const ochre=/^K(102|300)/.test(title)
    const workshop=dark||ochre||title.startsWith('H')
    const width=low?512:1024
    const height=Math.min(2048,Math.max(256,Math.round(width*length/(tau*r))))
    const map=texture(width,height,g=>{
      g.scale(width/1024,height/1024)
      g.fillStyle=dark?'#303842':ochre?'#b66c36':cryo?'#e4e5e1':'#f1efe9'
      g.fillRect(0,0,1024,1024)
      for(let i=0;i<16;i++){
        g.fillStyle='rgba(87,66,53,'+((i*17%13)*.0025+.01)+')'
        g.fillRect(i*64,0,64,1024)
        g.fillStyle='#3244582c'
        g.fillRect(64*i,0,.8,1024)
        for(let k=0;k<36;k++){
          g.fillStyle='#22283748'
          g.fillRect(64*i+1,12+28*k,1.15,1.1)
        }
      }
      if(dark||ochre){
        for(let i=0;i<1024;i+=5){
          g.fillStyle=(i%3)?'#ffffff09':'#11131829'
          g.fillRect(0,i,1024,2)
        }
        for(const x of [45,561]){
          g.fillStyle=dark?'#aab6bb':'#efcf9c'
          g.fillRect(x,0,4,1024)
        }
      }
      const ratio=tau*r/length
      for(let i=0;i<2;i++){
        g.save()
        g.translate(426+512*i,465)
        g.scale(1,ratio)
        g.textAlign='center'
        if(workshop){
          g.fillStyle=dark||ochre?'#f7f1df':'#25323f'
          g.font='bold 27px sans-serif'
          g.fillText('S I T A R A',0,0,160)
          g.font='bold 17px monospace'
          g.fillText(title,0,27)
          g.fillStyle=dark?'#69bebb':ochre?'#273545':'#e3803a'
          g.fillRect(-52,-48,104,7)
          g.restore()
          continue
        }
        g.fillStyle='#203449'
        g.font='bold 30px sans-serif'
        g.fillText(i?'SITARA':'भारत',0,0,160)
        g.fillStyle='#ef8435'
        g.fillRect(-31,-58,62,6)
        g.fillStyle='#fff'
        g.fillRect(-31,-52,62,6)
        g.fillStyle='#16805c'
        g.fillRect(-31,-46,62,6)
        g.fillStyle='#15326a'
        g.beginPath();g.arc(0,-49,2.8,0,tau);g.fill()
        g.fillStyle='#394a54'
        g.font='bold 16px monospace'
        g.fillText(title,0,27)
        g.restore()
      }
      for(const x of [58,377,563,888]){
        for(let k=0;k<4;k++){
          g.fillStyle=k===0?'#bf4d29':'#6a797a'
          g.fillRect(x,192+k*7,14,4)
        }
        g.strokeStyle='#29334264'
        g.strokeRect(x-8,761,46,39)
        g.fillStyle='#72583665'
        g.fillRect(x+2,769,14,3)
      }
    })
    textures.add(map)
    const mat=new T.MeshStandardMaterial({map,metalness:.14,roughness:.48})
    materials.add(mat)
    skins.set(title,mat)
    return mat
  }
  function fixture(parent:T.Group,id:string,y:number,length:number,r:number,base:number,k=1){
    const g=new T.Group()
    g.userData.slot=id
    g.position.y=y
    parent.add(g)
    g.scale.setScalar(k)
    ports.push({id,base:base+y,top:base+y+length*k,r:r*k})
    const b=batch(g,low)
    function lathe(mat:T.Material,color:number,path:number[][],x=0,z=0){
      b.put(new T.LatheGeometry(path.map(([r,h])=>new T.Vector2(r,h)),sides),mat,color,[x,0,z])
    }
    function band(col:number,y:number,w:number,radius=r){
      lathe(col===steel?alloy:paint,col,[[radius-.032,y],[radius+.012,y+.014],[radius+.012,y+w-.014],[radius-.032,y+w]])
    }
    function barrel(label:string,from:number,to:number,cryo=false){
      const geo=new T.CylinderGeometry(r,r,to-from,sides,1,true)
      const skinMat=skin(label,to-from,r,cryo)
      const surface=new T.Mesh(geo,skinMat)
      owned.add(geo)
      surface.position.y=(from+to)*.5
      surface.castShadow=surface.receiveShadow=!low
      g.add(surface)
    }
    function studs(height:number,radius:number,count=36){
      for(let i=0;i<(low?count/2:count);i++){
        const angle=tau*i/(low?count/2:count)
        b.tile(alloy,i%4?steel:bronze,polar(angle,radius,height),[.045,.082,.042],new T.Quaternion().setFromAxisAngle(Y,angle))
      }
    }
    function finish(){
      b.build()
      for(const child of g.children)if(child instanceof T.Mesh)owned.add(child.geometry)
    }
    return {b,g,barrel,lathe,band,studs,finish}
  }
  let z=0,base=0
  for(const [i,t] of d.stages.entries()){
    const unit=mount(i)
    base=z
    unit.position.y=z
    const e=c.engines[t.motor-1]
    const join=interfaceAt(d,i,c),scale=join.diameter*.25
    let y=0
    if(e){
      const l=e.length/scale,cryo=e.mix===2
      const {b,band,studs,lathe,finish}=fixture(unit,'engine-'+i,0,l,2,base,scale)
      // A conical thrust frame wraps around the pumps. The exhaust
      // centroid at y=0 is also the plume attachment in the flight model.
      lathe(alloy,heat,[[.02,l-.25],[1.82,l-.25],[2,l-.21],[2,l],[.02,l]])
      band(steel,l-.12,.12,2.025)
      band(ink,l-.29,.1,2.015)
      studs(l-.185,2.016)
      for(let k=0;k<16;k++){
        const a=k*tau/16
        b.tube(alloy,steel,polar(a,1.91,l-.23),polar(a+.19,1.53,l-.66),.044)
        if(k%2===0)b.tube(alloy,steel,polar(a+.19,1.53,l-.66),polar(a+.19,t.engines===1?.33:1.06,l-.4),.036)
        if(!low)b.tube(alloy,ink,polar(a,1.91,l-.23),polar(a-.19,1.53,l-.66),.026)
      }
      lathe(alloy,heat,[[1.48,l-.7],[1.57,l-.7],[1.57,l-.62],[1.48,l-.62],[1.48,l-.7]])
      const cluster=t.engines>=7
      const outer=t.engines-(cluster?1:0)
      const orbit=t.engines===1?0:t.engines===2?.89:t.engines<=4?1.035:1.29
      const limit=outer>=5?Math.min(.57,orbit*Math.sin(Math.PI/outer)*.945):
        t.engines===4?.69:t.engines===3?.83:t.engines===2?.86:1.18
      const radius=Math.min(limit,[0,.83,.57,1.13,.77,.53,.411,1.08,.68,1.12,.96,1.18,.548][t.motor])
      for(let n=0;n<t.engines;n++){
        const a=n*tau/outer
        const [x,,w]=polar(a,n===outer?0:orbit,0)
        const h=l*(cryo?.7:.61),neck=radius*.32
        lathe(alloy,cryo?0x86847f:0x7c6b60,[[radius,0],[radius*.929,h*.18],[radius*.76,h*.46],
          [radius*.5,h*.76],[neck,h*.93],[neck,h],[neck*1.32,h+.14],[neck*1.38,l-.28]],x,w)
        lathe(coat,0x181c21,[[.01,h],[neck-.035,h],[radius*.5-.035,h*.76],[radius*.74,h*.46],
          [radius*.915,h*.18],[radius-.024,0],[radius,0]],x,w)
        for(const [f,width] of [[.015,1],[.18,.948],[.47,.77],[.8,.47],[1,.364]]){
          const rr=radius*width
          lathe(alloy,f===1?bronze:steel,[[rr-.024,h*f],[rr+.015,h*f],[rr+.012,h*f+.035],[rr-.026,h*f+.036]],x,w)
        }
        const p=(theta:number,r:number,y:number):V3=>[x+r*Math.sin(theta),y,w+r*Math.cos(theta)]
        for(let k=0;k<4;k++){
          const angle=a+k*Math.PI/2
          b.tube(alloy,k%2?steel:bronze,p(angle,.41*radius,h-.04),p(angle,.68*radius,l-.2),.05,.09)
          if(!low)b.wire(alloy,bronze,[p(angle,.58*radius,h*.77),p(angle,.76*radius,h),p(angle,.8*radius,l-.36),p(angle+.75,.53*radius,l-.32)],.022)
        }
        const pump=p(a,radius*.74,l-.51)
        b.put(new T.SphereGeometry(radius*.245,low?8:16,8),alloy,steel,pump)
        nozzles.push({point:new T.Vector3(x,0,w).multiplyScalar(scale),part:i,diameter:2*radius*scale})
      }
      if(i>0){
        // The vented skirt belongs to the upper engine in this simplified rig.
        lathe(paint,cryo?0x333d48:0xdedbd5,[[2,0],[2,l-.24]])
        band(steel,0,.109)
        for(let k=0;k<24;k++)b.tile(alloy,steel,polar(k*tau/24,2,l*.46),[.034,l-.43,.04],new T.Quaternion().setFromAxisAngle(Y,k*tau/24))
      }
      finish()
      y=e.length
    }
    for(const [k,cell] of t.tanks.entries()){
      const tank=c.tanks[cell.id-1],r=tank.diameter*.25,l=tank.length/r,cryo=tank.mix===2
      const {b,lathe,barrel,band,studs,finish}=fixture(unit,'tank-'+i+'-'+k,y,l,2,base,r)
      barrel(tankNames[cell.id],.085,l-.085,cryo)
      // Domed, inset end caps meet the shoulder inside the joint ring.
      for(const top of [false,true]){
        const profile=Array.from({length:10},(_,j)=>{
          const a=Math.PI*j/18
          const edge=.035+.55*(1-Math.cos(a))
          return [Math.max(.002,1.98*Math.sin(a)),top?l-edge:edge]
        })
        lathe(paint,0xcccac2,top?profile.reverse():profile)
        const v=top?l-.14:0
        band(steel,v,.14,2.025)
        band(ink,v+.052,.045,2.046)
        studs(v+.064,2.045)
      }
      band(cryo?teal:tank.mix===3?blueGrey:orange,.255,.125)
      band(ink,l-.29,.089)
      for(let n=1;n<Math.floor(l/2.52);n++)band(tank.mix===3?heat:white,l*n/Math.floor(l/2.52),.043)
      for(const a of [0,Math.PI]){
        b.tube(paint,0xb6b9b5,polar(a,2.027,.13),polar(a,2.027,l-.13),.063)
        const count=Math.ceil(l/1.2)
        for(let n=0;n<count;n++)b.tile(alloy,steel,polar(a,2.06,l*(n+.5)/count),[.172,.065,.128])
      }
      for(const a of [1.06,3.85]){
        const rot=new T.Quaternion().setFromAxisAngle(Y,a)
        b.tile(paint,0xb2b4b3,polar(a,2.01,.75),[.41,.5,.06],rot)
        b.tile(paint,white,polar(a,2.04,.75),[.36,.45,.024],rot)
      }
      finish()
      y+=tank.length
    }
    if(join.transition){
      const skin=new T.Group()
      skin.position.y=y
      skin.userData.slot='mount-'+i
      unit.add(skin)
      const step=batch(skin,low)
      const height=join.transition,a=join.diameter*.5,b=join.top*.5
      step.put(new T.CylinderGeometry(b,a,height,sides,1,true),paint,white,[0,height*.5,0])
      for(let n=0;n<24;n++){
        const angle=n*tau/24
        step.tube(alloy,n%3?steel:ink,polar(angle,a+.012,0),polar(angle,b+.012,height),.019)
      }
      step.tube(paint,ink,[0,0,0],[0,.067,0],a+.015,a+.015,sides)
      step.tube(paint,orange,[0,height-.058,0],[0,height,0],b+.02,b+.02,sides)
      step.build()
      for(const obj of skin.children)if(obj instanceof T.Mesh)owned.add(obj.geometry)
      y+=height
    }
    if(t.joint){
      const span=c.joints[t.joint-1].length
      const {b,band,lathe,studs,finish}=fixture(unit,'joint-'+i,y,span,2.07,base,join.top*.25)
      lathe(alloy,heat,[[2.04,0],[2.04,span],[1.91,span],[1.91,0],[2.04,0]])
      band(t.joint===1?orange:teal,.06,span-.12)
      studs(span*.5,2.089,48)
      for(let k=0;k<8;k++)
        b.tile(alloy,steel,polar(k*tau/8,2.09,span*.5),[.15,span,.10],new T.Quaternion().setFromAxisAngle(Y,k*tau/8))
      finish()
      y+=span*join.top*.25
    }
    if(t.fins){
      const {b,finish}=fixture(unit,'fin-'+i,.12*scale,2.4,3.81,base,scale)
      for(let k=0;k<t.fins;k++){
        const a=k*tau/t.fins+Math.PI*.25
        const spin=new T.Quaternion().setFromAxisAngle(Y,a)
        const blade=new T.Shape()
        blade.moveTo(1.94,0);blade.lineTo(3.76,.04);blade.lineTo(3.48,.85);blade.lineTo(1.94,2.42)
        blade.closePath()
        const geom=new T.ExtrudeGeometry(blade,{depth:.075,bevelSize:.027,bevelThickness:.02,bevelSegments:1})
        // Extruded faces are triangle soup. The edge strips in this batch are indexed.
        geom.setIndex(Array.from({length:geom.getAttribute('position').count},(_,n)=>n))
        geom.translate(0,0,-.0375)
        b.put(geom,paint,white,[0,0,0],spin)
        const at=(x:number,y:number):V3=>[x*Math.cos(a),y,-x*Math.sin(a)]
        b.tube(alloy,steel,at(1.94,2.46),at(3.49,.87),.057,.032)
        b.tube(paint,orange,at(3.49,.89),at(3.78,.029),.044)
        b.tile(alloy,heat,at(1.97,1.18),[.17,2.33,.27],spin)
      }
      finish()
    }
    unit.userData.assemblySpan=y
    unit.userData.adapter=join.transition
    unit.userData.diameter=join.diameter
    z=base+y
  }
  const side=c.boosters[d.strap-1],spacing=offset(d,c)
  for(let i=0;i<d.boosters;i++){
    const u=mount(-1-i)
    const a=[Math.PI,0,Math.PI/2,-Math.PI/2][i]
    u.position.set(Math.cos(a)*spacing,0,-Math.sin(a)*spacing)
    u.rotation.y=i<2?0:a
    u.userData.slot='booster'
    if(i===0)ports.push({id:'booster',base:0,top:side.length,r:side.radius+spacing})
    if(d.strap===1)body(u,i===0?'HS.1':'HS.2',0)
    else{
      if(i===0)u.rotation.y=Math.PI
      const l=side.length,r=side.radius
      const {b,band,barrel,lathe,finish}=fixture(u,'booster',0,l,r,0)
      const shoulder=l-r*2.86
      barrel(boosterNames[d.strap],.81,shoulder)
      lathe(paint,white,[[r,shoulder],[r*.95,shoulder+.52*r],[r*.7,l-r],[r*.22,l-.14*r],[.01,l]])
      lathe(alloy,heat,[[r*.87,0],[r*.55,.48],[r*.77,.77],[r,.82]])
      lathe(coat,ink,[[.01,.48],[r*.52,.48],[r*.83,0]])
      band(orange,shoulder-.28,.13)
      band(steel,.75,.23)
      for(const f of [.16,.47,.78]){
        band(steel,f*shoulder,.11)
        b.tile(alloy,heat,[-r-.12,f*shoulder+.04,0],[.41,.24,.26])
      }
      b.tube(paint,0xcbc9c4,[r,.9,0],[r,shoulder,0],.053)
      finish()
    }
    nozzles.push({point:new T.Vector3(),part:-1-i,diameter:side.radius*(d.strap===1?1.875:1.72)})
  }
  return {base,length:z-base}
}
