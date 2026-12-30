import * as T from 'three/webgpu'
import {pressureSuit} from './workshop/pressure-suit'
import {saathi} from './workshop/saathi'
import {bounce} from './bounce'
import {low,options} from './platform'

// This is separate title artwork. These times and poses never enter a flight.
// Positions are projected onto an eight-unit composition plane. Depth controls
// perspective. The models keep their own dimensions throughout.
type Mark=[number,number,number,number]
type Design={name:string,sat:Mark,swim:Mark,watch:Mark,wave:Mark,earth:[number,number,number],sun:number}
const studies:Design[]=[
  {name:'The long way back',sat:[-1.28,1.54,2.15,.19],swim:[.94,-.74,6.23,.77],
    watch:[-2.58,-.72,-2.5,-.51],wave:[2.25,1.91,-1.84,-.41],earth:[-.02,1.41,1.02],sun:0},
  {name:'Window seat',sat:[1.35,.92,-.2,.54],swim:[-1.61,-.55,5.1,-.5],
    watch:[1.66,-1.6,-2.7,.65],wave:[-.94,2.02,-5,.8],earth:[-.11,.55,.48],sun:1},
  {name:'Solar sail',sat:[.12,.1,3.7,1.07],swim:[-1.96,1.47,.4,-2.1],
    watch:[2.22,-.81,-1,.82],wave:[-1.9,-1.85,-1.6,-.9],earth:[.46,1.58,.83],sun:2},
  {name:'Night shift',sat:[.42,-.91,.86,.14],swim:[-1.55,1.35,3.24,-2.42],
    watch:[2.17,.88,-2.48,2.83],wave:[-2.58,-1.08,-4.8,-.8],earth:[.3,.55,.47],sun:3},
  {name:'The handoff',sat:[-.18,1.43,1.81,.09],swim:[-1.56,-1.52,3.77,-.85],
    watch:[1.43,-1.34,1.89,.54],wave:[2.48,1.57,-2.3,-.45],earth:[.74,1.2,.84],sun:1},
  {name:'Upside down',sat:[-.29,-1.35,1.6,-.48],swim:[.66,1.66,3.99,2.8],
    watch:[2.4,-.82,-2.66,.46],wave:[-2.07,1.01,-1.74,-.63],earth:[.48,-.56,.84],sun:0},
  {name:'Formation',sat:[-.05,.01,-.45,-.04],swim:[-2.46,.36,2.48,-1.42],
    watch:[2.45,-.75,1.34,1.38],wave:[.25,2.27,-.6,3.05],earth:[.05,1.91,1.32],sun:2},
  {name:'Blue hour',sat:[-.78,.13,1.65,-.97],swim:[1.75,1.19,3.2,1.88],
    watch:[-2.29,-1.34,.05,-.57],wave:[1.54,-1.74,-3.2,1.08],earth:[.8,.72,.64],sun:3},
  {name:'Last light',sat:[.48,.46,2.98,.36],swim:[-.12,-2.02,1.64,-.28],
    watch:[-2.17,1.65,-3.38,-2.19],wave:[2.29,-1.64,-2.92,-.56],earth:[.25,1.17,.5],sun:1},
  {name:'Family portrait',sat:[.03,-1.16,2.92,-.05],swim:[.17,1.32,1.85,-.25],
    watch:[2.26,1.07,-.64,.51],wave:[-1.92,.87,.81,-.61],earth:[.49,2.93,2.4],sun:0}
]
const V=T.Vector3
const pi=Math.PI
const phase=Number(options.get('opening'))
export const classic=options.get('opening')==='dawn'
export const firstCard=Number.isInteger(phase)&&phase>=1&&phase<=studies.length?phase:1
export const cardName=(n:number)=>studies[n-1].name

// Uniform screen coordinates of the terrestrial limb. Keep the mission sky,
// atmosphere, day, night and regional rasters and the actual solar vector.
export function frameEarth(c:T.PerspectiveCamera,n:number){
  const w=innerWidth,h=innerHeight,portrait=w<h
  const [x,y,r]=studies[n-1].earth
  const scale=portrait?.58:1
  const distance=c.position.length()
  const tangent=Math.sqrt(Math.max(.001,distance*distance-1))
  c.fov=T.MathUtils.radToDeg(2*Math.atan(.5/(r*scale*tangent)))
  const centre=portrait?.26+(y-.5)*scale:y
  c.setViewOffset(w,h,w*(.5-x),h*(.5-centre),w,h)
  c.updateProjectionMatrix()
  return {x,y:centre,r:r*scale}
}

function line(){
  // A continuously bent sleeve. Update just the ring centres and normals.
  const steps=38,around=5,g=new T.BufferGeometry()
  const p=new T.Float32BufferAttribute(new Float32Array((steps+1)*around*3),3)
  const normals=new T.Float32BufferAttribute(new Float32Array((steps+1)*around*3),3)
  const indices:number[]=[]
  for(let i=0;i<steps;i++)for(let k=0;k<around;k++){
    const a=i*around+k,b=i*around+(k+1)%around
    indices.push(a,b,b+around,a,b+around,a+around)
  }
  g.setAttribute('position',p)
  g.setAttribute('normal',normals)
  g.setIndex(indices)
  const paint=new T.MeshStandardMaterial({color:0xe9e3d1,roughness:.63,side:T.DoubleSide,emissive:0x3b3330})
  const mesh=new T.Mesh(g,paint)
  mesh.frustumCulled=false
  const normal=new V(),axis=new V(),radius=new V(),binormal=new V(),start=new V()
  return {mesh,connect(from:T.Vector3,to:T.Vector3,sag:number){
    axis.subVectors(to,from)
    normal.set(.16,-1,.1).projectOnPlane(axis).normalize()
    binormal.crossVectors(axis,normal).normalize()
    for(let i=0;i<=steps;i++){
      const u=i/steps
      start.copy(from).lerp(to,u).addScaledVector(normal,sag*4*u*(1-u))
      for(let j=0;j<around;j++){
        radius.copy(normal).multiplyScalar(Math.cos(j*2*pi/around)).addScaledVector(binormal,Math.sin(j*2*pi/around))
        const k=i*around+j,thickness=low?.013:.0085
        p.setXYZ(k,start.x+radius.x*thickness,start.y+radius.y*thickness,start.z+radius.z*thickness)
        normals.setXYZ(k,radius.x,radius.y,radius.z)
      }
    }
    p.needsUpdate=normals.needsUpdate=true
  }}
}

// Stable pin lights for the title only. The backdrop never labels a star or
// participates in the navigation map. No points are drawn through the Earth.
function pinLights(){
  const surface=new T.Scene()
  const eye=new T.OrthographicCamera(0,1,1,0,.01,4)
  eye.position.z=1
  const image=document.createElement('canvas')
  const texture=new T.CanvasTexture(image)
  texture.colorSpace=T.SRGBColorSpace
  const mat=new T.MeshBasicMaterial({map:texture,transparent:true,toneMapped:false,depthWrite:false,depthTest:false})
  const plane=new T.Mesh(new T.PlaneGeometry(1,1),mat)
  plane.position.set(.5,.5,0)
  surface.add(plane)
  let previous=''
  return (renderer:T.WebGPURenderer,limb:ReturnType<typeof frameEarth>)=>{
    const key=[innerWidth,innerHeight,limb.x,limb.y,limb.r].join('/')
    if(key!==previous){
      previous=key
      const scale=Math.min(1,1600/innerWidth,1100/innerHeight)
      const w=image.width=Math.round(innerWidth*scale),h=image.height=Math.round(innerHeight*scale)
      const g=image.getContext('2d')!
      let seed=938
      const random=()=>((seed=Math.imul(1664525,seed)+1013904223)>>>0)/4294967296
      const mist=g.createRadialGradient(.16*w,.36*h,0,.21*w,.36*h,.65*w)
      mist.addColorStop(0,'#1545784a')
      mist.addColorStop(.54,'#14335432')
      mist.addColorStop(1,'#06142302')
      g.fillStyle=mist
      g.fillRect(0,0,w,h)
      for(let i=0;i<w*h/670;i++){
        const x=random()*w,y=random()*h
        if(Math.hypot(x-limb.x*w,y-limb.y*h)<(limb.r+.012)*h)continue
        const intensity=random()**4
        g.fillStyle=random()<.15?'#ffcf9e':'#c2ddff'
        g.globalAlpha=.23+.76*intensity
        const d=.54+intensity*.89
        g.fillRect(x,y,d,d)
        if(intensity>.956){
          g.globalAlpha=.16
          g.fillRect(x-1.3,y+.3,4.1,1)
          g.fillRect(x+.3,y-1.3,1,4.1)
        }
      }
      texture.needsUpdate=true
    }
    renderer.render(surface,eye)
  }
}

// A small linear lighting approximation for the gold visors only. Give the
// curved reflection a clear blue limb, umber night side and soft solar glint.
function visorLight(){
  const w=256,h=128,buffer=new Uint16Array(w*h*4)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const a=((x+.5)/w-.5)*pi*2,b=((y+.5)/h-.5)*pi
    const u=Math.cos(a)*Math.cos(b),v=Math.sin(b),z=Math.sin(a)*Math.cos(b)
    const angle=v+.32*u+.15
    const light=T.MathUtils.smoothstep(-angle,-.01,.12)
    const mist=.15+.17*Math.sin(7*u+6*v)*Math.cos(9*v+5*z)
    const ring=2.45*Math.exp(-Math.abs(angle)*32)
    const sun=80*Math.pow(Math.max(0,-.588*u+.548*v+.596*z),620)
    const colour=[.018+ring*.52+sun+light*(.085+mist),.013+ring+sun+light*(.23+mist),
      .025+ring*1.6+sun+light*(.86+mist)]
    for(let c=0;c<3;c++)buffer[(y*w+x)*4+c]=T.DataUtils.toHalfFloat(colour[c])
    buffer[(y*w+x)*4+3]=T.DataUtils.toHalfFloat(1)
  }
  const map=new T.DataTexture(buffer,w,h,T.RGBAFormat,T.HalfFloatType)
  map.mapping=T.EquirectangularReflectionMapping
  map.minFilter=map.magFilter=T.LinearFilter
  map.needsUpdate=true
  return map
}

export function orbitalCover(){
  const actors=new T.Scene(),distance=11
  const lens=new T.PerspectiveCamera(37,1,.05,60)
  lens.position.z=distance
  const stars=pinLights()
  const key=new T.DirectionalLight(0xfff0d8,4.05)
  const edge=new T.DirectionalLight(0x9acbff,5.75)
  const fill=new T.HemisphereLight(0x7aa0cd,0x82baff,.55)
  actors.environment=bounce(false)
  actors.environmentIntensity=.46
  const bus=saathi(low)
  bus.spread(1)
  const sat=bus.a
  const crew=[pressureSuit(low,1),pressureSuit(true,2),pressureSuit(true,3)]
  const triangles=crew.map(({suit})=>{
    let count=0
    suit.traverse(p=>{if(p instanceof T.Mesh)count+=(p.geometry.index?.count??p.geometry.attributes.position.count)/3})
    return count
  })
  if(!low){
    key.castShadow=true
    key.shadow.mapSize.set(2048,2048)
    Object.assign(key.shadow.camera,{left:-5,right:5,bottom:-5,top:5,near:.5,far:38})
    key.shadow.camera.updateProjectionMatrix()
    key.shadow.normalBias=.003
    key.shadow.bias=-.000045
    key.shadow.radius=2
    actors.add(key.target)
    key.target.position.set(0,0,2.2)
    crew.forEach(({suit})=>suit.traverse(p=>{if(p instanceof T.Mesh)p.castShadow=p.receiveShadow=true}))
  }
  const mirror=visorLight()
  for(const astronaut of crew){
    Object.assign(astronaut.visor,{envMap:mirror,metalness:.97,roughness:.067,envMapIntensity:1.52})
  }
  const leash=line()
  actors.add(sat,...crew.map(p=>p.suit),key,edge,fill,leash.mesh)
  const light=[
    {key:[-4,3.6,2.6],tint:0xffedd7,rim:0x6ab6ff},
    {key:[4,1.2,1.9],tint:0xffc987,rim:0x98d1ff},
    {key:[1,5,2.8],tint:0xf1f7ff,rim:0xffce8a},
    {key:[-3,-1.2,2.1],tint:0x91caff,rim:0xffb873}
  ]
  const place=(node:T.Group,mark:Mark,dx:number,dy:number,pitch:number,yaw:number,roll:number)=>{
    const [x,y,z,r]=mark
    const k=1-z/distance
    node.position.set((x+dx)*k,(y+dy)*k,z)
    node.rotation.set(pitch,yaw,r+roll,'ZXY')
  }
  let age=0,variant=firstCard
  function draw(renderer:T.WebGPURenderer,t:number,n:number,limb:ReturnType<typeof frameEarth>,title:HTMLElement){
    const design=studies[n-1]
    age=t
    variant=n
    const w=innerWidth,h=innerHeight
    const bounds=title.getBoundingClientRect()
    const stack=w<h&&bounds.left<w*.25
    const ceiling=stack&&title.id==='intro'?111:Math.min(80,h*.119)
    const height=stack?Math.max(90,bounds.top-ceiling):h*.83
    const width=stack?w*.99:Math.max(w*.38,bounds.left)
    // Allow the outstretched glove and fins of the widest studies to clear
    // the edge for the full stroke, including at 4:3.
    const span=n===7?.83:n===6||n===9?.89:n===2?.95:1
    const diameter=Math.min(width*.99,height*(stack?1.13:1.21))*span
    lens.fov=T.MathUtils.radToDeg(2*Math.atan(4*h/(diameter*distance)))
    const x=width*.5,y=stack?ceiling+height*.49:h*.475
    lens.setViewOffset(w,h,w*.5-x,h*.5-y,w,h)
    lens.updateProjectionMatrix()
    const rig=light[design.sun]
    key.position.fromArray(rig.key).setLength(16).add(key.target.position)
    key.color.setHex(rig.tint)
    edge.position.set(-key.position.x,-.8,-3.1)
    edge.color.setHex(rig.rim)
    const phase=t*2*pi/12
    const cycle=.5-.5*Math.cos(phase)
    // Slapstick swim strokes can't propel an astronaut. The torso rolls
    // against the reach, then the safety line checks the independent drift.
    const slack=1-T.MathUtils.smoothstep(cycle,.57,1)
    const reach=.32*Math.sin(phase-.7)-.3*cycle+.51*T.MathUtils.smoothstep(cycle,.84,1)
    const yaw=.45*Math.sin(phase+.54)
    place(sat,design.sat,.075*Math.cos(phase),.06*Math.sin(phase),.74+.14*Math.cos(phase),-.6+yaw*.56,.06*Math.sin(phase))
    const [swimmer,watcher,waver]=crew
    const angle=design.swim[3]
    const move=new V(design.sat[0]-design.swim[0],design.sat[1]-design.swim[1],0).normalize()
    const paddle=phase*8+.36
    place(swimmer.suit,design.swim,reach*move.x,.07*Math.cos(phase)+reach*move.y,.13*Math.sin(paddle),
      pi-.38*Math.sin(angle)-.26*Math.sin(paddle),.12*Math.cos(paddle)-.18*Math.sin(phase))
    swimmer.pose(side=>{
      const swing=paddle+(side>0?pi:0),b=Math.cos(swing),v=.5+.5*Math.sin(swing)
      const kick=Math.sin(2*paddle)*side
      return {hand:new V(side*(.39+.42*v),.44+.63*b,-.14-.46*(1-v)),
        foot:new V(side*(.24+.1*side*Math.sin(paddle)),-.74+.13*kick,.19+.35*kick)}
    })
    place(watcher.suit,design.watch,.08*Math.cos(phase),.09*Math.sin(phase),-.18,pi-.65,-.18*Math.sin(phase+.3))
    watcher.pose(side=>({hand:new V(side*(side>0?.57:.675),side>0?.31:.78,-.53),
      foot:new V(side*.28,side>0?-.62:-.81,side>0?.43:.16)}))
    place(waver.suit,design.wave,.12*Math.sin(phase-.3),-.13*Math.cos(phase),.13,pi+.31,.13*Math.sin(phase-.3))
    waver.pose(side=>({hand:side<0?new V(-.62,.22,-.39):new V(.55+.22*Math.sin(phase*6),1.01+.07*Math.cos(phase*6),-.18),
      foot:new V(side*(.27+.08*Math.cos(phase)),-.79+.075*side,.22)}))
    const anchor=sat.localToWorld(new V(.24,-.28,.32))
    const loop=swimmer.suit.localToWorld(new V(.26,-.028,-.074))
    leash.connect(anchor,loop,slack*.78+.036)
    renderer.clear(false,true,false)
    stars(renderer,limb)
    renderer.render(actors,lens)
  }
  return {draw,report:()=>({variant,triangles,shadows:key.castShadow,name:cardName(variant),age,satellite:sat.position.toArray(),
    crew:crew.map(({suit})=>[...suit.position.toArray(),...suit.quaternion.toArray()])})}
}
