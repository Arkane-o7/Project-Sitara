import * as T from 'three/webgpu'
import {batch,cells,ripples,texture} from './parts'
import {pressureSuit} from './pressure-suit'
import type {Spacewalk} from './vehicle'
import type {V3} from '../pilot'

const Y=new T.Vector3(0,1,0)
const tau=Math.PI*2
const white=0xe5e5df,alloy=0xadb8c2,steel=0x798998,rail=0xd97e2d,stone=0x475667
const gold=0xc89649,gap=0x10171d,foam=0xb5b7af,moss=0x118f74
const turn=(angle:number)=>new T.Quaternion().setFromAxisAngle(Y,angle)
const polar=(a:number,y:number,r:number):V3=>[r*Math.sin(a),y,r*Math.cos(a)]

// Original side airlock and unfolding power experiment on a lab in the
// structural size class of ISRO's January 2026 BAS-01 EOI. No station visit.
export function laboratory(low:boolean){
  const root=new T.Group()
  root.name='Anvesh'
  const steelwork=new T.MeshStandardMaterial({vertexColors:true,metalness:low?.31:.58,roughness:.38})
  const fabric=new T.MeshStandardMaterial({vertexColors:true,normalMap:ripples(low),roughness:.56,
    metalness:low?.14:.33,normalScale:new T.Vector2(.28,.28)})
  const shell=new T.MeshStandardMaterial({vertexColors:true,roughness:.51,metalness:.15,side:T.DoubleSide})
  const cell=new T.MeshStandardMaterial({vertexColors:true,map:cells(low),metalness:.3,roughness:.43})
  const b=batch(root,low)
  const segments=low?40:90,seg=low?10:20
  const half=.372
  function lathe(profile:number[][],start=0,arc=tau){
    return new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),Math.max(4,Math.round(segments*arc/tau)),start,arc)
  }
  function band(c:number,y:number,r:number,h:number,split=false){
    const profile=[[r-.04,y-h/2],[r,y-h/2+.011],[r,y+h/2-.011],[r-.04,y+h/2]]
    b.put(split?lathe(profile,half,tau-2*half):lathe(profile),steelwork,c,[0,0,0])
  }
  b.put(lathe([[2.016,0],[2.016,.21],[1.325,.51],[.86,.53]]),steelwork,stone,[0,0,0])
  const hull=new T.Group()
  hull.name='Pressure structure'
  root.add(hull)
  const skin=batch(hull,low)
  skin.put(lathe([[.001,.5],[1.49,.5],[1.7,.604],[1.88,.859],[1.90,.99]]),shell,white,[0,0,0])
  skin.put(lathe([[1.9,.99],[1.9,3.37]],half,tau-2*half),shell,white,[0,0,0])
  skin.put(lathe([[1.9,3.37],[1.9,7.084],[1.866,7.268],[1.55,7.82],[1.23,8.09],
    [.77,8.23],[.77,8.5],[.001,8.5]]),shell,white,[0,0,0])
  skin.build()
  for(const [y,r] of [[.13,2.038],[.982,1.94],[3.37,1.94],[5.71,1.94],[7.079,1.94],[8.31,.815]]){
    band(alloy,y,r,.087)
    band(stone,y,r+.007,.026)
    for(let j=0;j<(low?16:32);j++){
      const a=j*tau/(low?16:32)
      b.tile(steelwork,steel,polar(a,y,r+.019),[.056,.099,.039],turn(a))
    }
  }
  for(let j=0;j<16;j++){
    const a=tau*j/16,c=[white,0xd7dcd9,0xf2eee4,0xdfe3e1][j%4]
    if(j!==0){
      for(const [y,h] of [[2.16,2.2],[4.54,2.1],[6.38,1.16]]){
        if((j===4||j===12)&&y===4.54)continue
        const arc=.36
        b.put(lathe([[1.90,y-h/2],[1.933,y-h/2+.048],[1.933,y+h/2-.035],[1.9,y+h/2]],a-arc/2,arc),
          j%4===2?fabric:shell,c,[0,0,0])
        b.tile(steelwork,steel,polar(a+.192,y,1.939),[.024,h+.02,.034],turn(a+.192))
        if(!low)for(const d of [-1,1])for(let i=0;i<4;i++)
          b.tile(steelwork,alloy,polar(a+.158*d,y+h*(i/3-.45)*.92,1.935),[.052,.056,.02],turn(a+.158*d))
      }
    }
    if(j%2){
      b.tube(steelwork,stone,polar(a,.208,1.985),polar(a,.68,1.607),.048)
      b.tube(steelwork,steel,polar(a,7.114,1.908),polar(a,7.817,1.575),.025)
      b.tile(steelwork,stone,polar(a,7.112,1.946),[.124,.09,.057],turn(a))
    }
    b.tile(steelwork,steel,polar(a,8.409,.787),[.09,.137,.102],turn(a))
  }
  for(const y of [1.364,2.172,3.634,4.662,6.537,6.793]){
    const a=1.13+.044*Math.sin(y*27)
    for(const s of [-1,1]){
      if(y<3.7&&s<0)continue
      b.tile(fabric,y>6?foam:white,polar(s*a,y,1.984),[.425,.211,.147],turn(a*s))
      b.tile(steelwork,steel,polar(s*a,y+.058,2.061),[.231,.059,.02],turn(a*s))
    }
  }
  // Separable thermal covers and lines clipped to the pressure shell.
  for(const s of [-1,1]){
    for(let n=0;n<(low?2:4);n++){
      const a=s*(.724+n*.038)
      b.wire(steelwork,n===1?gold:stone,[
        polar(a,.8,1.91),polar(a,1.554,1.984),polar(a,3.22,1.964),polar(a,4.114,1.993),
        polar(a+s*.13,4.7,2.004),polar(a+s*.123,6.25,1.98),polar(a+s*.163,7.18,1.97)
      ],.017)
    }
    for(let i=0;i<8;i++)
      b.tile(steelwork,alloy,polar(s*(i<5?.777:.903),1.25+i*.813,1.995),[.284,.04,.056],turn(s*(i<5?.777:.903)))
    for(const y of [1.48,2.54,3.619,4.698,5.777,6.856]){
      const a=s*.478
      const p=polar(a,y,2.069),q=polar(a,y+.724,2.069)
      for(const h of [y,y+.724]){
        b.tube(steelwork,rail,polar(a,h,1.929),polar(a,h,2.071),.031)
        b.tile(steelwork,steel,polar(a,h,1.946),[.132,.107,.04],turn(a))
      }
      b.tube(steelwork,rail,p,q,.022,.022,low?8:14)
    }
  }
  // Open rectangular tunnel. Two arc doors retract around the outside,
  // leaving a 1.38 by 2.32 m opening for the pressure suit and its pack.
  b.tile(shell,gap,[0,2.18,.16],[1.45,2.45,.12])
  const doors:T.Group[]=[]
  for(const s of [-1,1]){
    const r=s*.707
    b.tile(shell,stone,[r,2.18,.997],[.042,2.37,1.57])
    b.tile(steelwork,alloy,[r,2.18,1.784],[.053,2.41,.09])
    b.tile(shell,stone,[0,2.18+s*1.187,1.055],[1.41,.042,1.682])
    for(let i=0;i<6;i++){
      b.tile(steelwork,steel,[s*.676,2.18,.34+i*.277],[.027,2.316,.055])
      b.tile(steelwork,steel,[0,2.18+s*1.153,.34+i*.277],[1.35,.052,.052])
    }
    for(const y of [1.24,3.07])b.tile(steelwork,alloy,[s*.638,y,1.636],[.068,.255,.037])
    const door=new T.Group()
    const skin=batch(door,low)
    const d=s<0?-half:0
    skin.put(lathe([[1.845,1.006],[1.916,1.006],[1.916,3.352],[1.845,3.352],[1.845,1.006]],d,half),shell,white,[0,0,0])
    skin.tile(steelwork,alloy,[s*.033,2.18,1.916],[.066,2.343,.045])
    skin.tube(steelwork,rail,[s*.127,1.937,1.964],[s*.127,2.415,1.964],.026)
    for(const y of [1.937,2.415])skin.tube(steelwork,steel,[s*.127,y,1.89],[s*.127,y,1.964],.029)
    skin.build()
    doors.push(door)
    root.add(door)
  }
  // Upper worksite. The plug, handrail and hinged lever form a single
  // visual target whether the operator flies manually or uses guidance.
  const sign=new T.MeshStandardMaterial({vertexColors:true,roughness:.65,map:texture(512,136,g=>{
    g.fillStyle='#e1e7e7';g.fillRect(0,0,512,136)
    g.fillStyle='#132132';g.font='bold 66px sans-serif';g.fillText('ANVESH',21,77)
    g.font='25px monospace';g.fillText('ORBITAL LAB  /  01',24,115)
    g.fillStyle='#e17627';g.fillRect(413,22,71,26)
    g.fillStyle='#18805f';g.fillRect(413,74,71,26)
  })})
  b.put(new T.PlaneGeometry(.703,.187),sign,0xffffff,[-.242,5.334,1.961])
  b.tile(steelwork,steel,[.24,6.54,1.903],[.828,.67,.182])
  b.tile(shell,stone,[.24,6.558,2.004],[.701,.553,.033])
  b.tile(steelwork,rail,[.24,6.79,2.021],[.668,.037,.029])
  for(const x of [.01,.128,.246]){
    b.tube(steelwork,steel,[x,6.464,2.018],[x,6.464,2.065],.048,.051,seg)
    b.tube(shell,gap,[x,6.464,2.064],[x,6.464,2.075],.033,.033,seg)
    b.wire(steelwork,gap,[[x,6.464,2.07],[x,6.34,2.139],[x-.055,6.107,2.028],[x-.048,5.704,1.967]],.019)
  }
  b.tube(steelwork,rail,[.048,6.675,2.093],[.309,6.675,2.093],.021)
  for(const x of [.048,.309])b.tube(steelwork,steel,[x,6.675,2.022],[x,6.675,2.094],.025)
  const handle=new T.Group()
  root.add(handle)
  handle.position.set(.47,6.59,2.061)
  const lever=batch(handle,low)
  lever.tile(steelwork,alloy,[0,.046,0],[.042,.182,.043])
  lever.tile(steelwork,rail,[0,.146,0],[.133,.046,.06])
  lever.build()
  const indicator=new T.MeshBasicMaterial({color:0xff963b})
  const bulb=new T.Mesh(new T.CylinderGeometry(.034,.034,.018,12).rotateX(Math.PI/2),indicator)
  bulb.position.set(.467,6.36,2.034)
  root.add(bulb)
  b.build()
  const arrays:T.Group[]=[]
  const leaves:{leaf:T.Group,index:number,s:number}[]=[]
  for(const s of [-1,1]){
    const axle=new T.Group()
    root.add(axle)
    arrays.push(axle)
    axle.position.set(s*1.958,4.63,0)
    const motor=batch(axle,low)
    motor.tube(steelwork,steel,[-s*.15,0,0],[s*.114,0,0],.188,.156,seg)
    motor.tube(steelwork,gold,[s*.071,0,0],[s*.126,0,0],.169,.147,seg)
    motor.tube(steelwork,stone,[s*.104,-.829,0],[s*.104,.829,0],.037)
    motor.build()
    for(let i=0;i<4;i++){
      const leaf=new T.Group()
      axle.add(leaf)
      leaves.push({leaf,index:i,s})
      const frame=batch(leaf,low)
      frame.tile(steelwork,stone,[0,0,0],[.916,1.573,.026])
      frame.put(new T.PlaneGeometry(.875,1.493),cell,0xffffff,[0,0,.015])
      frame.put(new T.PlaneGeometry(.858,1.495),cell,0x898782,[0,0,-.015],turn(Math.PI))
      for(const d of [-1,1]){
        frame.tile(steelwork,alloy,[d*.454,0,0],[.016,1.584,.043])
        frame.tile(steelwork,alloy,[0,d*.781,0],[.924,.02,.044])
        for(let j=0;j<3;j++)frame.tile(steelwork,gold,[d*.462,j*.63-.63,0],[.029,.095,.035])
      }
      frame.build()
    }
  }
  const {suit,update}=pressureSuit(low)
  root.add(suit)
  const reel=new T.Group()
  const mount=batch(reel,low)
  mount.tile(steelwork,stone,[0,0,-.073],[.16,.14,.195])
  mount.tube(steelwork,rail,[-.09,0,0],[.09,0,0],.067,.067,seg)
  mount.build()
  root.add(reel)
  // A tension-dependent arc between the guide and the suit harness.
  const path=new T.CatmullRomCurve3([new T.Vector3(),new T.Vector3(),new T.Vector3()])
  const count=low?12:24,around=low?4:6
  const line=new T.Mesh(new T.TubeGeometry(path,count,.011,around,false),new T.MeshStandardMaterial({color:0xffdb9e,roughness:.68}))
  line.frustumCulled=false
  root.add(line)
  function cable(t:Spacewalk){
    line.visible=reel.visible=t.egress>.78
    if(!line.visible)return
    const [a,b,c]=path.points
    a.set(...t.anchor)
    reel.position.copy(a)
    reel.rotation.y=Math.atan2(a.x,a.z)
    c.set(-.233,-.031,-.054).applyQuaternion(suit.quaternion).add(suit.position)
    b.copy(a).lerp(c,.53)
    b.x-=Math.min(.4,.086*a.distanceTo(c))/(1+t.tension*.21)
    b.z+=.094/(1+t.tension*.23)
    const p=line.geometry.getAttribute('position'),n=line.geometry.getAttribute('normal')
    const normal=new T.Vector3(1,0,0)
    if(Math.abs(normal.dot(path.getTangent(0)))>.91)normal.set(0,1,0)
    for(let i=0;i<=count;i++){
      const dir=path.getTangent(i/count)
      normal.projectOnPlane(dir).normalize()
      const tangent=dir.clone().cross(normal),here=path.getPoint(i/count)
      for(let j=0;j<=around;j++){
        const jx=i*(around+1)+j,angle=tau*j/around
        const ray=normal.clone().multiplyScalar(-Math.cos(angle)).addScaledVector(tangent,Math.sin(angle))
        n.setXYZ(jx,ray.x,ray.y,ray.z)
        const pt=ray.multiplyScalar(.011).add(here)
        p.setXYZ(jx,pt.x,pt.y,pt.z)
      }
    }
    p.needsUpdate=n.needsUpdate=true
  }

  const map=new T.Group()
  map.rotation.y=-Math.PI/2
  map.add(root)
  function place(t:Spacewalk,sun:T.Vector3){
    const slide=t.mode==='opening'?T.MathUtils.smoothstep(t.timer,3,6):t.mode==='inside'?0:
      t.mode==='boarding'?1-T.MathUtils.smoothstep(t.timer,5,8):1
    doors[0].rotation.y=-.397*slide
    doors[1].rotation.y=.397*slide
    suit.visible=t.mode!=='inside'
    suit.position.set(...t.p)
    suit.rotation.y=Math.atan2(t.p[0],t.p[2])
    handle.rotation.x=2.57*T.MathUtils.smoothstep(t.work,.16,.8)
    const tip=new T.Vector3(0,.146,0).applyQuaternion(handle.quaternion).add(handle.position)
    update(t,tip)
    cable(t)
    indicator.color.set(t.fixed?moss:0xff963b)
    const angle=Math.atan2(-sun.y,sun.z)
    for(const a of arrays)a.rotation.x=angle*T.MathUtils.smoothstep(t.wing,.32,1)
    for(const {leaf,index,s} of leaves){
      const theta=(1-t.wing)*(Math.PI/2-.059)
      const z=index%2?1:-1
      leaf.position.set(s*(.104+(index+.5)*.944*Math.cos(theta)),0,.472*Math.sin(theta))
      leaf.rotation.y=z*s*theta
    }
  }
  function dispose(){
    const geo=new Set<T.BufferGeometry>(),mats=new Set<T.Material>()
    map.traverse(obj=>{
      if(obj instanceof T.Mesh){
        geo.add(obj.geometry)
        mats.add(obj.material)
      }
    })
    for(const g of geo)g.dispose()
    for(const mat of mats){
      if(mat instanceof T.MeshStandardMaterial){mat.map?.dispose();mat.normalMap?.dispose()}
      mat.dispose()
    }
  }
  return {map,suit,handle,root,place,dispose}
}
