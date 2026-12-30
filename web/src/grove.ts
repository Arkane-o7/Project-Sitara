import * as T from 'three/webgpu'
import {attribute,cameraPosition,cameraWorldMatrix,length,mix,normalViewGeometry,positionGeometry,positionView,positionWorld,smoothstep,texture,transformNormalToView,uniform,uv,vec2,vec3,vec4} from 'three/tsl'
import {file} from './platform'

// SFOR v1 uses the same ENU placement and terrain height as the Unreal client.
// Only the basis changes. North points down -Z and height is +Y.
export async function buildGrove(low:boolean,solar:T.Node<'vec3'>) {
  const [raw,atlas]=await Promise.all([
    file(low?'/stands-low.bin':'/stands.bin').then(r=>r.arrayBuffer()),
    new T.TextureLoader().loadAsync('/T_Grove.png')
  ])
  const [magic,version,count,stride]=new Uint32Array(raw,0,4)
  if(magic!==0x524f4653||version!==1||stride!==28||count<1||count>24000||16+stride*count!==raw.byteLength)
    throw Error('Invalid canopy survey')
  // Local canopy heights in a 4096 m window, centred on the stand
  // survey rather than the pad. Deposit a rounded footprint per stand.
  const size=low?1024:2048, scale=size/4096
  const heights=new Uint8Array(size*size)
  const centres:number[]=[],tones:number[]=[],sprays:number[]=[]
  const pos=new Float32Array(count*39),normal=new Float32Array(count*39)
  const shades=new Uint8Array(count*52),coords=new Float32Array(count*26)
  const indices=new Uint32Array(count*24)
  const scalars=new Float32Array(raw,16),bytes=new Uint8Array(raw,16)
  // Two vertical projections and a common overhead crown. Keep bark and
  // branches visible through the transparent intervals without alpha sorting.
  let k=0,at=0
  for(let i=0;i<count;i++) {
    const f=7*i,b=stride*i+24
    const e=scalars[f],n=scalars[f+1],z=scalars[f+2],w=scalars[f+3],h=scalars[f+4]
    const yaw=scalars[f+5],shape=bytes[b+3]
    if(!(e*e+n*n+z*z<16e6&&w>1&&w<30&&h>1&&h<32&&yaw>=0&&yaw<6.284&&shape<4))
      throw Error('Invalid foliage dimensions')
    const x=Math.cos(yaw)*w*.5,y=Math.sin(yaw)*w*.5
    const cx=(e+2048)*scale-.5,cy=(2570-n)*scale-.5,r=w*.68*scale
    for(let iy=Math.ceil(cy-r);iy<=cy+r;iy++)for(let ix=Math.ceil(cx-r);ix<=cx+r;ix++){
      if(ix<0||iy<0||ix>=size||iy>=size)continue
      const t=1-((ix-cx)**2+(iy-cy)**2)/(r*r)
      if(t>0)heights[iy*size+ix]=Math.max(heights[iy*size+ix],Math.min(255,Math.round(h*12*Math.sqrt(t))))
    }
    const tint=.81+Math.sin(yaw*7.43+e*.075)*.15+Math.cos(n*.077)*.09
    const warm=1.01+.096*Math.cos(e*.112+n*.081)
    // Give near stands distinct offsets in depth. Only add foliage
    // inside a surveyed cluster, keeping its original trunk and species.
    const range=low?330:675
    if(e*e+n*n<range*range){
      const clusters=low?7:13
      let seed=(Math.floor(yaw*4294967296)^i)>>>0
      const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
      for(let j=0;j<clusters;j++){
        const az=yaw+j*2.39996
        const radius=j===0?0:Math.sqrt(random())*.34
        const height=j===0?.81:.51+.31*random()-.18*radius
        const span=Math.min(.51,.30+random()*.19,2*(1-height)*h/w)
        centres.push(e+w*radius*Math.cos(az),z+height*h,-n+w*radius*Math.sin(az),w*span)
        const hue=(.86+random()*.31)*tint/255
        tones.push(bytes[b]*hue*warm,bytes[b+1]*hue,bytes[b+2]*hue,Math.floor(random()*4))
        // Outward axis in the same frame as the root. Preserve each
        // random stream so a stand keeps its original cluster centres.
        const reach=radius*2.9
        sprays.push(Math.cos(az)*reach,Math.sin(az)*reach,height,
          shape===1?.82+.14*Math.sin(az):.60+.16*Math.cos(az))
      }
      // Low sprays in the same footprint break up the exposed trunk line.
      for(let j=0;j<(low?2:5);j++){
        const angle=yaw+6.28318*random(),size=w*(.13+random()*.20)
        centres.push(e+w*.35*Math.cos(angle),z+.17*size,-n+w*.35*Math.sin(angle),size)
        const hue=(.67+random()*.3)*tint/255
        tones.push(bytes[b]*hue*1.12,bytes[b+1]*hue,bytes[b+2]*hue,3)
        sprays.push(Math.cos(angle),Math.sin(angle),.12,.5)
      }
    }
    // Vary the crown crest and lean within the existing stand bounds.
    // Keep the surveyed roots, outer extent and clearings in place.
    const lean=Math.sin(e*4.61+n*.53)*.14
    const crest=.80+.16*(.5+.5*Math.cos(n*1.74+e*2.57))
    function card(sx:number,sy:number,cap=false) {
      if(cap){
        // A raised centre removes the flat shelf visible in oblique
        // views and blends the two vertical projections into the crown.
        for(let j=0;j<4;j++){
          indices[at++]=k+j;indices[at++]=k+(j+1)%4;indices[at++]=k+4
        }
      }else{
        indices[at++]=k;indices[at++]=k+1;indices[at++]=k+2
        indices[at++]=k;indices[at++]=k+2;indices[at++]=k+3
      }
      for(let j=0;j<(cap?5:4);j++,k++) {
        const centre=j===4,right=j===1||j===2,top=j<2
        const dx=centre?lean*w:(right?sx:-sx)+(cap?(top?y:-y):0)
        const dy=centre?lean*w*.63:(right?sy:-sy)+(cap?(top?-x:x):0)
        pos[3*k]=e+dx
        pos[3*k+1]=z+(cap?(centre?crest:.36)*h:top?h*(.93+(right?1:-1)*lean*.47):-.068*h)
        pos[3*k+2]=-n-dy
        const nx=dx*1.2/w,nz=-dy*1.2/w,inv=1/Math.sqrt(1+nx*nx+nz*nz)
        normal[3*k]=nx*inv
        normal[3*k+1]=inv
        normal[3*k+2]=nz*inv
        coords[2*k]=(shape+(centre?.5:right?1:0))*.25
        coords[2*k+1]=(cap?.5:0)+(centre?.25:top?0:.5)
        shades[k*4]=Math.round(bytes[b]*tint*warm)
        shades[k*4+1]=Math.round(bytes[b+1]*tint)
        shades[k*4+2]=Math.round(bytes[b+2]*tint*.92)
        shades[k*4+3]=cap?(centre?240:125):top?255:0
      }
    }
    card(x,y)
    card(-y,x)
    card(x,y,true)
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.BufferAttribute(pos,3))
  geometry.setAttribute('normal',new T.BufferAttribute(normal,3))
  geometry.setAttribute('pigment',new T.BufferAttribute(shades,4,true))
  geometry.setAttribute('uv',new T.BufferAttribute(coords,2))
  geometry.setIndex(new T.BufferAttribute(indices,1))
  atlas.flipY=false
  atlas.colorSpace=T.NoColorSpace
  const leaves=new T.MeshPhysicalNodeMaterial({roughness:.98,specularIntensity:.078,side:T.DoubleSide})
  const mask=texture(atlas,uv()),pigment=attribute<'vec4'>('pigment','vec4')
  // Advect a broad gust along the pad wind. The atlas base and trunk
  // stay planted. Moving the clump and its close leaves in the same
  // local metres avoids a pop at the LOD boundary.
  const wind=uniform(new T.Vector3()),clock=uniform(0)
  const gust=(p:T.Node<'vec3'>)=>{
    const along=p.sub(wind.mul(clock))
    const a=along.x.mul(.083).add(along.z.mul(.107)).sin()
    const b=along.z.mul(.154).sub(along.x.mul(.13)).add(clock.mul(1.46)).sin()
    return wind.mul(a.mul(.014).add(b.mul(.006)).add(.016))
  }
  leaves.positionNode=positionGeometry.add(gust(positionGeometry).mul(pigment.a.pow(2)))
  const fadeScale=uniform(1)
  const rise=cameraPosition.sub(positionWorld).normalize().y.abs()
  const canopy=uv().y.lessThan(.5).select(1,smoothstep(.14,.47,rise))
  const fade=smoothstep(960,2160,length(positionView)).mul(fadeScale).oneMinus().mul(mix(1,canopy,fadeScale))
  // Thin the edges of each lobe in atlas space. A screen-space
  // threshold stayed fixed over the landscape as the camera panned.
  const radius=length(uv().mul(vec2(4,2)).fract().mul(2).sub(1))
  const core=mask.r.mul(.56).add(radius.oneMinus().mul(.44))
  leaves.maskNode=mask.r.greaterThanEqual(.34).and(core.greaterThan(fade.oneMinus().mul(1.09).sub(.09)))
  // Normals describe the volume of the crown, independent of the
  // orientation of its projections. Do not turn them over on back faces.
  leaves.normalNode=normalViewGeometry
  const high=smoothstep(.04,.98,pigment.a)
  // The launch exposure includes a broad fill for the flight hardware.
  // Under the trees only a fraction of the sky is visible. Reduce that
  // indirect term, leaving real direct light and shadow travel intact.
  const day=smoothstep(-.12,.19,solar.y)
  const fill=mix(.16,.86,day)
  const sky=high.mul(.62).add(.38)
  leaves.aoNode=sky.mul(fill)
  const foliage=pigment.rgb.mul(mix(vec3(.36,.34,.22),vec3(1.48,.98,.83),high))
  const shade=mask.g.mul(mask.g).mul(.92).add(.45)
  leaves.colorNode=mix(foliage,vec3(.081,.051,.027),mask.b).mul(shade)
  const clumps=new T.Mesh(geometry,leaves)
  clumps.name='Sriharikota · reconstructed woodland'
  clumps.receiveShadow=true
  clumps.castShadow=!low
  // The leaf fans use the overhead atlas on a sloped, flattened spray.
  // Only its projection faces the observer. Its normal follows its branch.
  const cards=new T.InstancedBufferGeometry()
  const quad=new T.PlaneGeometry(1,1)
  cards.index=quad.index
  cards.attributes=quad.attributes
  cards.setAttribute('centreSize',new T.InstancedBufferAttribute(new Float32Array(centres),4))
  cards.setAttribute('toneShape',new T.InstancedBufferAttribute(new Float32Array(tones),4))
  // Every component is in [-1,1]. Store the axis, reach and aspect
  // with the same 1/127 step on both backends.
  const packed=Int8Array.from(sprays,v=>Math.round(v*127))
  cards.setAttribute('spray',new T.InstancedBufferAttribute(packed,4,true))
  cards.instanceCount=centres.length/4
  const branch=new T.MeshPhysicalNodeMaterial({roughness:.96,specularIntensity:.086})
  const centreSize=attribute<'vec4'>('centreSize','vec4'),kind=attribute<'vec4'>('toneShape','vec4')
  const spray=attribute<'vec4'>('spray','vec4')
  const bent=vec2(positionGeometry.x.add(positionGeometry.y.mul(spray.x).mul(.10)),
    positionGeometry.y.mul(spray.w).add(positionGeometry.x.mul(spray.y).mul(.27)))
  const facing=cameraWorldMatrix.mul(vec4(bent,0,0)).xyz
  branch.positionNode=centreSize.xyz.add(facing.mul(centreSize.w)).add(gust(centreSize.xyz).mul(spray.z))
  const leaf=texture(atlas,vec2(uv().x.add(kind.w).mul(.25),uv().y.mul(.5).add(.5)))
  const local=uv().mul(2).sub(1)
  const d=length(positionView)
  const rate=smoothstep(low?220:400,low?440:810,d).mul(fadeScale).oneMinus()
  branch.maskNode=leaf.r.greaterThan(.52).and(length(local).lessThan(rate.sqrt().mul(1.21)))
  const tilt=spray.z.mul(.69).add(.25)
  branch.normalNode=transformNormalToView(vec3(spray.x,tilt,spray.y))
  const open=smoothstep(.10,.84,spray.z.add(local.y.mul(.095)))
  branch.aoNode=fill.mul(open.mul(.53).add(.47))
  branch.colorNode=kind.rgb.mul(leaf.g.mul(leaf.g).mul(1.12).add(.52))
    .mul(open.mul(.48).add(.60)).mul(vec3(1.09,.74,.76))
  const detail=new T.Mesh(cards,branch)
  detail.receiveShadow=true
  detail.frustumCulled=false
  detail.name='Sriharikota · crown clusters'
  clumps.add(detail)
  const field=new T.DataTexture(heights,size,size,T.RedFormat)
  field.magFilter=T.LinearFilter
  field.minFilter=T.LinearMipmapLinearFilter
  field.generateMipmaps=true
  field.needsUpdate=true
  const move=(t:number,speed:number[])=>{
    clock.value=t
    wind.value.set(speed[0],0,-speed[1]).clampLength(0,14)
  }
  return {clumps,field,detail,fadeScale,move}
}
