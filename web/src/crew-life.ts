import * as T from 'three/webgpu'
import {railHand} from './rail-hand'
import {portraitFinish} from './portrait-finish'
import type {Snapshot} from './pilot'

// The C++ pose owns limb motion. Skin, suit and finger movement is
// presentational. Use the garment coordinates of transfer_crew.py
// (headward Y, forward Z), transformed to glTF's Y-up at the boundary.
const ramp=T.MathUtils.smoothstep
const square=(v:number)=>v*v
const gauss=(x:number,y:number)=>Math.exp(-x*x-y*y)
type Motion='blink'|'focus'|'scan'|'fingers'|'chest'
type Link={mesh:T.Mesh;names:Motion[]}
const actors=new WeakMap<T.Object3D,Link[]>()
const garments=new WeakMap<T.BufferGeometry,T.BufferGeometry>()
function map(id:string,part:T.Object3D,i:number){
  const links:Link[]=[]
  const head=id.startsWith('REC.Head')
  const side=id.startsWith('REC.ForeL')?1:-1
  const high=side===[-1,1,1][i]
  const rotation=new T.Quaternion().setFromEuler(new T.Euler([.22,.14,.18][i],[-.15,.12,-.19][i],0,'YXZ'))
  const inverse=rotation.clone().invert()
  const point=new T.Vector3(),shift=new T.Vector3()
  let finish:ReturnType<typeof portraitFinish>|undefined
  part.traverse(o=>{
    if(!(o instanceof T.Mesh))return
    const mat=o.material.name.replace(/^finish\./,'')
    const group=o.userData.surface??o.parent?.userData.surface
    const hand=group==='glove'&&['pressure','gusset','wrist','palm'].includes(mat)
    const suit=group==='torso'&&mat==='pressure'
    if(head&&!/^(skin\d|lip\d|sclera|iris|lash|white|beard)$/.test(mat))return
    if(!head&&!hand&&!suit)return
    const pupil=head&&/^(iris|lash|white)$/.test(mat)
    const names:Motion[]=head?(pupil?['blink','focus','scan']:['blink','focus']):hand?['fingers']:['chest']
    // The fitting, walk, transfer and bay have independent Mesh objects
    // over one GLB. Never add targets to a geometry already in use by
    // a rigid clone. The animated copies can share the target buffers.
    const paint=head&&/^(skin\d|lip\d|beard)$/.test(mat)
    const original=o.geometry as T.BufferGeometry
    const g=garments.get(original)??original.clone()
    if(!g.morphAttributes.position){
      const pos=g.getAttribute('position'),col=g.getAttribute('color')
      const portrait=paint?new T.BufferAttribute(new Float32Array(pos.count*3),3):undefined
      if(portrait)g.setAttribute('portrait',portrait)
      const morph=names.map(()=>new T.BufferAttribute(new Float32Array(pos.count*3),3))
      for(let j=0;j<pos.count;j++){
        const x=pos.getX(j),y=-pos.getZ(j),z=pos.getY(j)
        if(head){
          point.set(x,y,z).applyQuaternion(inverse)
          const u=Math.abs(point.x),v=point.y,w=point.z
          // Both lids meet just below the pupil. Move the exposed eye
          // discs back behind the lid as it descends.
          const eye=gauss((u-.030)/.021,v/.013)*ramp(w,.061,.082)
          const ball=/^(sclera|iris|white)$/.test(mat)||mat==='lash'&&Math.abs(v)<.008
          const dy=ball?-(v+.001)*.87:-(v+.0014)*Math.min(1,1.65*eye)
          shift.set(0,dy,ball?-.007:.0014*eye).applyQuaternion(rotation)
          morph[0].setXYZ(j,shift.x,shift.z,-shift.y)
          // The upper lash and the pupil share a material. Keep the lid
          // fixed while both irises, pupils and catchlights glance together.
          if(pupil){
            const iris=mat!=='lash'||(Math.abs(v)<.0037&&Math.abs(u-.030)<.0047&&w>.086)
            shift.set(iris?.0024:0,iris?-.0009:0,iris?-.00017:0).applyQuaternion(rotation)
            morph[2].setXYZ(j,shift.x,shift.z,-shift.y)
          }
          const brow=gauss((u-.021)/.026,(v-.017)/.012)
          const mouth=gauss((u-.017)/.019,(v+.060)/.013)
          shift.set(0,-.0019*brow+.0016*mouth,.0007*mouth).multiplyScalar(ramp(w,.05,.075)).applyQuaternion(rotation)
          morph[1].setXYZ(j,shift.x,shift.z,-shift.y)
          if(portrait){
            portrait.setXYZ(j,point.x/[.100,.094,.097][i],v/[.09,.094,.091][i],w/.097+.51)
          }
          if(col&&paint){
            const cheek=gauss((u-.041)/.022,(v+.028)/.022)*ramp(w,.055,.076)
            const tint=.96+.024*Math.sin(u*847+v*493)*Math.sin(v*773-w*315)
            col.setXYZ(j,col.getX(j)*tint,col.getY(j)*(tint-.086*cheek),col.getZ(j)*(tint-.067*cheek))
          }
        }else if(hand){
          // Local forearm pivot sits at the elbow. Blend two knuckles
          // over the fingers, maintaining the cuff and wrist positions.
          const reach=-(side*x+.165)
          const curl=.18*ramp(reach,0,.046)+.24*ramp(reach,.038,.081)
          const toward=Math.max(0,reach-.014)
          const crease=Math.sin((y-.026)*327)
          morph[0].setXYZ(j,side*toward*(1-Math.cos(curl)),
            -toward*Math.sin(curl)*(high?.41:.31),.001*crease*ramp(reach,.01,.067))
        }else{
          const wrap=gauss(x/.164,(y-.303)/.135)*ramp(z,.01,.098)
          morph[0].setXYZ(j,.004*x*wrap,.0031*wrap,-.0006*wrap)
        }
      }
      g.morphAttributes.position=morph
      g.morphTargetsRelative=true
    }
    garments.set(original,g)
    if(paint)o.material=finish??=portraitFinish(i)
    o.geometry=g
    o.updateMorphTargets()
    links.push({mesh:o,names})
  })
  actors.set(part,links)
  return links
}

// No wall-clock oscillators. Changing camera, replay direction or export
// cadence must leave the same expression and glove shape at a given tick.
export function animateSuit(id:string,part:T.Object3D,s:Snapshot,reach=0){
  const match=/^REC\.(?:Head|Suit|Fore[LR])([123])$/.exec(id)
  if(!match)return
  const i=Number(match[1])-1
  const links=actors.get(part)??map(id,part,i)
  const crew=s.prep?.crew[i],t=s.world
  const fraction=crew?Math.min(1,crew.pressurePa/Math.max(1,s.prep!.goalPa)):0
  const clock=t+i*1.812
  const phase=clock+.31*Math.sin(clock*.92)+.21*Math.sin(clock*1.14)
  const since=phase%(4.17+.43*i)
  const blink=ramp(since,.62,.707)*(1-ramp(since,.725,.85))
  const breath=square(.5+.5*Math.sin(clock*(1.41+.083*i)+.19*Math.sin(clock*.78)))
  const grip=crew?.step==='gloves'||crew?.step==='charging'||crew?.step==='refit'
  const effort=grip?Math.sin(Math.PI*crew.fraction)**2:0
  const load=s.boarded?ramp(s.proper,11,36):0
  // Short fixations, compressed under high load. Use only mission time
  // and measured proper acceleration so reverse seeks have no history.
  const fixation=(clock+.13*Math.sin(clock*1.55))%(5.28+i*.431)
  const scan=(ramp(fixation,.46,.59)-ramp(fixation,1.81,1.94)
    -.67*(ramp(fixation,3.25,3.37)-ramp(fixation,4.13,4.27)))*(1-blink)*(1-.72*load)
  const rail=id.startsWith('REC.Fore')?railHand(id,part,links,s.mobility):0
  const values={blink,scan,focus:Math.min(1,.11+.56*effort+.3*fraction+.06*breath+.59*load),
    fingers:(1-rail)*(.12+Math.max(.67*effort,.52*reach,.4*load)+.12*breath),chest:.46*breath*(1-.44*load)+.52*fraction}
  for(const {mesh,names} of links)for(let j=0;j<names.length;j++)mesh.morphTargetInfluences![j]=values[names[j]]
}

export function motionSample(part:T.Object3D){
  const links=actors.get(part)
  if(!links)return
  return Object.fromEntries(links.flatMap(({names,mesh})=>names.map((s,i)=>[s,mesh.morphTargetInfluences![i]])))
}
