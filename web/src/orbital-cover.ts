import * as T from 'three/webgpu'
import {pressureSuit} from './workshop/pressure-suit'
import {saathi} from './workshop/saathi'
import type {OpeningEarth} from './opening-earth'
import {portraitGlass} from './portrait-glass'
import {bounce} from './bounce'
import {low} from './platform'

// This is separate title artwork. These times and poses never enter a flight.
// Positions are projected onto an eight-unit composition plane. Depth controls
// perspective. The models keep their own dimensions throughout.
type Mark=readonly [number,number,number,number]
const handoff={
  sat:[-.18,1.43,1.81,.09],swim:[-1.56,-1.52,3.77,-.85],
  watch:[1.43,-1.34,1.89,.54],wave:[2.48,1.57,-2.3,-.45],earth:[.74,1.2,.84]
} as const
const V=T.Vector3
const pi=Math.PI

// Project the title globe into the handoff. The mission cameras
// and the full flight atmosphere are independent of this art direction.
function frameEarth(c:T.PerspectiveCamera){
  const w=innerWidth,h=innerHeight,portrait=w<h
  const [x,y,r]=handoff.earth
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

export function orbitalCover(planet:OpeningEarth){
  const actors=new T.Scene(),distance=11
  const lens=new T.PerspectiveCamera(37,1,.05,60)
  lens.position.z=distance
  const stars=pinLights()
  const key=new T.DirectionalLight(0xffc987,4.05)
  const edge=new T.DirectionalLight(0x98d1ff,5.75)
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
  const glass=portraitGlass(planet)
  for(const astronaut of crew)glass.fit(astronaut.suit,astronaut.visor)
  const leash=line()
  actors.add(sat,...crew.map(p=>p.suit),key,edge,fill,leash.mesh)
  key.position.set(4,1.2,1.9).setLength(16).add(key.target.position)
  edge.position.set(-key.position.x,-.8,-3.1)
  const place=(node:T.Group,mark:Mark,dx:number,dy:number,pitch:number,yaw:number,roll:number)=>{
    const [x,y,z,r]=mark
    const k=1-z/distance
    node.position.set((x+dx)*k,(y+dy)*k,z)
    node.rotation.set(pitch,yaw,r+roll,'ZXY')
  }
  let age=0
  function draw(renderer:T.WebGPURenderer,t:number,title:HTMLElement){
    const globe=planet.frame(t)
    const limb=frameEarth(globe)
    renderer.render(planet.field,globe)
    age=t
    const w=innerWidth,h=innerHeight
    const bounds=title.getBoundingClientRect()
    const stack=w<h&&bounds.left<w*.25
    const ceiling=stack&&title.id==='intro'?111:Math.min(80,h*.119)
    const height=stack?Math.max(90,bounds.top-ceiling):h*.83
    const width=stack?w*.99:Math.max(w*.38,bounds.left)
    const diameter=Math.min(width*.99,height*(stack?1.13:1.21))
    lens.fov=T.MathUtils.radToDeg(2*Math.atan(4*h/(diameter*distance)))
    const x=width*.5,y=stack?ceiling+height*.49:h*.475
    lens.setViewOffset(w,h,w*.5-x,h*.5-y,w,h)
    lens.updateProjectionMatrix()
    const phase=t*2*pi/12
    const cycle=.5-.5*Math.cos(phase)
    // Slapstick swim strokes can't propel an astronaut. The torso rolls
    // against the reach, then the safety line checks the independent drift.
    const slack=1-T.MathUtils.smoothstep(cycle,.57,1)
    const reach=.32*Math.sin(phase-.7)-.3*cycle+.51*T.MathUtils.smoothstep(cycle,.84,1)
    const yaw=.45*Math.sin(phase+.54)
    place(sat,handoff.sat,.075*Math.cos(phase),.06*Math.sin(phase),.74+.14*Math.cos(phase),-.6+yaw*.56,.06*Math.sin(phase))
    const [swimmer,watcher,waver]=crew
    const angle=handoff.swim[3]
    const move=new V(handoff.sat[0]-handoff.swim[0],handoff.sat[1]-handoff.swim[1],0).normalize()
    const paddle=phase*8+.36
    place(swimmer.suit,handoff.swim,reach*move.x,.07*Math.cos(phase)+reach*move.y,.13*Math.sin(paddle),
      pi-.38*Math.sin(angle)-.26*Math.sin(paddle),.12*Math.cos(paddle)-.18*Math.sin(phase))
    swimmer.pose(side=>{
      const swing=paddle+(side>0?pi:0),b=Math.cos(swing),v=.5+.5*Math.sin(swing)
      const kick=Math.sin(2*paddle)*side
      return {hand:new V(side*(.39+.42*v),.44+.63*b,-.14-.46*(1-v)),wrist:.3*Math.sin(swing)-.12,
        foot:new V(side*(.25+.075*side*Math.sin(paddle)),-.78+.09*kick,.125+.265*kick)}
    })
    place(watcher.suit,handoff.watch,.08*Math.cos(phase),.09*Math.sin(phase),-.18,pi-.65,-.18*Math.sin(phase+.3))
    watcher.pose(side=>({hand:new V(side*(side>0?.57:.675),side>0?.31:.78,-.53),
      wrist:.24,foot:new V(side*.28,side>0?-.62:-.81,side>0?.43:.16)}))
    place(waver.suit,handoff.wave,.12*Math.sin(phase-.3),-.13*Math.cos(phase),.13,pi+.31,.13*Math.sin(phase-.3))
    waver.pose(side=>({hand:side<0?new V(-.62,.22,-.39):new V(.55+.22*Math.sin(phase*6),1.01+.07*Math.cos(phase*6),-.18),
      wrist:side>0?-.34+.38*Math.sin(phase*6):.33,foot:new V(side*(.27+.08*Math.cos(phase)),-.79+.075*side,.22)}))
    glass.update(sat,key)
    const anchor=sat.localToWorld(new V(.24,-.28,.32))
    const loop=swimmer.suit.localToWorld(new V(.26,-.028,-.074))
    leash.connect(anchor,loop,slack*.78+.036)
    renderer.clear(false,true,false)
    stars(renderer,limb)
    renderer.render(actors,lens)
  }
  return {draw,report:()=>({variant:5,triangles,shadows:key.castShadow,name:'The handoff',age,satellite:sat.position.toArray(),
    crew:crew.map(({suit})=>[...suit.position.toArray(),...suit.quaternion.toArray()])})}
}
