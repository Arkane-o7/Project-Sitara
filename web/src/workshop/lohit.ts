import * as T from 'three/webgpu'
import {batch,cells,ripples,texture} from './parts'
import type {State} from './vehicle'
import type {V3} from '../pilot'

// Original workshop spacecraft, metres. +Y is the thrust and antenna axis.
// X34 and X36 give the heritage wing and reflector dimensions. The truss,
// propulsion pack, hinges, instrument arrangement and blankets are new.
const tau=Math.PI*2
const alloy=0xc4cbd0,grey=0x87909b,carbon=0x252432,dark=0x12151f,pearl=0xf6eed8
const brass=0xd59235,gold=0xf6b537,bronze=0xbf7125,slate=0x35556b
const x=new T.Vector3(1,0,0)
const qx=(a:number)=>new T.Quaternion().setFromAxisAngle(x,a)

export function lohit(low:boolean){
  const root=new T.Group()
  root.name='Lohit'
  const surface=(roughness:number,metalness:number,p:T.MeshStandardMaterialParameters={})=>
    new T.MeshStandardMaterial({vertexColors:true,roughness,metalness,...p})
  const metal=surface(.31,low?.33:.63)
  const paint=surface(.53,.16)
  const film=ripples(low)
  const blanket=surface(.32,low?.32:.61,{normalMap:film,normalScale:new T.Vector2(.61,.67)})
  const mirror=surface(.23,low?.4:.69,{side:T.DoubleSide})
  const glass=surface(.16,.31)
  const cell=surface(.28,.27,{map:cells(low)})
  const body=batch(root,low)
  const n=low?16:36
  // Individually quilted blanket faces with a small folded lip.
  function wrap(pos:V3,size:V3,tint:number){
    const grain=low?9:22
    const g=new T.BoxGeometry(...size,...size.map(v=>Math.max(1,Math.ceil(v*grain))) as V3)
    const p=g.getAttribute('position')
    const min=new T.Vector3(...size).multiplyScalar(-.5).addScalar(.022)
    const max=min.clone().negate()
    for(let i=0;i<p.count;i++){
      const a=new T.Vector3().fromBufferAttribute(p,i)
      const b=a.clone().clamp(min,max)
      const ripple=.006*Math.cos(42*a.x-31*a.y+27*a.z)*Math.sin(23*a.x+32*a.y+47*a.z)
      b.addScaledVector(a.sub(b).normalize(),.022+ripple)
      p.setXYZ(i,b.x,b.y,b.z)
    }
    g.computeVertexNormals()
    body.put(g,blanket,tint,pos)
  }
  body.tile(paint,carbon,[0,-.02,0],[1.45,1.7,1.47])
  for(const side of [-1,1]){
    for(const i of [-1,1])for(const j of [-1,1]){
      wrap([i*.356,j*.414,side*.745],[.7,.804,.075],i===j?gold:brass)
      wrap([side*.733,j*.408,i*.36],[.078,.79,.709],i>0?brass:gold)
    }
    for(const k of [-1,1]){
      body.tube(metal,alloy,[side*.718,-.85,k*.737],[side*.718,.852,k*.737],.024)
      body.tile(metal,grey,[0,side*.84,k*.736],[1.47,.027,.03])
      body.tile(paint,carbon,[k*.733,side*.838,0],[.039,.043,1.51])
      const a:V3=[k*.704,side*.694,.675],b:V3=[k*.91,side*.745,.821]
      body.tube(metal,brass,a,b,.051,.063)
      for(const dir of [[k,0,0],[0,0,1]] as V3[]){
        const tip:V3=[b[0]+dir[0]*.092,b[1],b[2]+dir[2]*.092]
        body.tube(metal,carbon,b,tip,.023,.048)
        body.tube(paint,dark,tip,[tip[0]+dir[0]*.004,tip[1],tip[2]+dir[2]*.004],.037)
      }
    }
    // Fluted radiators, battery rails and optical barrels.
    body.tile(metal,grey,[side*.478,-.025,.8],[.32,1.17,.031])
    for(let k=0;k<(low?5:10);k++){
      const z=low?.058:.029
      body.tile(metal,k%3?pearl:alloy,[side*.478-.144+(k+.5)*z,-.025,.826],[z-.005,1.12,.022])
    }
    body.tube(metal,alloy,[side*.8,-.85,-.33],[side*.8,-.85,.33],.079)
    body.wire(paint,carbon,[[side*.81,-.79,-.17],[side*.85,-.71,-.13],[side*.847,-.44,.16],[side*.75,-.31,.32]],.018)
    body.wire(metal,bronze,[[side*.81,-.79,-.21],[side*.87,-.68,-.13],[side*.87,-.46,.16],[side*.75,-.28,.28]],.01)
    for(let i=0;i<3;i++){
      const y=.25-i*.28
      body.tile(metal,slate,[side*.402,y,-.796],[.218,.184,.16])
      body.tube(metal,brass,[side*.402,y,-.87],[side*.402,y,-.923],.068,.082,n)
      body.tube(glass,dark,[side*.402,y,-.922],[side*.402,y,-.928],.062,.062,n)
    }
  }
  for(const dir of [-1,1]){
    const shield=new T.SphereGeometry(.415,n*2,n,0,tau,0,Math.PI/2)
    shield.scale(.8,1,1)
    body.put(shield,dir<0?blanket:mirror,dir<0?gold:alloy,[dir*.347,.834,0])
    body.tube(metal,slate,[dir*.347,.79,0],[dir*.347,.89,0],.401,.406,n)
    body.tile(metal,grey,[dir*.409,.913,-.518],[.211,.174,.201])
    body.tube(metal,carbon,[dir*.409,.949,-.52],[dir*.443,1.072,-.614],.072,.105,n)
    body.tube(glass,slate,[dir*.443,1.072,-.614],[dir*.444,1.076,-.618],.08,.08,n)
  }
  body.tube(metal,alloy,[.566,.838,.484],[.566,1.09,.484],.026)
  body.tube(blanket,brass,[.566,1.06,.484],[.566,1.325,.484],.048,.142,n)
  body.tube(paint,pearl,[.566,1.324,.484],[.566,1.34,.484],.14,.14,n)
  // White service panel, tricolour stripes and bus serial.
  const stencil=texture(512,228,g=>{
    g.fillStyle='#e7e5da';g.fillRect(0,0,512,228)
    g.fillStyle='#203148';g.font='bold 69px sans-serif';g.fillText('LOHIT  01',58,115)
    for(const [i,c] of ['#ed863c','#ffffff','#168252'].entries()){
      g.fillStyle=c;g.fillRect(55,148+i*13,392,13)
    }
  })
  const label=surface(.57,.1,{map:stencil})
  for(const sign of [-1,1]){
    body.put(new T.PlaneGeometry(.508,.227),label,0xffffff,[0,.399,sign*.8],
      sign>0?undefined:new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),Math.PI))
  }
  const plumes=new T.Group(),trimJets=new T.Group()
  root.add(plumes,trimJets)
  const gas=new T.MeshBasicMaterial({color:0xffd0b0,transparent:true,opacity:.24,depthWrite:false,
    side:T.DoubleSide,blending:T.AdditiveBlending})
  body.tube(metal,carbon,[0,-.82,0],[0,-.99,0],.696,.65,n*2)
  body.tube(metal,alloy,[0,-.945,0],[0,-.968,0],.66,.66,n*2)
  for(const a of [-.249,.249])for(const b of [-.249,.249]){
    const bell=new T.LatheGeometry([[.12,-1.40],[.107,-1.28],[.058,-1.155],[.055,-1.105],
      [.095,-1.054],[.089,-.97]].map(([r,h])=>new T.Vector2(r,h)),n)
    body.put(bell,mirror,grey,[a,0,b])
    body.tube(paint,dark,[a,-1.19,b],[a,-1.195,b],.066,.068,n)
    for(const h of [-1.018,-1.088,-1.118])
      body.tube(metal,brass,[a,h,b],[a,h-.016,b],.091,.088,n)
    body.wire(metal,bronze,[[a*1.8,-.953,b],[a*1.65,-1.076,b],[a,-1.09,b]],.014)
    const jet=new T.Mesh(new T.ConeGeometry(.125,.96,14,1,true).rotateX(Math.PI),gas)
    jet.position.set(a,-1.871,b)
    plumes.add(jet)
  }
  for(const z of [-.558,.558]){
    body.tube(metal,brass,[0,-.976,z],[0,-1.085,z],.035,.055,n)
    body.tube(paint,dark,[0,-1.086,z],[0,-1.089,z],.046,.046,n)
    const jet=new T.Mesh(new T.ConeGeometry(.046,.35,10,1,true).rotateX(Math.PI),gas)
    jet.position.set(0,-1.264,z)
    trimJets.add(jet)
  }
  body.build()
  // A wrapped, shallow high gain dish with a ribbed back.
  const dish=new T.Group()
  dish.position.set(-1.147,-.79,0)
  root.add(dish)
  const frame=batch(dish,low)
  const center=-1.207,radius=1.1
  const rings=low?7:16,theta=low?40:100
  const profile:T.Vector2[]=[]
  for(let i=0;i<=rings;i++){
    const t=i/rings
    profile.push(new T.Vector2(t*radius,.205*t*t))
  }
  const bowl=new T.LatheGeometry(profile,theta)
  frame.put(bowl,mirror,0x55443c,[center,0,0])
  const trim=new T.TorusGeometry(radius,.021,7,theta)
  frame.put(trim,metal,alloy,[center,.209,0],qx(Math.PI*.5))
  const face=new T.RingGeometry(.001,radius-.011,theta,low?4:11)
  const vertices=face.getAttribute('position')
  for(let i=0;i<vertices.count;i++){
    const a=vertices.getX(i),b=vertices.getY(i),r=Math.hypot(a,b)/radius
    vertices.setZ(i,-.046*(1-r*r)+.007*Math.sin(38*Math.atan2(a,b))*Math.sin(Math.PI*r))
  }
  face.computeVertexNormals()
  frame.put(face,blanket,0xe2b762,[center,.214,0],qx(-Math.PI*.5))
  for(let i=0;i<16;i++){
    const a=i*tau/16
    const pt=(r:number,h:number):V3=>[center+Math.cos(a)*r,h,Math.sin(a)*r]
    frame.tube(metal,i%2?grey:bronze,pt(.08,-.065),pt(radius,.202),.014,.006)
    if(!low)frame.tube(metal,0xf8d698,pt(.054,.173),pt(radius,.218),.003)
  }
  for(const s of [-1,1]){
    frame.tube(metal,carbon,[.21,0,s*.223],[center,-.08,s*.1],.029)
    frame.tube(metal,grey,[.16,0,s*.22],[center+.31,.042,s*.554],.015)
  }
  frame.tube(metal,brass,[center,-.127,0],[center,0,0],.14,.201,n)
  frame.build()
  const gimbal=new T.Group()
  gimbal.position.set(1.075,-.728,0)
  root.add(gimbal)
  const leaves:T.Group[]=[]
  for(let i=0;i<3;i++){
    const joint=new T.Group()
    const wing=batch(joint,low)
    const parent=i===0?gimbal:leaves[i-1]
    parent.add(joint)
    if(i>0)joint.position.set(1.414,i===1?-.046:.046,0)
    leaves.push(joint)
    wing.tile(metal,grey,[.7,0,0],[1.385,.029,1.798])
    wing.tile(paint,carbon,[.7,-.017,0],[1.359,.007,1.754])
    for(const side of [-1,1]){
      for(const k of [0,1]){
        wing.put(new T.PlaneGeometry(.658,.855),cell,0xffffff,[.364+k*.667,.02,.438*side],qx(-Math.PI*.5))
        wing.tube(metal,alloy,[1.412*k,-.006,.644*side],[1.412*k,-.006,.795*side],.035)
      }
      wing.tube(metal,brass,[.015,.007,side*.893],[1.385,.007,side*.893],.009)
      wing.tube(metal,grey,[.032,-.024,0],[1.37,-.024,side*.83],.007)
      if(!low)for(let k=0;k<12;k++)wing.tile(paint,pearl,[.053+.116*k,.021,.874*side],[.062,.005,.008])
    }
    if(i===2){
      // Wingtip inspection camera looking back over the array.
      wing.tube(metal,alloy,[1.369,.001,.876],[1.398,.184,.896],.016)
      wing.tile(paint,pearl,[1.393,.187,.896],[.108,.078,.095])
      wing.tube(metal,carbon,[1.346,.187,.896],[1.309,.187,.896],.042,.047,n)
      wing.tube(glass,slate,[1.309,.187,.896],[1.307,.187,.896],.034,.034,n)
    }
    wing.build()
  }
  const links=batch(root,low)
  for(const side of [-1,1]){
    links.tube(metal,alloy,[.59,-.713,side*.316],[1.11,-.728,0],.035)
    links.tube(metal,brass,[.707,-.727,side*.309],[-.009,-.881,side*.588],.021)
    links.tube(metal,alloy,[-.62,-.784,side*.316],[-1.168,-.79,side*.23],.051)
  }
  links.build()
  let open=0
  function place(s:State,sun:T.Vector3){
    const m=s.planet!
    const age=(s.tick-m.release)*.05
    const t=(start:number,duration:number)=>T.MathUtils.smootherstep(age,start,start+duration)
    dish.rotation.z=-Math.PI*.5*(1-t(12,29))
    leaves[0].rotation.z=Math.PI*.5*(1-t(20,27))
    leaves[1].rotation.z=-Math.PI*(1-t(32,29))
    leaves[2].rotation.z=Math.PI*(1-t(39,30))
    open=t(69,24)
    gimbal.rotation.x=Math.atan2(sun.z,sun.y)*open
    plumes.visible=s.thrust>0&&!m.correcting
    trimJets.visible=s.thrust>0&&m.correcting
    gas.opacity=.23*s.throttle
  }
  function inspection(camera:T.PerspectiveCamera,yaw:number,tilt:number){
    const tip=leaves[2]
    camera.position.copy(tip.localToWorld(new T.Vector3(1.301,.187,.896)))
    const mount=tip.getWorldQuaternion(new T.Quaternion())
    const focus=new T.Vector3(-Math.cos(yaw),.09+tilt,-.21+Math.sin(yaw)).normalize()
    camera.up.set(0,1,0).applyQuaternion(mount)
    camera.lookAt(focus.applyQuaternion(mount).add(camera.position))
  }
  return {root,place,inspection,stats:()=>({open,dish:dish.rotation.z,leaves:leaves.map(g=>g.rotation.z),
    sweep:gimbal.rotation.x,plumes:plumes.visible,trimJets:trimJets.visible})}
}
