import * as T from 'three/webgpu'
import type {V3} from '../pilot'
import {texture,type Batch} from './parts'

const tau=Math.PI*2
const white=0xf8f6ed,grey=0xd5d9db,border=0x7b828a,aluminium=0xabb7c6,graphite=0x30353b
const orange=0xe75618,black=0x10181f,green=0x13765a,brass=0xc69b58,steel=0x52606b

// Small woven surface relief. Long creases belong to the actual pressure
// garment. The surface pattern handles the shorter wrinkles between stitches.
let cloth:T.DataTexture|undefined
export function fabricNormal(){
  if(cloth)return cloth
  const side=384
  const data=new Uint8Array(side*side*4)
  const field=new Float32Array(side*side)
  let seed=17
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
  for(let y=0;y<side;y++)for(let x=0;x<side;x++){
    const u=tau*x/side,v=tau*y/side,a=2*u+6*Math.cos(3*v-u),b=v+1.2*Math.cos(4*u+2*v)
    const h=.24*Math.sin(7*a+3*Math.sin(2*v))+.46*Math.sin(18*v+1.6*Math.sin(2*a))+
      .14*Math.cos(17*b+3*Math.sin(4*u))+.11*Math.cos(97*u)*Math.cos(96*v)
    field[y*side+x]=h+.19*random()
  }
  const at=(x:number,y:number)=>field[(y+side)%side*side+(x+side)%side]
  const n=new T.Vector3()
  for(let y=0;y<side;y++)for(let x=0;x<side;x++){
    n.set(at(x-1,y)-at(x+1,y),at(x,y-1)-at(x,y+1),1).normalize()
    data.set([127.5*(n.x+1),127.5*(n.y+1),127.5*(n.z+1),255],4*(y*side+x))
  }
  cloth=new T.DataTexture(data,side,side)
  cloth.wrapS=cloth.wrapT=T.RepeatWrapping
  cloth.minFilter=T.LinearMipmapLinearFilter
  cloth.magFilter=T.LinearFilter
  cloth.anisotropy=4
  cloth.generateMipmaps=true
  cloth.needsUpdate=true
  return cloth
}

export function dressSuit(b:Batch,fabric:T.Material,metal:T.Material,trim:T.Material,number:number){
  // Machined visor lip, sun screen slides, pressure locks, split hood panels.
  const vector=(p:V3)=>new T.Vector3(...p)
  const arc=(m:T.Material,c:number,r:number,size:number,z:number,y:number,sweep=tau,start=0,stretch=1)=>{
    const g=new T.TorusGeometry(r,size,10,80,sweep).rotateZ(start).scale(1,stretch,1)
    b.put(g,m,c,[0,y,z])
  }
  arc(trim,black,.213,.014,-.155,.732,tau,0,.932)
  arc(metal,aluminium,.218,.008,-.161,.732,tau,0,.935)
  arc(metal,brass,.206,.004,-.161,.732,tau,0,.935)
  arc(fabric,white,.224,.015,-.145,.732,3.32,-.084,.94)
  arc(trim,graphite,.226,.005,-.154,.732,2.74,.19,.936)
  for(let i=0;i<22;i++){
    const u=.2+i*2.74/21,x=.226*Math.cos(u),y=.732+.211*Math.sin(u)
    b.tube(metal,i%3===0?black:grey,[x,y,-.157],[x,y,-.166],.0035,.0033,8)
  }
  // Rectangular helmet camera, ridged protective housing and filter rings.
  b.tile(trim,graphite,[0,.965,-.128],[.172,.069,.113])
  b.tile(metal,grey,[0,.976,-.141],[.153,.054,.078])
  b.tile(trim,black,[0,.973,-.187],[.133,.04,.014])
  for(const x of [-.03,.03]){
    b.tube(metal,aluminium,[x,.973,-.194],[x,.973,-.205],.019,.018,24)
    b.tube(trim,black,[x,.973,-.205],[x,.973,-.21],.014,.013,24)
    b.tube(metal,0x2a627a,[x,.973,-.21],[x,.973,-.212],.01,.01,24)
  }
  b.tile(trim,orange,[.068,.975,-.19],[.009,.009,.007])
  for(const s of [-1,1]){
    b.wire(fabric,grey,[[.058*s,.978,-.096],[.13*s,.942,.027],[.197*s,.865,.07],[.232*s,.76,.066]],.009)
    b.wire(fabric,white,[[s*.134,.585,-.088],[s*.174,.564,-.039],[s*.206,.59,.056],[s*.237,.713,.074]],.012)
    for(const [x,r,c] of [[.232,.077,border],[.251,.067,grey],[.261,.045,black],[.266,.037,aluminium]]){
      b.tube(metal,c,[x*s,.69,-.033],[(x+.014)*s,.69,-.033],r,r,28)
    }
    b.tile(trim,orange,[s*.196,.619,-.139],[.035,.034,.027])
    b.tile(metal,grey,[s*.226,.809,-.178],[.078,.12,.021])
    for(const dy of [-.029,.029]){
      const y=.808+dy
      for(const [z,r,c] of [[-.19,.027,black],[-.197,.021,aluminium],[-.202,.018,0x394954],[-.205,.013,white]]){
        b.tube(metal,c,[s*.228,y,z],[s*.228,y,z-.006],r,r,24)
      }
    }
    for(let k=0;k<6;k++){
      const y=.18+k*.038
      b.tile(metal,graphite,[s*.202,y,-.143],[.036,.023,.054])
      b.tile(fabric,k===4?orange:grey,[s*.206,y,-.169],[.039,.021,.013])
    }
    // Elbow-friendly slack hose, banded protective overbraid.
    const path:V3[]=[[s*.114,.222,-.257],[s*.139,.142,-.258],[s*.206,.096,-.195],[s*.27,.005,-.045],[s*.28,.041,.13],[s*.276,.264,.215]]
    const pipe=new T.CatmullRomCurve3(path.map(vector))
    b.put(new T.TubeGeometry(pipe,52,.021,12,false),trim,graphite,[0,0,0])
    for(let i=0;i<32;i++){
      const k=(i+.5)/32
      b.tube(metal,i===1||i===30?brass:aluminium,pipe.getPointAt(k-.008).toArray(),
        pipe.getPointAt(k+.008).toArray(),.022,.022,12)
    }
    // Locking quick disconnects, cable keepers and raised knee-area anchors.
    for(const [y,x] of [[.205,.117],[.09,.095]]){
      for(const [z,r,c] of [[-.16,.047,graphite],[-.208,.043,aluminium],[-.223,.038,s>0?orange:0x396e90],[-.238,.034,steel],[-.251,.026,black]]){
        b.tube(metal,c,[s*x,y,z],[s*x,y,z-(z===-.16?.053:.016)],r,r,22)
      }
    }
    b.tile(fabric,white,[s*.198,.041,-.099],[.07,.096,.106])
    b.wire(fabric,grey,[[s*.224,-.04,-.076],[s*.245,-.068,-.118],[s*.242,-.11,-.052],[s*.211,-.124,.021]],.014)
    for(let i=0;i<5;i++)b.tile(metal,graphite,[s*.077,.299+i*.017,-.258],[.06,.003,.01])
  }
  // A project insignia only. These are fictional characters and hardware.
  const patch=new T.MeshStandardMaterial({vertexColors:true,roughness:.82,map:texture(512,128,g=>{
    g.fillStyle='#102134';g.fillRect(0,0,512,128)
    g.lineWidth=5;g.strokeStyle='#8096aa';g.strokeRect(6,6,500,116)
    g.fillStyle='#f9f7ee'
    g.font='bold 69px sans-serif'
    g.fillText('SITARA',28,90)
    g.fillStyle='#ffb571';g.fillText('0'+number,389,90)
    for(const [i,c] of [orange,white,green].entries()){
      g.fillStyle='#'+c.toString(16).padStart(6,'0')
      g.fillRect(320,30+i*23,46,20)
    }
  })})
  b.put(new T.PlaneGeometry(.246,.061),patch,white,[0,.437,-.197],
    new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),Math.PI))
}

export function dressLimb(side:number,arm:Batch,fore:Batch,thigh:Batch,leg:Batch,
  fabric:T.Material,metal:T.Material,trim:T.Material,number:number){
  const ring=(b:Batch,r:number,y:number,c:number,t=.005)=>{
    const torus=new T.TorusGeometry(r,t,7,40).rotateX(-Math.PI/2)
    b.put(torus,metal,c,[0,y,0])
  }
  for(const [y,c] of [[-.008,grey],[-.024,white],[-.068,grey]]){
    ring(fore,.094,y,c,.006)
    ring(leg,.111,y,c,.006)
  }
  for(const [y,c] of [[-.17,border],[-.146,grey],[-.085,grey],[-.058,border]])ring(arm,.112,y,c)
  for(const [y,c] of [[-.235,aluminium],[-.252,black],[-.273,orange],[-.288,grey]])ring(fore,.081,y,c,.006)
  for(const [y,c] of [[-.134,grey],[-.162,border],[-.205,grey],[-.235,grey]])ring(leg,.126,y,c,.004)
  bellow(thigh,.127,-.124)
  bellow(thigh,.109,-.30)
  function bellow(b:Batch,r:number,y:number){
    ring(b,r,y,border,.004)
    ring(b,r+.001,y+.009,grey,.008)
  }
  fore.tile(trim,graphite,[side*.079,-.211,-.043],[.044,.075,.053])
  fore.tile(metal,aluminium,[side*.1,-.211,-.046],[.016,.066,.049])
  for(let j=0;j<3;j++)fore.tile(trim,black,[side*.111,-.227+j*.016,-.045],[.006,.004,.039])
  const leader=number===1
  arm.tube(fabric,leader?orange:number===2?green:0x445677,[0,-.123,0],[0,-.092,0],.115,.119,36)
  // Side pocket flap, edge piping, keeper loops, boot ribs and tread wraps.
  for(const d of [-1,1]){
    thigh.wire(fabric,grey,[[.127*side,-.14,.066*d],[.16*side,-.17,.074*d],[.155*side,-.265,.07*d],[.14*side,-.293,.057*d]],.007)
    fore.wire(fabric,grey,[[.091*side,-.07,.028*d],[.091*side,-.128,.031*d],[.076*side,-.222,.038*d]],.006)
    leg.wire(trim,steel,[[.112*d,-.27,-.02],[.095*d,-.372,-.092],[.089*d,-.397,-.169],[.075*d,-.461,-.212]],.011)
    leg.wire(fabric,grey,[[.111*d,-.25,-.03],[.099*d,-.334,-.07],[.108*d,-.406,-.054]],.008)
  }
  thigh.tile(fabric,grey,[.158*side,-.164,0],[.014,.052,.158])
  thigh.tile(trim,steel,[.17*side,-.186,0],[.011,.042,.018])
  thigh.tile(fabric,white,[.171*side,-.233,0],[.01,.031,.11])
  leg.tile(trim,graphite,[0,-.452,-.197],[.17,.035,.033])
  for(let i=-2;i<=2;i++)leg.tile(metal,steel,[i*.031,-.454,-.215],[.006,.031,.004])
}
