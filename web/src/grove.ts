import * as T from 'three/webgpu'
import {attribute,cameraPosition,dot,length,mix,normalViewGeometry,positionView,positionWorld,screenCoordinate,smoothstep,texture,uv,vec2,vec3} from 'three/tsl'
import {file} from './platform'

// SFOR v1 uses the same ENU placement and terrain height as the Unreal client.
// Only the basis changes. North points down -Z and height is +Y.
export async function buildGrove(low:boolean) {
  const [raw,atlas]=await Promise.all([
    file(low?'/stands-low.bin':'/stands.bin').then(r=>r.arrayBuffer()),
    new T.TextureLoader().loadAsync('/T_Grove.png')
  ])
  const [magic,version,count,stride]=new Uint32Array(raw,0,4)
  if(magic!==0x524f4653||version!==1||stride!==28||count<1||count>24000||16+stride*count!==raw.byteLength)
    throw Error('Invalid canopy survey')
  const pos=new Float32Array(count*36),normal=new Float32Array(count*36)
  const shades=new Uint8Array(count*48),coords=new Float32Array(count*24)
  const indices=new Uint32Array(count*18)
  const scalars=new Float32Array(raw,16),bytes=new Uint8Array(raw,16)
  // Two vertical projections and a common overhead crown. Keep bark and
  // branches visible through the transparent intervals without alpha sorting.
  let k=0
  for(let i=0;i<count;i++) {
    const f=7*i,b=stride*i+24
    const e=scalars[f],n=scalars[f+1],z=scalars[f+2],w=scalars[f+3],h=scalars[f+4]
    const yaw=scalars[f+5],shape=bytes[b+3]
    if(!(e*e+n*n+z*z<16e6&&w>1&&w<30&&h>1&&h<32&&yaw>=0&&yaw<6.284&&shape<4))
      throw Error('Invalid foliage dimensions')
    const x=Math.cos(yaw)*w*.5,y=Math.sin(yaw)*w*.5
    function card(sx:number,sy:number,cap=false) {
      const at=k*1.5
      indices[at]=indices[at+3]=k
      indices[at+1]=k+1
      indices[at+2]=indices[at+4]=k+2
      indices[at+5]=k+3
      for(let j=0;j<4;j++,k++) {
        const right=j===1||j===2,top=j<2
        const dx=(right?sx:-sx)+(cap?(top?y:-y):0)
        const dy=(right?sy:-sy)+(cap?(top?-x:x):0)
        pos[3*k]=e+dx
        pos[3*k+1]=z+(cap?.63*h:top?h:0)
        pos[3*k+2]=-n-dy
        const nx=dx*1.2/w,nz=-dy*1.2/w,inv=1/Math.sqrt(1+nx*nx+nz*nz)
        normal[3*k]=nx*inv
        normal[3*k+1]=inv
        normal[3*k+2]=nz*inv
        coords[2*k]=(shape+(right?1:0))*.25
        coords[2*k+1]=(cap?.5:0)+(top?0:.5)
        shades[k*4]=bytes[b]
        shades[k*4+1]=bytes[b+1]
        shades[k*4+2]=bytes[b+2]
        shades[k*4+3]=255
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
  const leaves=new T.MeshStandardNodeMaterial({roughness:.94,side:T.DoubleSide})
  const mask=texture(atlas,uv()),ink=attribute<'vec4'>('pigment','vec4').rgb
  const noise=dot(screenCoordinate.xy.floor(),vec2(.06711056,.00583715)).fract().mul(52.982).fract()
  const rise=cameraPosition.sub(positionWorld).normalize().y.abs()
  const canopy=uv().y.lessThan(.5).select(1,smoothstep(.14,.47,rise))
  const fade=smoothstep(960,2160,length(positionView)).oneMinus().mul(canopy)
  leaves.maskNode=mask.r.greaterThanEqual(.34).and(fade.greaterThan(noise.add(.00001)))
  // Normals describe the volume of the crown, independent of the
  // orientation of its projections. Do not turn them over on back faces.
  leaves.normalNode=normalViewGeometry
  leaves.colorNode=mix(ink,vec3(.096,.068,.041),mask.b).mul(mask.g.mul(1.04).add(.37))
  const clumps=new T.Mesh(geometry,leaves)
  clumps.name='Sriharikota · reconstructed woodland'
  clumps.receiveShadow=true
  clumps.castShadow=!low
  return clumps
}
