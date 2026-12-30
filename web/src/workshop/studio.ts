import * as T from 'three/webgpu'
import {texture} from './parts'
import {steelwork} from './steelwork'
import {dice,outsideSky,shopFloor,turntable,treesOutside} from './hall-surfaces'
import {blue,fieldGear,ink,overhead,pale,rail,signal,steel} from './hall-equipment'

const rise=96
const depth=35
const width=26

function panel(caption:string){
  const map=texture(384,512,g=>{
    g.fillStyle='#152f42';g.fillRect(0,0,384,512)
    g.fillStyle='#eca833';g.fillRect(0,0,384,34)
    g.fillStyle='#e7f0ef'
    g.textAlign='center'
    g.font='bold 58px Arial';g.fillText('BAY',192,139)
    g.font='bold 273px Arial';g.fillText(caption,192,390,328)
    g.fillRect(35,432,314,6)
  })
  return new T.Mesh(new T.PlaneGeometry(5.5,7.33),new T.MeshBasicMaterial({map}))
}

function portal(low:boolean,open:boolean){
  const group=new T.Group()
  const {plate,strut,lit,tube,finish}=steelwork(group)
  const gap=open?12:0
  for(const f of [-1,1]){
    plate(steel,f*(width+gap)/2,rise/2,-depth,width-gap,rise,.74)
    plate(ink,f*12.57,rise/2,-depth+.54,1.3,rise,.41)
    for(const x of [13.4,19.8,25]){
      plate(blue,f*x,rise/2,-depth+1,.65,rise,1.62)
      plate(0x427793,f*x,rise/2,-depth+1.88,.72,rise,.17)
    }
    for(let h=0;h<rise;h+=8){
      const y=h+4
      for(const x of [16.6,22.5]){
        plate(h===0?0x4e646c:0x8a9696,x*f,y,-depth+.6,5.9,7.3,.27)
        if(!low)for(let j=-5;j<=5;j++)
          plate(0x758489,f*(x+.5*j),y,-depth+.77,.056,7.2,.061)
      }
      plate(ink,19*f,y+3.5,-depth+1.23,13.5,.69,1.15)
      plate(pale,19*f,y+3.26,-depth+1.87,13.65,.11,.25)
      lit(0xe6fdff,f*16.6,y+2.96,-depth+1.56,4.25,.19,.4)
      strut(steel,[f*20,y-3.5,-depth+1.52],[f*25,y+3,-depth+1.52],.34,.36)
      strut(steel,[f*20,y+3,-depth+1.52],[f*25,y-3.5,-depth+1.52],.34,.36)
      if(!open){
        plate(h%16?0x3c5561:0x577180,f*6,y,-depth+.57,11.9,7.92,.5)
        for(let j=-3;j<=3;j++)plate(steel,f*6,y+j,-depth+.98,11.9,.15,.23)
      }
    }
    plate(0x354453,f*12.25,46,-depth+1,.54,92,2.42)
    for(let i=0;i<26;i++){
      strut(signal,[f*12.05,i*.66+.08,-depth+2.23],[f*12.49,i*.66+.45,-depth+2.23],.24,.067)
    }
    tube(rail,[f*13.88,0,-depth+1.41],[f*13.88,rise,-depth+1.41],.18)
    const sign=panel(open?'01':'02')
    sign.position.set(f*16.73,19.42,-depth+2.11)
    group.add(sign)
    for(const h of [2.3,34.3,66.3]){
      plate(ink,16.5*f,h,-depth+1.78,4.76,4.84,.8)
      plate(0x395776,16.5*f,h,-depth+2.23,4.21,4.33,.26)
      lit(0xffe0b5,16.5*f,h+2.1,-depth+2.59,4,.17,.49)
    }
  }
  plate(steel,0,92,-depth,52,8,1)
  for(let i=0;i<8;i++){
    const x=-24+i*6
    strut(blue,[x,88,-depth+1],[x+6,95,-depth+1],.55,.7)
    strut(blue,[x+6,88,-depth+1],[x,95,-depth+1],.55,.7)
  }
  finish()
  if(!open)group.rotation.y=Math.PI
  return group
}

// Built from the inside looking toward the long west wall. Opposite
// galleries are rotated by half a turn so both use the same local axes.
function gallery(low:boolean){
  const group=new T.Group()
  const {plate,strut,lit,tube,finish}=steelwork(group)
  plate(ink,-26.5,48,0,1,96,70)
  for(let k=0;k<8;k++){
    const y=12*k
    const closed=k%3===0
    for(let z=-30;z<=30;z+=10){
      plate(0x94a4aa,-25.94,y+6,z,.31,11.75,9.8)
      for(let j=-3;j<=3;j++)plate(0x758b94,-25.65,y+6,z+j*1.34,.23,11.75,.12)
      for(const end of [-1,1])strut(steel,[-25.12,y+.2,z+end*4.96],[-25.12,y+11.95,z-end*4.96],.31,.31)
      plate(steel,-22.7,y+6.22,z,5.5,.74,9.94)
      plate(pale,-19.82,y+6.49,z,.19,.24,10)
      plate(blue,-19.91,y+5.87,z,.51,.55,10)
      for(const h of [7.08,7.59])plate(rail,-19.97,y+h,z,.085,.085,10)
      for(let j=-4;j<=4;j+=low?4:2)plate(rail,-19.97,y+7.13,z+j,.074,1.1,.074)
      if(closed||z%30===0){
        plate(0x637381,-23.31,y+8.42,z,4.5,3.72,9.54)
        plate(ink,-20.98,y+8.79,z,.23,1.89,9.5)
        for(let j=-2;j<=2;j++)
          lit((z/10+j+k)%4?0xbbd0cd:0x84a5ab,-20.84,y+8.8,z+j*1.83,.12,1.33,1.62)
      }
      plate(ink,-20.2,y+5.39,z,1,.38,5.46)
      lit(0xf8f9ed,-20.01,y+5.19,z,.87,.29,5.22)
      for(const side of [-1,1]){
        strut(steel,[-24.5,y+1.4,z+side*4.36],[-20.3,y+5.8,z+side*4.36],.24,.24)
        if(!low)tube(side===1?0xc2b8a8:rail,[-21,y+5,z+side*4.7],[-21,y+5,z+side*3.2],.18)
      }
    }
  }
  for(let z=-35;z<=35;z+=10){
    for(const x of [-25,-19.7]){
      plate(blue,x,48,z,1,96,.77)
      plate(0x3b779a,x+.54,48,z,.14,96,1.33)
    }
    for(let i=0;i<16;i++){
      const y=i*6
      strut(blue,[-24.88,y,z],[-19.8,y+5.86,z],.3,.35)
      strut(blue,[-19.8,y,z],[-24.88,y+5.86,z],.3,.35)
    }
    if(Math.abs(z)===35)continue
    tube(0x93b0bc,[-19.43,0,z+.92],[-19.43,96,z+.92],.32)
    for(let h=0;h<96;h+=6){
      plate(ink,-19.46,h,z+1,.47,.22,.73)
      plate(signal,-19.06,h+.65,z,.16,.19,1.43)
    }
  }
  finish()
  return group
}

function apron(low:boolean){
  const group=new T.Group()
  const {plate,lit,strut,tube,finish}=steelwork(group)
  const rand=dice(5350)
  plate(0x789257,0,-1.03,-181,960,1.5,640)
  plate(0xb1b9b8,0,-.235,-75,144,.16,80)
  plate(0xb7b9b4,0,-.21,-170,25,.22,270)
  for(const f of [-1,1]){
    plate(steel,f*7,-.09,-170,.36,.08,270)
    plate(signal,f*9,-.09,-170,.23,.08,270)
    for(let z=-52;z>-220;z-=32){
      const x=f*16
      tube(steel,[x,0,z],[x,9,z],.2)
      strut(steel,[x,9,z],[x-f*2,9.67,z],.18)
      plate(pale,x-f*2,9.67,z,1.3,.25,.72)
      lit(0xffecbf,x-f*2,9.52,z,.9,.13,.65)
    }
    for(let i=0;i<3;i++){
      const x=f*(61+rand()*24),z=-118-i*63
      plate(0xd5d4cb,x,7,z,50,14,51)
      plate(0x4c7484,x,14,z,51,1.12,52)
      plate(0x577383,x,5,z+25.6,17,10,.73)
      plate(0x507486,x,11.36,z+25.65,49,1.52,.87)
    }
  }
  group.add(treesOutside(low))
  finish()
  return group
}

function lid(){
  const group=new T.Group()
  const {plate,strut,lit,finish}=steelwork(group)
  plate(steel,0,0,0,53,.7,72)
  for(let z=-32;z<=32;z+=8){
    plate(ink,0,-3,z,52,.5,.46)
    for(let x=-24;x<=21;x+=6){
      strut(ink,[x,-.08,z],[x+3,-3,z],.23,.24)
      strut(ink,[x+3,-3,z],[x+6,-.08,z],.23,.24)
      plate(ink,x+3,-3.27,z,3.2,.43,1.52)
      lit(0xfff8e6,x+3,-3.54,z,2.93,.16,1.3)
    }
  }
  finish()
  return group
}

export function draftingRoom(low:boolean){
  const group=new T.Group()
  const wall=new T.Color(0xa4c6da)
  const floor=new T.Mesh(new T.PlaneGeometry(80,80),new T.MeshStandardMaterial({map:shopFloor(low),roughness:.84}))
  floor.rotation.x=-Math.PI/2
  floor.position.y=-.142
  const deck=new T.Mesh(new T.CircleGeometry(6.52,low?72:128),new T.MeshStandardMaterial({map:turntable(low),roughness:.7,metalness:.19}))
  deck.rotation.x=-Math.PI/2
  deck.position.y=-.007
  const rim=new T.Mesh(new T.CylinderGeometry(6.53,6.58,.129,96,1,true),new T.MeshStandardMaterial({color:ink}))
  rim.position.y=-.076
  deck.receiveShadow=floor.receiveShadow=!low
  const sky=outsideSky(low)
  const west=gallery(low),east=west.clone()
  east.rotation.y=Math.PI
  const doors=portal(low,true),back=portal(low,false)
  // Additional side aisles close the view when looking from the next
  // bay. The current vehicle remains in the centre of its own floor.
  const aisle=new T.Group()
  for(const f of [-1,1]){
    const side=gallery(true)
    side.position.set(f*37,0,51)
    side.rotation.y=f>0?Math.PI:0
    aisle.add(side)
  }
  const level=new T.Group()
  level.add(west,east,doors,back)
  const loft=level.clone()
  loft.position.y=rise
  const roof=lid(),hoist=overhead(low)
  const bridge=overhead(low)
  bridge.position.set(0,33,-21)
  const cool=new T.DirectionalLight(0xb0dfff,low?1.87:1.45)
  cool.position.set(-.4,1,-.8)
  const warm=new T.DirectionalLight(0xffd0a1,1.23)
  warm.position.set(1,.1,-.5)
  group.add(sky,apron(low),aisle,level,loft,roof,hoist,bridge,fieldGear(low),floor,rim,deck,cool,warm)
  function section(camera:T.PerspectiveCamera,height:number){
    const {x,y,z}=sky.position.copy(camera.position).sub(group.position)
    loft.visible=height>79
    const top=loft.visible?2*rise:rise
    roof.position.y=top
    hoist.position.set(0,top-9,8)
    roof.visible=y<top-5
    hoist.visible=y<top-17||z<4
    // When the eye crosses a wall, section the wall and everything
    // fixed to it together. Keep the far side of the hall in view.
    aisle.visible=z>31.6&&Math.abs(x)<42
    west.visible=x>-18.9
    east.visible=x<18.9
    back.visible=z<31.6
    doors.visible=z>-31.6
    bridge.visible=z>-15.5
    level.children.forEach((o,i)=>{loft.children[i].visible=o.visible})
  }
  function inspect(){
    return {galleries:+west.visible+ +east.visible,open:doors.visible,height:roof.position.y,
      eye:sky.position.toArray(),walls:level.children.filter(w=>w.visible).length}
  }
  return {group,wall,section,inspect}
}
