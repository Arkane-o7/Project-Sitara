import * as T from 'three/webgpu'
import {batch,ripples,texture,type Batch} from './parts'
import type {V3} from '../pilot'
import {portraitGlove} from './portrait-glove'
import {dressLimb,dressSuit,fabricNormal} from './portrait-suit'
import type {Spacewalk} from './vehicle'

const down=new T.Vector3(0,-1,0)
const half=Math.PI/2
const pearl=0xf2f0e8,light=0xfffffc,seam=0xb8bec1,stone=0x7d8992,steel=0xa1a6a9,navy=0x203043
const black=0x0a121d,ochre=0xd96014,brass=0xc49c60,green=0x117861
type Ring=[number,number,number,number?]

// Cross sections, not bone-scaled spheres. Diagonal ridges and displaced
// seams follow the pressure garment around the wearer.
function garment(levels:Ring[],low:boolean,fold:number,portrait:number){
  const count=portrait?(low?32:64):low?12:26
  const n=fold?(portrait?(low?7:15):low?2:6):1,rows=n*(levels.length-1)
  const xyz:number[]=[],uv:number[]=[],indices:number[]=[]
  for(let i=0;i<=rows;i++){
    const k=Math.min(levels.length-2,Math.floor(i/n)),u=i/n-k
    const at=(m:number)=>(levels[k][m]??0)*(1-u)+(levels[k+1][m]??0)*u
    for(let j=0;j<=count;j++){
      const a=j*Math.PI*2/count
      const y=at(0)
      const phase=.7*Math.sin(2*a+y*18)+y*128
      const q=phase+.92*Math.sin(a*4+y*21)+.32*Math.sin(y*53-a*3)
      const r=fold*(portrait?(.54*Math.sin(q)+.21*Math.sin(q*2-2*a)+.24*Math.cos(6*a+y*26)
        +.51*Math.sin(a*3+y*39+.8*Math.sin(a*2-y*8))+.23*Math.sin(11*a+71*y)):
        .56*Math.sin(phase)+.28*Math.sin(phase*2-2*a)+.16*Math.cos(6*a+y*26))
      xyz.push((at(1)+r)*Math.sin(a),y,at(3)+(at(2)+r)*Math.cos(a))
      uv.push(j/count,i/rows)
      const m=i*(count+1)+j
      if(i<rows&&j<count)indices.push(m,m+1,m+count+1,m+1,m+count+2,m+count+1)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(indices)
  g.computeVertexNormals()
  const normal=g.getAttribute('normal')
  for(let i=0;i<=rows;i++){
    const l=i*(count+1)
    const p=new T.Vector3().fromBufferAttribute(normal,l).add(new T.Vector3().fromBufferAttribute(normal,l+count)).normalize()
    normal.setXYZ(l,p.x,p.y,p.z)
    normal.setXYZ(l+count,p.x,p.y,p.z)
  }
  return g
}

type Pose=(side:number)=>{hand:T.Vector3,foot:T.Vector3,wrist?:number}

export function pressureSuit(low:boolean,portrait=0){
  const shell=(levels:Ring[],lite:boolean,fold:number)=>garment(levels,lite,fold,portrait)
  const suit=new T.Group()
  suit.name='Vihari · work suit'
  const fabric=new T.MeshStandardMaterial({vertexColors:true,roughness:.87,normalMap:portrait?fabricNormal():ripples(low),normalScale:new T.Vector2(.17,.17)})
  const alloys=new T.MeshStandardMaterial({vertexColors:true,metalness:low?.29:.56,roughness:.32})
  const rubber=new T.MeshStandardMaterial({vertexColors:true,metalness:.08,roughness:.58})
  const visor=new T.MeshStandardMaterial({vertexColors:true,metalness:low?.38:.71,roughness:.115,
      emissive:0x271100,emissiveIntensity:.7})
  const b=batch(suit,low)
  const shape=(c:number,levels:Ring[],d=.0039)=>b.put(shell(levels,low,d),fabric,c,[0,0,0])
  const ball=(b:Batch,m:T.Material,c:number,p:V3,r:V3)=>
    b.put(new T.SphereGeometry(1,low?12:24,low?8:16).scale(...r),m,c,p)
  const arc=(b:Batch,m:T.Material,c:number,p:V3,r:number,t:number,angle=-half)=>
    b.put(new T.TorusGeometry(r,t,low?5:8,low?20:42).rotateX(angle),m,c,p)
  const seg=portrait?(low?42:84):low?16:36
  shape(pearl,[[-.18,.15,.12],[-.115,.224,.176],[-.016,.229,.165],[.048,.22,.174],
    [.146,.222,.182],[.264,.244,.184],[.367,.272,.167],[.45,.256,.169],[.514,.178,.144],[.55,.14,.14]])
  shape(navy,[[-.018,.228,.176],[.001,.237,.184],[.037,.234,.182],[.05,.226,.178]],0)
  b.tile(alloys,steel,[0,.009,-.191],[.121,.064,.034])
  b.tile(rubber,navy,[0,.009,-.209],[.069,.032,.01])
  for(const s of [-1,1]){
    b.wire(fabric,seam,[[s*.114,.045,-.159],[s*.163,.178,-.132],[s*.163,.417,-.14],[s*.141,.522,-.092]],.015)
    b.wire(alloys,brass,[[s*.21,-.044,-.037],[s*.275,-.06,-.06],[s*.27,.015,-.089],[s*.20,.022,-.079]],.008)
    b.wire(rubber,stone,[[s*.096,.238,-.245],[s*.108,.103,-.238],[s*.203,.071,-.128],
      [s*.252,.088,.045],[s*.215,.162,.2]],.016)
    if(!low)for(let i=0;i<4;i++){
      b.tube(alloys,steel,[s*.195,.27+i*.044,-.105],[s*.201,.27+i*.044,-.14],.019)
      b.tile(fabric,pearl,[s*.21,.082,.035],[.096,.12,.076])
    }
  }
  // Chest control and quick disconnects.
  b.tile(alloys,seam,[0,.337,-.177],[.315,.182,.126])
  b.tile(alloys,pearl,[0,.341,-.231],[.292,.143,.035])
  b.tile(rubber,navy,[0,.365,-.254],[.231,.052,.009])
  for(let i=0;i<5;i++){
    const x=i*.045-.09
    b.tube(alloys,i===0?ochre:steel,[x,.302,-.245],[x,.302,-.269],.013)
    b.tile(rubber,i===3?ochre:seam,[x,.363,-.26],[.026,.016,.004])
  }
  // Neck ring, shell, shade and a bubble projecting over the chest.
  for(const [y,c,r] of [[.511,navy,.181],[.531,brass,.18],[.55,seam,.174]])arc(b,alloys,c,[0,y,0],r,.015)
  b.tube(rubber,stone,[0,.525,0],[0,.606,0],.173,.148,seg)
  ball(b,rubber,light,[0,.736,-.002],[.233,.235,.235])
  const cap=(m:T.Material,c:number,r:number,z:number,a:number)=>{
    const g=new T.SphereGeometry(r,seg,portrait?(low?24:48):low?10:20,0,Math.PI*2,0,a).rotateX(-half).scale(1,.935,.925)
    b.put(g,m,c,[0,.731,z])
  }
  cap(alloys,stone,.242,-.015,1.22)
  cap(rubber,navy,.242,-.027,1.14)
  cap(visor,0xb97835,.239,-.046,1.057)
  const ring=new T.TorusGeometry(.214,.011,low?6:10,seg).scale(1,.925,1)
  b.put(ring,alloys,brass,[0,.731,-.146])
  b.put(new T.TorusGeometry(.224,.019,low?6:10,seg,Math.PI).scale(1,.947,1),fabric,seam,[0,.738,-.122])
  b.tile(fabric,pearl,[0,.938,-.096],[.243,.049,.117])
  b.wire(fabric,pearl,[[-.229,.813,-.128],[-.18,.911,-.113],[0,.971,-.093],[.18,.911,-.113],[.229,.813,-.128]],.019)
  for(const s of [-1,1]){
    b.wire(alloys,stone,[[s*.213,.664,-.115],[s*.231,.726,.03],[s*.19,.737,.128],[s*.137,.629,.153]],.017)
    b.tile(alloys,seam,[s*.247,.802,-.055],[.018,.135,.16])
    b.tile(fabric,seam,[s*.256,.798,-.055],[.008,.128,.144])
    for(const y of [.748,.846])for(const z of [-.108,.003])
      b.tube(alloys,stone,[s*.253,y,z],[s*.265,y,z],.008)
    for(const y of [.783,.796,.809])b.tile(alloys,steel,[s*.261,y,-.063],[.007,.006,.081])
  }
  b.tile(alloys,stone,[0,.944,-.157],[.138,.022,.012])
  for(const s of [-1,1]){
    b.tile(fabric,pearl,[s*.213,.812,-.057],[.077,.145,.184])
    b.tile(alloys,stone,[s*.215,.817,-.152],[.068,.118,.01])
    if(s===1){
      b.tile(fabric,seam,[.226,.817,-.18],[.069,.068,.068])
      b.tube(alloys,stone,[.226,.817,-.2],[.226,.817,-.224],.035,.03,seg)
      b.tube(alloys,black,[.226,.817,-.224],[.226,.817,-.229],.023,.023,seg)
    }
    for(let i=0;i<2;i++){
      const y=.781+.07*i,x=s*.215
      b.tube(alloys,pearl,[x,y,-.149],[x,y,-.17],.031,.027,seg)
      b.tube(alloys,i?black:0xd7e8ed,[x,y,-.17],[x,y,-.174],.021,.021,seg)
    }
  }
  // Thermal cover with fabric ridges. The assist pack fits around the
  // life support pack. Each side tower has three banks of four jets.
  b.put(shell([[-.145,.238,.105,.321],[-.113,.282,.14,.325],[.04,.281,.155,.33],
    [.39,.276,.152,.325],[.621,.271,.143,.316],[.664,.226,.115,.312]],low,.0024),fabric,seam,[0,0,0])
  b.tile(fabric,pearl,[0,.263,.431],[.439,.734,.1])
  b.tile(fabric,light,[0,.16,.478],[.411,.48,.03])
  for(const y of [-.1,.084,.408,.579]){
    b.tile(fabric,seam,[0,y,.495],[.43,.019,.012])
    b.tile(alloys,steel,[0,y,.504],[.085,.023,.009])
  }
  b.tile(fabric,light,[0,.5,.478],[.373,.146,.024])
  const badge=new T.MeshStandardMaterial({vertexColors:true,roughness:.77,map:texture(384,128,g=>{
    g.fillStyle='#ebeae6';g.fillRect(0,0,384,128)
    g.fillStyle='#eb721f';g.fillRect(0,5,15,114)
    g.fillStyle='#0b685e';g.fillRect(20,5,15,114)
    g.fillStyle='#172a40';g.font='bold 63px sans-serif';g.fillText('VIHARI',58,69)
    g.font='27px monospace';g.fillText('01  /  EVA',61,109)
  })})
  b.put(new T.PlaneGeometry(.315,.105),badge,0xffffff,[0,.495,.491])
  for(const s of [-1,1]){
    const x=.264*s
    b.tile(fabric,light,[x,.17,.363],[.091,.563,.191])
    for(const y of [-.03,.08,.275,.39]){
      b.tile(alloys,seam,[x,y,.455],[.099,.015,.025])
      b.tile(alloys,steel,[x+s*.05,y,.392],[.016,.016,.15])
    }
    b.tile(alloys,steel,[s*.201,.072,.213],[.29,.03,.064])
    b.tube(alloys,stone,[s*.302,.067,.226],[s*.302,.506,.222],.023)
    for(let i=0;i<3;i++){
      b.tile(alloys,seam,[s*.215,.212+i*.034,.485],[.023,.024,.019])
    }
    b.tile(fabric,seam,[x,.142,.46],[.057,.378,.012])
    for(const y of [-.103,.172,.447]){
      b.tile(alloys,steel,[x,y,.38],[.106,.081,.176])
      for(const d of [-1,1]){
        b.tube(alloys,black,[x+d*.022,y,.468],[x+d*.022,y,.48],.011,.014)
        b.tube(alloys,navy,[x+s*.049,y,.385+d*.037],[x+s*.063,y,.385+d*.037],.01,.015)
      }
    }
    b.tile(alloys,stone,[s*.124,-.062,.494],[.086,.043,.013])
    for(let n=0;n<4;n++)b.tile(alloys,steel,[s*.124,n*.008-.074,.503],[.074,.004,.005])
    b.wire(fabric,pearl,[[s*.157,.025,.127],[s*.283,.075,.128],[s*.301,.317,.123],[s*.215,.505,.235]],.029)
    b.tile(fabric,seam,[s*.179,.159,.497],[.025,.452,.007])
    b.tile(fabric,ochre,[s*.178,.324,.503],[.023,.041,.006])
  }
  if(portrait)dressSuit(b,fabric,alloys,rubber,portrait)
  b.build()

  function joint(name:string,p:V3){
    const node=new T.Group()
    node.name=name
    node.position.set(...p)
    suit.add(node)
    return node
  }
  function limb(s:number){
    const shoulder=joint('Shoulder',[s*.281,.417,.003]), elbow=joint('Elbow',[0,0,0])
    const hip=joint('Hip',[s*.136,-.103,0]),knee=joint('Knee',[0,0,0])
    const thigh=batch(hip,low),calf=batch(knee,low),arm=batch(shoulder,low),fore=batch(elbow,low)
    ball(arm,fabric,light,[0,0,0],[.132,.127,.123])
    arm.put(shell([[-.303,.086,.085],[-.25,.095,.088],[-.18,.097,.099],
      [-.12,.101,.102],[-.064,.117,.106],[0,.119,.114]],low,.007),fabric,pearl,[0,0,0])
    arm.tube(fabric,ochre,[0,-.131,0],[0,-.088,0],.111,.117,seg)
    arm.tube(fabric,green,[0,-.163,0],[0,-.145,0],.108,.11,seg)
    arc(arm,alloys,seam,[0,-.06,0],.117,.011)
    ball(fore,fabric,seam,[0,0,0],[.094,.093,.092])
    fore.put(shell([[-.295,.071,.068],[-.225,.075,.074],[-.142,.088,.084],
      [-.066,.093,.093],[0,.09,.088]],low,.0062),fabric,light,[0,0,0])
    for(const [y,c] of [[-.244,steel],[-.263,navy],[-.28,brass]])arc(fore,alloys,c,[0,y,0],.076,.011)
    if(s<0){
      fore.tile(rubber,ochre,[s*.083,-.157,0],[.016,.147,.122])
      fore.tile(fabric,pearl,[s*.095,-.157,0],[.012,.114,.096])
      for(let i=0;i<6;i++)fore.tile(rubber,stone,[s*.101,-.12-i*.015,0],[.003,.004,.075])
    }
    const wrist=portrait?portraitGlove(elbow,s,low,fabric,rubber):undefined
    if(!wrist){
      ball(fore,fabric,pearl,[0,-.337,0],[.069,.087,.072])
      for(let i=0;i<4;i++){
        const z=(i-1.5)*.03,y=-.451+Math.abs(i-1)*.009
        fore.tube(fabric,pearl,[0,-.37,z],[-s*.012,y,z],.021,.017)
        fore.tube(rubber,stone,[-s*.012,y,z],[-s*.04,y-.013,z],.018,.014)
        if(!low)ball(fore,rubber,stone,[-s*.04,y-.013,z],[.014,.015,.015])
      }
      fore.tube(fabric,light,[-s*.034,-.318,-.042],[-s*.071,-.382,-.076],.027,.022)
    }
    ball(thigh,fabric,pearl,[0,0,0],[.133,.131,.148])
    thigh.put(shell([[-.393,.098,.112],[-.327,.106,.122],[-.227,.117,.13],
      [-.115,.126,.131],[0,.127,.144]],low,.0078),fabric,pearl,[0,0,0])
    arc(thigh,alloys,stone,[0,-.063,0],.132,.012)
    thigh.tile(fabric,seam,[s*.108,-.212,0],[.067,.183,.173])
    thigh.tile(fabric,pearl,[s*.143,-.198,0],[.022,.142,.161])
    thigh.tile(fabric,light,[s*.157,-.154,0],[.011,.051,.169])
    ball(calf,fabric,seam,[0,0,0],[.111,.122,.127])
    calf.put(shell([[-.417,.085,.122],[-.338,.091,.107],[-.247,.103,.117],
      [-.183,.114,.129],[-.091,.108,.12],[0,.106,.113]],low,.0064),fabric,light,[0,0,0])
    ball(calf,fabric,pearl,[0,-.009,-.097],[.099,.118,.053])
    calf.tube(fabric,ochre,[0,-.201,0],[0,-.163,0],.129,.13,seg)
    arc(calf,rubber,stone,[0,-.347,0],.11,.013)
    ball(calf,fabric,seam,[0,-.42,-.049],[.109,.076,.177])
    calf.tile(rubber,stone,[0,-.48,-.051],[.211,.046,.347])
    for(let i=0;i<8;i++)calf.tile(rubber,navy,[0,-.504,i*.041-.197],[.183,.01,.025])
    if(portrait)dressLimb(s,arm,fore,thigh,calf,fabric,alloys,rubber,portrait)
    for(const group of [arm,fore,thigh,calf])group.build()
    function bend(at:T.Group,end:T.Group,aim:T.Vector3,hint:T.Vector3,a:number,d:number){
      const ray=aim.sub(at.position)
      const len=T.MathUtils.clamp(ray.length(),Math.abs(a-d)+.002,a+d-.002)
      const line=ray.normalize(),along=(len*len+a*a-d*d)/(2*len)
      const elbow=hint.projectOnPlane(line).normalize().multiplyScalar(Math.sqrt(Math.max(0,a*a-along*along)))
        .addScaledVector(line,along)
      end.position.copy(at.position).add(elbow)
      at.quaternion.setFromUnitVectors(down,elbow.clone().normalize())
      end.quaternion.setFromUnitVectors(down,line.multiplyScalar(len).sub(elbow).normalize())
    }
    function pose(target:Pose){
      const {hand,foot,wrist:angle}=target(s)
      wrist?.(angle??0)
      bend(shoulder,elbow,hand,new T.Vector3(s*.74,-.62,.23),.3,.445)
      bend(hip,knee,foot,new T.Vector3(.12*s,0,-1),.383,.49)
    }
    function operate(v:Spacewalk,lever:T.Vector3){
      const open=T.MathUtils.smoothstep(v.egress,.68,1)
      const glide=Math.min(.85,v.speed*2)
      const grip=v.mode==='servicing'?T.MathUtils.smoothstep(v.work,0,.16)*(1-T.MathUtils.smoothstep(v.work,.8,1)):v.mode==='panel'?.18:0
      const rest=new T.Vector3(s*(.354+.1*open),-.156+.25*open+.055*glide,-.346-.071*open)
      const switchAt=(s>0?lever.clone():new T.Vector3(.178,6.675,2.093))
        .sub(suit.position).applyQuaternion(suit.quaternion.clone().invert())
      switchAt.z+=.022
      const hand=rest.lerp(switchAt,grip)
      bend(shoulder,elbow,hand,new T.Vector3(s*(.18+.68*open),-.94,.22),.3,.445)
      const lean=open*(s<0?.19:.073)+.15*glide
      const foot=new T.Vector3(s*(.158+.095*open),-.965+.116*open+.086*glide,lean)
      bend(hip,knee,foot,new T.Vector3(.12*s,0,-1),.383,.49)
    }
    return {pose,operate}
  }
  const left=limb(-1),right=limb(1)
  return {suit,visor,
    pose(target:Pose){left.pose(target);right.pose(target)},
    update(v:Spacewalk,tip:T.Vector3){left.operate(v,tip);right.operate(v,tip)}}

}
