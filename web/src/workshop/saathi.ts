import * as T from 'three/webgpu'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import type {Pair,Satellite} from './vehicle'
import type {V3} from '../pilot'

// Saathi is a workshop reconstruction. See research/saathi.md for the scale,
// port convention, references and unresolved measurements. Local +Z is the
// docking axis, +Y the sensor deck. Distances are in metres.
const tau=Math.PI*2
const Z=new T.Vector3(0,0,1)
const Y=new T.Vector3(0,1,0)
const gold=0xe5a342,amber=0xb36a25,carbon=0x202735,black=0x0e141e
const alloy=0xbbc4ce,steel=0x737b85,pearl=0xe6e3d8,copper=0xd4803e
const pose=([x,y,z]:V3)=>new T.Vector3(x,y,z)

function texture(width:number,height:number,paint:(ctx:CanvasRenderingContext2D)=>void){
  const image=document.createElement('canvas')
  image.width=width
  image.height=height
  paint(image.getContext('2d')!)
  const t=new T.CanvasTexture(image)
  t.colorSpace=T.SRGBColorSpace
  t.anisotropy=4
  return t
}
function cells(low:boolean){
  const n=low?256:512
  return texture(n,n,g=>{
    g.scale(n/512,n/512)
    g.fillStyle='#8d8272';g.fillRect(0,0,512,512)
    g.fillStyle='#101526';g.fillRect(2,2,508,508)
    for(let i=0;i<8;i++)for(let j=0;j<10;j++){
      const x=4+i*63,y=5+j*50.2
      const v=(i*23+j*157)%19
      g.fillStyle='rgb('+(17+v)+','+(34+v)+','+(63+v*1.7)+')'
      g.beginPath()
      for(const [a,b] of [[0,7],[6,0],[55,0],[61,7],[61,41],[55,48],[6,48],[0,41]])g.lineTo(x+a,y+b)
      g.closePath()
      g.fill()
      g.strokeStyle='#7d8ea194';g.lineWidth=.9;g.stroke()
      for(let k=3;k<60;k+=3){
        g.fillStyle='#c4dcff33';g.fillRect(x+k,y+2,.7,44)
      }
      for(const row of [11,35]){
        g.fillStyle='#a6a49a'
        g.fillRect(x,y+row,63,1.2)
        g.fillStyle='#edc574'
        g.fillRect(x+58,y+row-1,5,3)
      }
    }
  })
}

// A low frequency folded surface plus fine, directional creases. There are
// no photographic samples in these maps.
function ripples(low:boolean){
  const n=low?128:256
  const pixels=new Uint8Array(n*n*4)
  const h=(a:number,b:number)=>{
    const x=tau*a/n,y=tau*b/n
    const d=Math.sin(7*x-3*y+2*Math.sin(3*y+x))+Math.cos(6*y+Math.sin(5*x+2*y))
    return .65*Math.abs(d)+.17*Math.cos(23*x+5*y+4*d)+.12*Math.sin(39*y-21*x+6*d)
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const v=new T.Vector3((h(x-1,y)-h(x+1,y))*1.6,(h(x,y-1)-h(x,y+1))*1.6,1).normalize()
    const i=(y*n+x)*4
    pixels.set([(v.x+1)*127,(v.y+1)*127,(v.z+1)*127,255],i)
  }
  const t=new T.DataTexture(pixels,n,n)
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.generateMipmaps=true
  t.magFilter=T.LinearFilter
  t.minFilter=T.LinearMipmapLinearFilter
  t.needsUpdate=true
  return t
}

// Batch static details per surface and joint. The number of draw calls is
// independent of the number of pin heads, cable bends and latch teeth.
function batch(parent:T.Group,low:boolean){
  const pieces=new Map<T.Material,T.BufferGeometry[]>()
  function put(g:T.BufferGeometry,mat:T.Material,color:number,p:V3,rotation?:T.Quaternion){
    if(rotation)g.applyQuaternion(rotation)
    g.translate(...p)
    const c=new T.Color(color),data=new Float32Array(g.getAttribute('position').count*3)
    for(let i=0;i<data.length;i+=3)c.toArray(data,i)
    g.setAttribute('color',new T.BufferAttribute(data,3))
    if(!pieces.has(mat))pieces.set(mat,[])
    pieces.get(mat)!.push(g)
  }
  function tile(mat:T.Material,c:number,p:V3,size:V3,rotation?:T.Quaternion){
    put(new T.BoxGeometry(...size),mat,c,p,rotation)
  }
  function tube(mat:T.Material,c:number,p:V3,end:V3,r:number,tip=r,n=low?6:10){
    const a=pose(p),b=pose(end),direction=b.clone().sub(a)
    const q=new T.Quaternion().setFromUnitVectors(Y,direction.normalize())
    put(new T.CylinderGeometry(tip,r,b.distanceTo(a),n),mat,c,a.lerp(b,.5).toArray(),q)
  }
  function wire(mat:T.Material,c:number,path:V3[],r=.0035){
    const arc=new T.CatmullRomCurve3(path.map(pose))
    put(new T.TubeGeometry(arc,low?6:16,r,low?4:6,false),mat,c,[0,0,0])
  }
  function build(){
    for(const [mat,pile] of pieces){
      const geometry=mergeGeometries(pile,false)
      const solid=new T.Mesh(geometry,mat)
      solid.castShadow=solid.receiveShadow=!low
      parent.add(solid)
      for(const g of pile)g.dispose()
    }
    pieces.clear()
  }
  return {put,tile,tube,wire,build}
}
type Batch=ReturnType<typeof batch>

export function saathi(low:boolean){
  const standard=(roughness:number,metalness:number,options:T.MeshStandardMaterialParameters={})=>
    new T.MeshStandardMaterial({roughness,metalness,vertexColors:true,...options})
  const metal=standard(.33,low?.35:.63)
  const paint=standard(.53,.12)
  const blanket=standard(.37,low?.25:.62,{normalMap:ripples(low),normalScale:new T.Vector2(.58,.58)})
  const glass=standard(.14,.42)
  const panel=standard(.32,.23,{map:cells(low)})
  const root=new T.Group()
  root.name='Saathi'
  const radius=.225
  const leaf=.726
  const chord=.732
  const pivot=.357
  const level=-.454
  const width=.543,depth=.662,base=-.389,top=.512
  const hinges:{inner:T.Group,outer:T.Group,side:number}[]=[]
  const seg=low?24:64
  function foil(b:Batch,colour:number,p:V3,dim:V3){
    const [w,h,d]=dim
    const g=new T.BoxGeometry(w,h,d,...dim.map(x=>Math.max(1,Math.round(x*(low?10:32)))) as V3)
    const points=g.getAttribute('position')
    const edge=.018
    for(let i=0;i<points.count;i++){
      const v=new T.Vector3().fromBufferAttribute(points,i)
      const u=v.clone().clamp(new T.Vector3(-w,-h,-d).multiplyScalar(.5).addScalar(edge),
        new T.Vector3(w,h,d).multiplyScalar(.5).subScalar(edge))
      const wrinkle=.004*Math.cos(v.x*45-v.y*31+v.z*17)*Math.sin(v.y*53-v.x*24+v.z*28)
      const n=v.sub(u).normalize()
      u.addScaledVector(n,edge+wrinkle)
      points.setXYZ(i,u.x,u.y,u.z)
    }
    g.computeVertexNormals()
    b.put(g,blanket,colour,p)
  }
  function wing(parent:T.Group,side:number){
    const inner=new T.Group(),outer=new T.Group()
    parent.add(inner)
    inner.position.set(side*pivot,level,0)
    outer.position.x=side*leaf
    inner.add(outer)
    hinges.push({inner,outer,side})
    for(const node of [inner,outer]){
      const b=batch(node,low)
      const mid=side*leaf/2
      b.tile(metal,alloy,[mid,0,0],[leaf-.01,.017,chord])
      b.put(new T.PlaneGeometry(leaf-.032,chord-.026),panel,0xffffff,[mid,.009,0],
        new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-Math.PI/2))
      b.tile(paint,0x7f8d9f,[mid,-.009,0],[leaf-.026,.003,chord-.024])
      b.tile(metal,steel,[mid,-.013,0],[leaf,.009,.025])
      for(const z of [-.212,.212]){
        b.tube(metal,steel,[0,0,z-.034],[0,0,z+.034],.02)
        b.tile(metal,gold,[side*.041,0,z],[.048,.029,.04])
        if(!low){
          b.tube(metal,carbon,[0,0,z-.039],[0,0,z-.029],.023)
          b.tube(metal,carbon,[0,0,z+.029],[0,0,z+.039],.023)
          b.tile(metal,gold,[side*.68,-.014,z],[.026,.017,.025])
        }
      }
      b.build()
    }
  }
  function port(parent:T.Group,target:boolean){
    const face=new T.Group()
    face.name='Contact face'
    parent.add(face)
    const b=batch(face,low)
    const axis=(a:number)=>new T.Quaternion().setFromAxisAngle(Z,a)
    const lathe=(profile:number[][],c:number)=>{
      const points=profile.map(([r,z])=>new T.Vector2(r,z))
      b.put(new T.LatheGeometry(points,seg),metal,c,[0,0,0],
        new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),Math.PI/2))
    }
    // Local zero marks the physical contact plane.
    lathe([[.155,-.163],[.206,-.163],[.206,-.138],[.19,-.13],[.155,-.13],[.155,-.163]],target?copper:steel)
    lathe([[.177,-.051],[.213,-.051],[.213,-.035],[.177,-.035],[.177,-.051]],steel)
    lathe([[.168,-.037],[.218,-.037],[radius,-.028],[radius,-.006],[.218,0],[.178,0],
      [.168,-.008],[.168,-.037]],target?0xc78d59:alloy)
    lathe([[.18,-.007],[.185,-.007],[.185,.0002],[.18,.0002],[.18,-.007]],carbon)
    for(let i=0;i<12;i++){
      const a=i*tau/12,x=Math.cos(a),y=Math.sin(a)
      if(i%2===0){
        b.tube(metal,alloy,[x*.19,y*.19,-.174],[x*.213,y*.213,-.035],.009)
        b.tile(metal,i%4===0?steel:gold,[x*.22,y*.22,-.095],[.027,.042,.073],axis(a))
        b.tube(metal,carbon,[x*.194,y*.194,-.151],[x*.207,y*.207,-.11],.018)
      }
      if(i%2){
        b.tube(metal,target?copper:steel,[x*.19,y*.19,-.162],[x*.201,y*.201,-.04],.019,.012)
        b.tile(metal,carbon,[x*.202,y*.202,-.044],[.029,.024,.024],axis(a))
        if(!low)b.tube(metal,alloy,[x*.19,y*.19,-.12],[Math.cos(a+.42)*.2,Math.sin(a+.42)*.2,-.046],.005)
      }
      b.tile(metal,i%4===0?carbon:alloy,[x*.222,y*.222,-.022],[.021,.04,.03],axis(a))
      for(const delta of low?[0]:[-.036,.036])
        b.tube(metal,carbon,[x*.207,y*.207,-.004],[Math.cos(a+delta)*.207,Math.sin(a+delta)*.207,.002],.005,.005,6)
    }
    for(let i=0;i<3;i++){
      const a=(i+.25)*tau/3+(target?Math.PI:0)
      const x=Math.cos(a),y=Math.sin(a)
      b.tile(metal,target?amber:alloy,[x*.157,y*.157,-.062],[.031,.091,.08],axis(a))
      b.tube(metal,target?gold:alloy,[x*.153,y*.153,-.045],[x*.079,y*.079,-.023],.058,.01,4)
      b.tube(metal,steel,[x*.19,y*.19,-.23],[x*.1,y*.1,-.073],.008)
    }
    b.build()
    return face
  }
  function body(target:boolean){
    const node=new T.Group()
    node.name=target?'Saathi B · target':'Saathi A · chaser'
    root.add(node)
    const hull=new T.Group()
    hull.name='Instrument case'
    hull.position.z=.096
    node.add(hull)
    const sensor=.077,cx=target?-.103:-.112,cy=target?.407:.418,cz=.409
    node.userData.metric={span:2*(pivot+leaf*2-.005),chord,hinge:pivot+leaf-.005,
      level:level+.0085,depth,width,base,top,sensor,cx,cy,cz}
    const face=port(node,target)
    const b=batch(hull,low)
    const y=.061
    b.tile(paint,steel,[0,y,0],[.49,.885,.6])
    foil(b,gold,[0,y,-.004],[.504,.875,.626])
    foil(b,0xe6c491,[0,y,.289],[.491,.87,.062])
    b.tile(metal,alloy,[0,base+.015,0],[width,.03,depth])
    b.tile(metal,alloy,[0,top-.013,0],[width,.026,depth])
    b.tube(metal,carbon,[0,0,.31],[0,0,.339],.218,.201,seg)
    b.tube(metal,alloy,[0,0,.332],[0,0,.346],.158,.158,seg)
    b.tube(metal,black,[0,0,.345],[0,0,.35],.084,.084,seg)
    if(target){
      b.tube(metal,gold,[0,0,.349],[0,0,.427],.099,.032,seg)
      b.tube(metal,alloy,[0,0,.425],[0,0,.436],.033)
    }else{
      b.tube(paint,pearl,[0,0,.35],[0,0,.353],.073,.073,seg)
      b.tile(paint,carbon,[0,0,.354],[.139,.009,.002])
      b.tile(paint,carbon,[0,0,.354],[.009,.139,.002])
    }
    for(const s of [-1,1]){
      // Insulated side walls with graphite radiator strips and rail brackets.
      foil(b,0x252632,[s*.249,-.052,-.018],[.046,.557,.548])
      foil(b,target?gold:0xe4ac53,[s*.249,.354,-.025],[.053,.24,.559])
      b.tile(metal,alloy,[s*.272,.232,0],[.015,.012,.56])
      b.tile(paint,target?alloy:0xb2b9bf,[s*.275,.352,-.036],[.008,.138,.213])
      for(const z of [-1,1]){
        b.tube(metal,steel,[s*.249,-.383,z*.305],[s*.249,.514,z*.305],.014)
        b.tube(metal,copper,[s*.225,.504,z*.278],[s*.225,.608,z*.278],.013)
        b.tube(metal,alloy,[s*.225,.605,z*.278],[s*.225,.619,z*.278],.022)
        for(const h of [-.185,.187]){
          b.tile(metal,steel,[s*.236,h,z*.305],[.084,.093,.037])
          b.tube(metal,carbon,[s*.235,h,z*.325],[s*.281,h,z*.365],.011,.018)
          b.tube(metal,alloy,[s*.235,h,z*.324],[s*.273,h,z*.354],.015,.016)
          if(!low){
            for(const i of [-1,1])b.tube(metal,alloy,[s*.222,h+i*.031,z*.32],[s*.222,h+i*.031,z*.331],.006)
          }
        }
        b.tile(metal,carbon,[s*.25,-.414,z*.21],[.094,.063,.072])
        b.tube(metal,alloy,[s*.248,-.426,z*.214],[s*.37,level,z*.214],.014)
      }
      // Fore and aft cameras have discrete apertures and shaded hoods.
      const x=cx+s*sensor
      b.tile(metal,carbon,[x,cy,.34],[.108,.103,.064])
      b.tile(metal,steel,[x,cy,.374],[.097,.089,.01])
      b.tube(metal,black,[x,cy,.379],[x,cy,.403],.032,.04,seg)
      b.tube(metal,alloy,[x,cy,.403],[x,cy,.407],.039,.039,seg)
      b.tube(glass,0x0c233c,[x,cy,.407],[x,cy,.408],.033,.033,seg)
      b.tube(glass,0x27568d,[x,cy,.408],[x,cy,cz],.014,.014,seg)
      // The deck includes opposed star tracker hoods and antenna feeds.
      const mount:V3=[s*.11,.52,.032*s],end:V3=[s*.156,.607,.091*s]
      b.tile(metal,steel,mount,[.135,.046,.145])
      b.tube(metal,carbon,mount,end,.073,.085,seg)
      b.tube(metal,alloy,[s*.135,.567,.063*s],end,.09,.087,seg)
      b.tube(metal,black,end,[s*.162,.617,.098*s],.079,.08,seg)
      b.tube(glass,0x1b2433,[s*.162,.617,.098*s],[s*.165,.621,.1*s],.065,.066,seg)
      b.tube(metal,steel,[s*.199,.508,-.16],[s*.199,target?.705:.683,-.16],.019)
      b.tube(metal,gold,[s*.199,.668,-.16],[s*.199,.68,-.16],.042)
      b.wire(metal,pearl,[[s*.279,.236,.195],[s*.284,.134,.128],[s*.287,.145,-.117],
        [s*.292,.088,-.163],[s*.289,-.106,-.136],[s*.282,-.162,-.05]],.004)
      b.wire(metal,copper,[[s*.281,.259,-.07],[s*.296,.236,-.026],[s*.287,.181,.146],
        [s*.297,-.11,.11],[s*.28,-.207,.205]],.003)
      for(const h of [.164,-.078])b.tile(metal,amber,[s*.285,h,.12],[.018,.022,.029])
      if(!low){
        b.wire(metal,black,[[s*.27,.51,.3],[s*.224,.51,.351],[s*.221,.39,.343],[s*.20,.30,.313]])
        b.wire(metal,alloy,[[s*.1,.565,.075],[s*.094,.572,.216],[s*.182,.568,.187],[s*.18,.51,.176]])
        for(let i=0;i<8;i++){
          b.tile(paint,carbon,[s*.278,.303+.014*i,-.036],[.008,.004,.182])
          b.tube(metal,carbon,[s*.249,-.298+i*.11,.312],[s*.249,-.298+i*.11,.327],.005)
        }
      }
      // Connector housings anchor the side harness. The upper brackets,
      // radiators and lower release shoes are separate from the blankets.
      b.tile(metal,steel,[s*.277,-.207,.205],[.025,.048,.06])
      b.tile(metal,carbon,[s*.271,-.162,-.05],[.033,.054,.072])
      b.tile(metal,alloy,[s*.269,-.256,-.198],[.031,.07,.082])
      b.tube(metal,black,[s*.267,-.256,-.198],[s*.294,-.256,-.198],.024)
      b.wire(metal,gold,[[s*.291,-.256,-.198],[s*.3,-.086,-.23],[s*.287,.021,-.224],[s*.272,.193,-.224]],.004)
      b.tile(metal,alloy,[s*.235,-.285,.319],[.081,.086,.034])
      b.tile(metal,alloy,[s*.245,.11,.317],[.08,.077,.033])
      for(const i of [-1,1]){
        b.tube(metal,steel,[s*.221,-.28+i*.014,.335],[s*.282,-.28+i*.014,.36],.006)
        b.tile(metal,steel,[s*.267,.22,i*.207],[.025,.043,.063])
        b.tile(metal,steel,[s*.281,-.24,i*.238],[.027,.046,.049])
        b.tube(metal,steel,[s*.249,-.416,i*.215],[s*.37,level,i*.22],.018)
        b.tile(metal,alloy,[s*.196,-.397,i*.214],[.093,.037,.078])
      }
      b.tube(metal,copper,[s*.22,-.41,.07],[s*.22,-.47,.07],.019)
      b.tube(metal,alloy,[s*.22,-.47,.07],[s*.22,-.48,.07],.025)
      wing(hull,s)
    }
    // The upper deck is populated asymmetrically. Distinct near, far
    // and lateral heads keep their own boresights in the flight model.
    b.tile(metal,alloy,[.098,.542,.239],[.127,.075,.088])
    b.tube(metal,carbon,[.098,.563,.217],[.098,.59,.322],.055,.074,seg)
    b.tube(metal,steel,[.098,.584,.291],[.098,.59,.326],.082,.078,seg)
    b.tube(metal,black,[.098,.59,.326],[.098,.591,.33],.068,.067,seg)
    b.tube(glass,0x263444,[.098,.591,.33],[.098,.592,.332],.037,.037,seg)
    b.tile(metal,steel,[.125,.565,-.18],[.137,.117,.102])
    b.tube(metal,target?gold:alloy,[.125,.611,-.18],[.125,.65,-.18],.079,.092,seg)
    b.tube(metal,alloy,[-.157,.507,.183],[-.157,.577,.183],.044)
    b.tube(metal,carbon,[-.157,.56,.183],[-.157,.573,.183],.052)
    b.tube(metal,gold,[-.157,.575,.183],[-.157,.59,.183],.049,.051)
    b.wire(metal,copper,[[-.16,.52,.191],[-.141,.548,.26],[-.059,.53,.265],[.094,.52,.257]],.006)
    b.wire(metal,carbon,[[.177,.524,.147],[.21,.556,.022],[.213,.551,-.113],[.18,.52,-.195]],.009)
    b.tube(metal,alloy,[.177,.322,.317],[.177,.322,.373],.036,.04,16)
    b.tube(metal,carbon,[.177,.322,.371],[.177,.322,.385],.028,.028,16)
    b.tile(metal,steel,[.223,.348,.309],[.072,.109,.043])
    const mark=standard(.68,.05,{map:texture(256,88,g=>{
      g.fillStyle='#eceae4';g.fillRect(0,0,256,88)
      g.fillStyle=target?'#116e62':'#c57121';g.fillRect(0,0,14,88)
      g.fillStyle='#111a23';g.font='bold 36px monospace';g.fillText(target?'SAATHI B':'SAATHI A',36,42)
      g.font='20px monospace';g.fillText(target?'TARGET':'CHASER',37,72)
    })})
    b.put(new T.PlaneGeometry(.3,.103),mark,0xffffff,[0,.399,-.32],new T.Quaternion().setFromAxisAngle(Y,Math.PI))
    b.tile(paint,carbon,[0,.015,-.316],[.443,.519,.031])
    for(let i=0;i<6;i++){
      const h=-.21+i*.084
      b.tile(metal,0x9c998f,[0,h,-.333],[.422,.007,.006])
    }
    for(const x of [-.14,0,.14]){
      b.tile(metal,copper,[x,.014,-.335],[.009,.513,.012])
      b.wire(metal,alloy,[[x,.239,-.34],[x+.033,.19,-.35],[x+.047,.015,-.345],[x-.03,-.09,-.345],[x,-.198,-.338]])
    }
    b.tube(metal,steel,[0,-.387,0],[0,-.433,0],.102,.087,seg)
    b.tube(metal,black,[0,-.433,0],[0,-.461,0],.084,.086,seg)
    b.build()
    return {node,face}
  }
  const a=body(false),b=body(true)
  function place(t:Pair,project:(v:V3)=>T.Vector3,basis:T.Quaternion){
    const position=({node,face}:typeof a,s:Satellite)=>{
      node.position.copy(project(s.r))
      const [w,x,y,z]=s.q
      node.quaternion.set(x,y,z,w).premultiply(basis)
      face.position.z=t.port-.5*t.stroke
    }
    position(a,t.a)
    position(b,t.b)
    for(const {inner,outer,side} of hinges){
      const angle=side*(1-t.wing)*Math.PI/2
      inner.rotation.z=angle
      outer.position.set(side*leaf,-.034*(1-t.wing),0)
      outer.rotation.z=-2*angle
    }
  }
  return {root,a:a.node,b:b.node,place}
}
