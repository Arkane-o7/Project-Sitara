import * as T from 'three/webgpu'
import {fitParts,type Hardware,type Port} from './hardware'
import type {Assembly} from '../assembly'
import type {Design,State} from './vehicle'

const steel=new T.MeshStandardMaterial({color:0x8793a0,metalness:.62,roughness:.34})
const frost=new T.MeshStandardMaterial({color:0xe5e9e9,metalness:.12,roughness:.44})
const graphite=new T.MeshStandardMaterial({color:0x303946,metalness:.58,roughness:.32})
const copper=new T.MeshStandardMaterial({color:0xb68258,metalness:.47,roughness:.42})
const orange=new T.MeshStandardMaterial({color:0xe8772b,metalness:.08,roughness:.45})
const green=new T.MeshStandardMaterial({color:0x1b8463,metalness:.08,roughness:.45})
const gap=new T.MeshStandardMaterial({color:0x121923,roughness:.87,side:T.DoubleSide})
const fairing=(r:number,x:number)=>r*Math.sqrt(Math.max(0,1-x*x*x))
const twists=[Math.PI,0,Math.PI/2,-Math.PI/2]
export type Nozzle={part:number,point:T.Vector3,diameter:number}

// All mounts are in metres in the vehicle datum. Use the full, shared stage
// surfaces and rigging. Only generated adapters and new payload fairings
// are owned by a blueprint and released when it changes.
export function vehicleModel(assets:Pick<Assembly,'objects'>,blueprint:Design,s:State,low:boolean,hardware?:Hardware){
  const textures=new Set<T.Texture>(),materials=new Set<T.Material>()
  const ports:Port[]=[]
  const collection=new T.Group()
  const units=new Map<number,T.Group>()
  const owned=new Set<T.BufferGeometry>()
  const nozzles:Nozzle[]=[]
  function mount(part:number){
    const g=new T.Group()
    g.userData.unit=part
    units.set(part,g)
    collection.add(g)
    return g
  }
  function mesh(parent:T.Group,geometry:T.BufferGeometry,material:T.Material){
    owned.add(geometry)
    const m=new T.Mesh(geometry,material)
    m.castShadow=m.receiveShadow=true
    parent.add(m)
    return m
  }
  function body(parent:T.Group,id:string,y:number){
    const part=assets.objects.get(id)!.clone()
    part.position.set(0,y,0)
    part.visible=true
    parent.add(part)
    return part
  }
  // Sections in (radius, elevation) order, from bottom to top.
  function shell(g:T.Group,material:T.Material,profile:number[][]){
    return mesh(g,new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),low?36:80),material)
  }
  function cuff(g:T.Group,material:T.Material,y:number,top:number,r:number){
    shell(g,material,[[r-.035,y],[r,y+.008],[r,top-.008],[r-.035,top]])
  }
  function bolts(g:T.Group,material:T.Material,height:number,r:number,w:number,h:number,count:number){
    const geometry=new T.BoxGeometry(w,h,.045)
    owned.add(geometry)
    const row=new T.InstancedMesh(geometry,material,count)
    for(let n=0;n<count;n++){
      const angle=n*Math.PI*2/count
      row.setMatrixAt(n,new T.Matrix4().makeRotationY(angle).setPosition(r*Math.sin(angle),height,r*Math.cos(angle)))
    }
    row.castShadow=!low
    g.add(row)
  }
  function seam(g:T.Group,y:number,r:number){
    cuff(g,steel,y-.09,y+.09,r)
    cuff(g,graphite,y-.021,y+.021,r+.013)
    bolts(g,graphite,y,r+.014,.035,.11,low?12:36)
  }
  const air=hardware?fitParts(hardware,low,mount,body,nozzles,ports,owned,textures,materials):undefined
  for(let i=0;!air&&i<blueprint.stages.length;i++){
    const g=mount(i)
    const {tank,engines}=blueprint.stages[i]
    const h=s.stages[i].length
    const core=tank===1
    const stack=body(g,core?'LC':'CY',core?0:2.04)
    if(i>0){
      const y=core?3.15:2.08
      shell(g,graphite,[[2.027,0],[2.027,y]])
      cuff(g,frost,.2,y-.23,2.035)
      bolts(g,steel,y*.5,2.036,.036,y-.48,low?24:60)
      seam(g,0,2.06)
      seam(g,y,2.06)
    }
    if(core&&engines===2) {
      for(const z of [-.89,.89])nozzles.push({point:new T.Vector3(0,1.25,z),part:i,diameter:1.7})
    }else if(!core&&engines===1) {
      nozzles.push({point:new T.Vector3(),part:i,diameter:1.46})
    }else{
      const hidden=core?['engine']:['engine','bell','turbine','manifold']
      for(const c of stack.children)if(hidden.includes(c.userData.surface))c.visible=false
      const mountY=core?3.65:2.28
      const ring=engines===1?0:engines===2?.84:1.068
      for(let n=0;n<engines;n++){
        const angle=n*Math.PI*2/engines+Math.PI/2
        const bell=new T.Group()
        bell.position.set(Math.sin(angle)*ring,mountY-2.28,Math.cos(angle)*ring)
        const nozzle=body(bell,'CY',2.04)
        for(const c of nozzle.children)c.visible=!c.userData.surface||
          ['bell','engine','manifold','turbine'].includes(c.userData.surface)
        bell.rotation.y=angle
        g.add(bell)
        nozzles.push({point:bell.position.clone(),part:i,diameter:1.46})
      }
    }
    if(core)seam(g,h-.1,2.023)
    g.position.y=s.stages[i].base
  }
  for(let n=0;!air&&n<blueprint.boosters;n++){
    const g=mount(-1-n)
    const angle=twists[n]
    g.rotation.y=n<2?0:angle
    g.position.set(Math.cos(angle)*3.92,0,-Math.sin(angle)*3.92)
    body(g,n===0?'HS.1':'HS.2',0)
    nozzles.push({point:new T.Vector3(),part:-1-n,diameter:3})
  }
  const top=mount(99)
  const y=air??s.stages.at(-1)!
  top.position.y=y.base+y.length
  const cargo=hardware?.draft.payload??blueprint.payload
  const end=hardware?(hardware.catalogue.payloads[cargo]?.length??0):s.length-top.position.y
  if(hardware&&cargo>=0){
    top.userData.slot='payload'
    ports.push({id:'payload',base:top.position.y,top:top.position.y+end,r:hardware.catalogue.payloads[cargo].diameter*.5})
  }
  if(cargo<0)top.visible=false
  else if(cargo===1||cargo===2){
    const shoulder=cargo===1?end-2.9:.58
    const collar=cargo===1?new T.Group():top
    if(cargo===1){
      collar.position.y=y.length
      collar.userData.slot='payload'
      units.get((hardware?.draft.stages.length??s.stages.length)-1)!.add(collar)
    }
    shell(collar,frost,[[2.02,0],[2.02,.18],[cargo===1?1.75:1.43,shoulder],[.01,shoulder]])
    seam(collar,.12,2.034)
    if(cargo===2)body(top,'SM',.6)
    body(top,'CM',end-2.9)
  }else if(cargo>=7&&hardware){
    const r=hardware.catalogue.payloads[cargo].diameter*.5
    const nose=cargo===7
    const start=end*(nose?.22:cargo===10?.52:.44)
    const topProfile=[[r*.945,0],[r*.99,.031*r],[r,.065*r],[r,start]]
    const n=low?21:38
    for(let j=1;j<=n;j++){
      const f=j/n
      const x=nose?r*(1-f*f):r*Math.sqrt(1-f*f*(.62+.38*f))
      topProfile.push([Math.max(.0001,x),start+f*(end-start)])
    }
    shell(top,frost,topProfile)
    cuff(top,steel,0,.074*r,r*1.009)
    cuff(top,graphite,.081*r,.148*r,r*1.012)
    cuff(top,orange,.162*r,.21*r,r*1.014)
    cuff(top,nose?orange:graphite,start-.21*r,start-.065*r,r*1.003)
    bolts(top,steel,.12*r,r*1.023,.022*r,.025*r,40)
    bolts(top,graphite,start-.32*r,r*1.004,.18*r,.095*r,5)
    bolts(top,copper,start-.31*r,r*1.014,.119*r,.045*r,5)
    if(nose){
      const coaming=end-(end-start)*.082
      shell(top,orange,[[r*.16,coaming],[r*.081,end-.038*end],[.0001,end]])
    }else{
      // An accessible equipment band and two longitudinal release rails.
      for(const sign of [-1,1]){
        const line=new T.CatmullRomCurve3(topProfile.slice(2).map(([x,y])=>new T.Vector3(0,y,x*sign)))
        mesh(top,new T.TubeGeometry(line,42,.008*r,6,false),graphite)
      }
      const h=.57*start
      cuff(top,steel,h,h+.049*r,r*1.009)
      bolts(top,graphite,h-.09*r,r*1.008,.18*r,.128*r,6)
    }
  }else{
    const r=cargo===3?2.265:2.06
    const cone=end-(cargo===3?5.25:4.52)
    const curve=[[2.02,0],[r,.48],[r,cone]]
    for(let k=1;k<=28;k++)curve.push([fairing(r,k/28),cone+(end-cone)*k/28])
    shell(top,frost,curve)
    seam(top,.16,2.095)
    seam(top,.55,r+.024)
    cuff(top,graphite,.64,.72,r+.01)
    cuff(top,green,cone-.58,cone-.45,r+.014)
    cuff(top,orange,cone-.33,cone-.2,r+.014)
    bolts(top,steel,(cone+.8)/2,r,.028,cone-.82,8)
    bolts(top,graphite,1.03,r+.01,.16,.27,6)
    bolts(top,copper,1.035,r+.03,.105,.2,6)
    const line=curve.slice(1).map(([x,v])=>new T.Vector3(x,v,0))
    for(const side of [-1,1]){
      const strip=new T.CatmullRomCurve3(line.map(p=>[0,3,4,5,6].includes(cargo)?new T.Vector3(0,p.y,side*p.x):new T.Vector3(side*p.x,p.y,0)))
      mesh(top,new T.TubeGeometry(strip,36,.016,5,false),graphite)
    }
    cuff(top,gap,cone-.075,cone-.036,r+.012)
    if([0,3,4,5,6].includes(cargo)){
      const shift=cargo===3?1.1:1
      // Matching shell halves use each separate rigid body's own centre.
      // The left half starts on -X and the right half on +X.
      for(const side of [-1,1]){
        const half=mount(side<0?100:101)
        const strip=(material:T.Material,profile:number[][])=>{
          const sidewall=new T.LatheGeometry(profile.map(([x,h])=>new T.Vector2(x,h)),
            low?20:40,side<0?Math.PI:0,Math.PI)
          sidewall.translate(-side*shift,top.position.y,0)
          mesh(half,sidewall,material)
        }
        strip(frost,curve)
        strip(graphite,curve.map(([x,h])=>[Math.max(0,x-.058),h]).reverse())
        for(const [mat,h,w] of [[steel,.16,.16],[graphite,.67,.08],[green,cone-.52,.13],[orange,cone-.26,.13]] as const)
          strip(mat,[[r+.021,h-w/2],[r+.021,h+w/2]])
        for(const z of [-1,1]){
          const lip=new T.CatmullRomCurve3(curve.map(([x,h])=>new T.Vector3(-side*shift,top.position.y+h,z*x)))
          mesh(half,new T.TubeGeometry(lip,36,.035,5,false),steel)
        }
      }
    }
    if(cargo===4||cargo===6){
      const rack=mount(102)
      rack.position.y=top.position.y
      shell(rack,graphite,[[2.02,0],[2.02,.16],[1.14,.72],[.92,.78],[.83,.78],[.83,.7],[1.88,.12]])
      cuff(rack,steel,.1,.18,2.03)
      cuff(rack,copper,.73,.83,1.14)
      bolts(rack,frost,.47,1.42,.04,.48,16)
      const single=cargo===6
      if(single){
        shell(rack,steel,[[.46,.76],[.46,.94],[.4,1.18],[.4,2.28],[.44,2.34],[.44,2.46],[.36,2.46],[.36,.76]])
        for(const y of [1.18,1.72,2.28])cuff(rack,copper,y,y+.039,.428)
        bolts(rack,frost,2.42,.43,.019,.04,24)
      }
      for(const x of [-1,1])for(const z of [-1,1]){
        const rail=mesh(rack,new T.BoxGeometry(.068,single?1.76:3.55,.09),steel)
        rail.position.set(x*.635,single?1.61:2.51,z*.68)
        for(const y of single?[1.44,2.25]:[1.8,3.98]){
          const block=mesh(rack,new T.BoxGeometry(.19,.18,.18),graphite)
          block.position.set(x*.61,y,z*.68)
        }
      }
    }
  }
  function dimensions(){
    if(!hardware)return
    const pair=units.get(-1)
    return {height:air!.base+air!.length+end,payload:cargo,
      boosterOffset:pair?Math.hypot(pair.position.x,pair.position.z):0,
      stages:hardware.draft.stages.map((_,i)=>{
        const group=units.get(i)!
        const tanks=group.children.filter(g=>g.userData.slot?.startsWith('tank-')).map(g=>{
          const side=g.children.find((m):m is T.Mesh<T.CylinderGeometry>=>m instanceof T.Mesh&&m.geometry instanceof T.CylinderGeometry)
          return {sideDiameter:side&&2*side.geometry.parameters.radiusTop*g.scale.x}
        })
        return {base:group.userData.initial?.y??group.position.y,span:group.userData.assemblySpan,
          transition:group.userData.adapter,diameter:group.userData.diameter,tanks,nozzles:nozzles.filter(t=>t.part===i).length}
      })}
  }
  return {collection,units,nozzles,ports,top:top.position.y+end,dimensions,dispose(){
    for(const tex of textures)tex.dispose()
    for(const mat of materials)mat.dispose()
    for(const g of owned)g.dispose()
    collection.traverse(node=>{if(node instanceof T.InstancedMesh)node.dispose()})
  }}
}
export type VehicleModel=ReturnType<typeof vehicleModel>
