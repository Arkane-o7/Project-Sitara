import * as T from 'three/webgpu'
import {attribute,texture,uv} from 'three/tsl'
import type {State} from './vehicle'
import type {VehicleModel} from './vehicle-model'

// Camera-facing samples of real, currently firing exits. Mix the game's
// original mist tiles with additive hot gas. World age drives the eddies,
// so freezing a photo does not animate the exhaust.
export function cards(atlas:T.Texture,limit:number,hot:boolean){
  const geo=new T.BufferGeometry()
  const field=(count:number)=>new T.BufferAttribute(new Float32Array(limit*4*count),count).setUsage(T.DynamicDrawUsage)
  const position=field(3),map=field(2),tint=field(4)
  geo.setAttribute('position',position)
  geo.setAttribute('uv',map)
  geo.setAttribute('tint',tint)
  const indexes:number[]=[]
  for(let k=0;k<limit*4;k+=4)indexes.push(k,k+1,k+2,k,k+2,k+3)
  geo.setIndex(indexes)
  const mat=new T.MeshBasicNodeMaterial({depthWrite:false,transparent:true,forceSinglePass:true,side:T.DoubleSide,
    blending:hot?T.AdditiveBlending:T.NormalBlending})
  const mask=texture(atlas,uv()),shade=attribute<'vec4'>('tint','vec4')
  mat.colorNode=shade.rgb.mul(mask.g.mul(hot?.52:.64).add(hot?.62:.52))
  mat.opacityNode=mask.r.mul(shade.a)
  const mesh=new T.Mesh(geo,mat)
  mesh.frustumCulled=false
  mesh.renderOrder=hot?5:4
  const right=new T.Vector3(),up=new T.Vector3(),v=new T.Vector3()
  let n=0
  function start(camera:T.Camera) {
    right.set(1,0,0).applyQuaternion(camera.quaternion)
    up.set(0,1,0).applyQuaternion(camera.quaternion)
    n=0
  }
  function add(p:T.Vector3,r:number,angle:number,tile:number,red:number,g:number,b:number,a:number){
    if(n/4>=limit)return
    const c=Math.cos(angle)*r,s=Math.sin(angle)*r
    for(let i=0;i<4;i++){
      const x=i===1||i===2?1:-1,y=i>1?1:-1
      v.copy(p).addScaledVector(right,x*c-y*s).addScaledVector(up,x*s+y*c)
      position.setXYZ(n,v.x,v.y,v.z)
      map.setXY(n,((tile%4)+.5+x*.493)/4,(Math.floor(tile/4)+.5+y*.493)/4)
      tint.setXYZW(n++,red,g,b,a)
    }
  }
  function end(){
    mesh.visible=n>0
    if(!n)return
    geo.setDrawRange(0,n*1.5)
    for(const attr of [position,map,tint]){
      attr.clearUpdateRanges()
      attr.addUpdateRange(0,n*attr.itemSize)
      attr.needsUpdate=true
    }
  }
  return {start,add,end,mesh}
}

export function engineLight(atlas:T.Texture,low:boolean){
  // Nine liquid motors can fire alongside four solids.
  const plumes=cards(atlas,13*(low?24:46),true)
  const vapour=cards(atlas,low?146:310,false)
  const glow=new T.PointLight(0xff7830,0,65,1.8)
  const p=new T.Vector3(),axis=new T.Vector3(),lateral=new T.Vector3(),exit=new T.Vector3()
  const group=new T.Group()
  group.add(glow,plumes.mesh,vapour.mesh)
  function update(model:VehicleModel,s:State,cryo:boolean,camera:T.PerspectiveCamera,ground:T.Vector3){
    plumes.start(camera)
    vapour.start(camera)
    const firing=s.phase==='flying'&&s.time>0
    const level=firing?(s.thrust+s.boosterThrust)/1.e7:0
    const solid=firing&&s.boosterThrust>0
    const t=s.time
    glow.intensity=0
    if(level>0){
      axis.set(0,-1,0).applyQuaternion(model.collection.quaternion)
      lateral.set(1,0,0).applyQuaternion(model.collection.quaternion)
      const count=low?24:46
      const expansion=T.MathUtils.smoothstep(s.height,7000,60000)
      for(const nozzle of model.nozzles){
        const booster=nozzle.part<0
        if(booster?!solid:nozzle.part!==s.active||!s.thrust)continue
        const part=model.units.get(nozzle.part)!
        exit.copy(nozzle.point).applyQuaternion(part.quaternion).add(part.position)
          .applyQuaternion(model.collection.quaternion).add(model.collection.position)
        const hydrogen=cryo&&!booster
        const factor=booster?1:Math.sqrt(s.throttle)
        const size=nozzle.diameter
        const length=size*(booster?16:hydrogen?11:13)*factor
        for(let n=0;n<count;n++){
          const x=n/count
          const d=length*x
          const theta=33*x-24*t+nozzle.part
          const ripple=1+.1*Math.sin(5*theta)+.085*Math.cos(3*theta)
          const r=(size*.64+d*(.11+expansion*.31))*ripple
          p.copy(exit).addScaledVector(axis,d+.24*r)
            .addScaledVector(lateral,Math.sin(theta)*r*x*.23)
          const alpha=(1-x)**1.7*(low?1.7:1.)*factor
          const gain=(1-x*.56)*(expansion*.32+1)
          if(hydrogen)plumes.add(p,r,theta*.3,n%12,.18,.38,.94,.31*alpha)
          else plumes.add(p,r,theta*.29,n%12,4.35*gain,1.57*gain,.46*gain,.77*alpha)
          if(booster&&n%2===0&&s.height<53000){
            const slip=length*(.36+1.85*x)
            p.copy(exit).addScaledVector(axis,slip)
              .addScaledVector(lateral,Math.cos(theta)*(.55+x*2))
            vapour.add(p,r*1.8+2,theta*.12,n%12,.57+.79*(1-x),.47+.25*(1-x),.43,.51*(1-x))
          }
        }
      }
      glow.position.copy(model.collection.position).addScaledVector(axis,6-s.base)
      glow.intensity=2100*level*(cryo&&!solid?.06:1)
    }
    // Deflected exhaust and deluge disperse outwards from the deck.
    if(t>0&&t<21&&s.phase==='flying'){
      const fade=(1-T.MathUtils.smoothstep(t,8,21))*Math.min(1,t*2)
      const count=low?76:174
      for(let i=0;i<count;i++){
        const u=i/count,age=t*u,angle=i*2.3999632
        const side=i%2?1:-1
        const d=side*(2+age*(7+Math.sin(angle)*3))
        p.copy(ground)
        p.x+=d*.69+Math.cos(2.3*angle)*age*2.7
        p.z+=d*.69+Math.sin(2.3*angle)*age*3.5
        p.y+=-7+age*(1.95+Math.sin(1.7*angle))
        const warmth=Math.exp(-age*.59)
        vapour.add(p,3.5+age*2.5,angle+age*.11,i%12,.69+1.4*warmth,.67+.35*warmth,.67,.68*fade)
      }
    }
    plumes.end()
    vapour.end()
  }
  return {group,update}
}
