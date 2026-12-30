import * as T from 'three/webgpu'
import {surfaceCoordinates} from './surface-uv.ts'

// Original, illustrative finishes. No changes to sockets, motion, authored
// colours, insignia, skin, emissive lamps or transparent optics.
const periods={paint:.71,brushed:.28,foil:.46,fabric:.074,rubber:.19,deck:.43,stone:2.3,wood:.86}
type Finish=keyof typeof periods
const families:Record<Finish,string>={
  paint:'ceramic chalk guard rail beam truss oxide wall cladding railhead crane enamel piping plate ferry transom strake coaming',
  brushed:'satin alloy steel gunmetal burnish chrome copper nickel seam valve collar hinge aluminiumStatus',
  foil:'foil gilt',
  fabric:'fabric pressure ivory bib welting webbing gloves tape cuff lap jacket liner cotton0 cotton1 cotton2 seatCloth',
  rubber:'rubber seal tread rubber_pad neoprene rib palm',
  deck:'deck antiskid carbon worktop housing keypad plinth chairRail trough',
  stone:'concrete paving tarmac asphalt sandstone kerb mst_way pif_road limewash',
  wood:'veneer oak birch doorwood'
}
const lookup=new Map<string,Finish>()
for(const key of Object.keys(families) as Finish[])for(const name of families[key].split(' '))lookup.set(name,key)
const clamp=(v:number)=>Math.max(0,Math.min(1,v))
function tile(key:Finish,low:boolean){
  const size=low?128:256,mask=size-1
  let seed=73917
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)-.5
  const noise=Float32Array.from({length:size*size},random)
  function sample(x:number,y:number,f:number){
    x*=f;y*=f
    const i=Math.floor(x),j=Math.floor(y)
    let u=x-i,v=y-j
    u=u*u*(3-2*u);v=v*v*(3-2*v)
    const a=(j&(f-1))*size,b=((j+1)&(f-1))*size,l=i&(f-1),r=(i+1)&(f-1)
    return (noise[a+l]*(1-u)+noise[a+r]*u)*(1-v)+(noise[b+l]*(1-u)+noise[b+r]*u)*v
  }
  const height=new Float32Array(size*size)
  const colour=new Uint8Array(4*size*size),packed=new Uint8Array(colour.length)
  const normal=new Uint8Array(colour.length)
  const wave=(n:number)=>Math.sin(Math.PI*2*n)
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const k=j*size+i,x=i/size,y=j/size
    const large=sample(x,y,4),mid=sample(x,y,16),fine=sample(x,y,64),grain=noise[k]
    let h=0,tint=1,rough=0
    switch(key){
      case 'paint':{
        // Powder texture with low-contrast variation in the coating.
        h=grain*.033+fine*.07+mid*.055
        tint=.968+grain*.024+mid*.03+large*.038
        rough=large*.24+fine*.13+grain*.11
        break
      }
      case 'brushed':{
        const striation=sample(x,y,8)*.24+sample(x,y,128)*.18+noise[j*size]*.58
        h=striation*.15+grain*.05
        tint=.926+striation*.16+grain*.033
        rough=mid*.24+striation*.29
        break
      }
      case 'foil':{
        const ridges=Math.abs(mid+large*.42+fine*.18)
        h=ridges*3.7+fine*.29+grain*.09
        tint=.82+.20*clamp(ridges*3)+grain*.04
        rough=mid*.43+grain*.27
        break
      }
      case 'fabric':{
        const warp=wave(x*32),weft=wave(y*32)
        const thread=(warp+weft)*.52+wave((x+y)*16)*.36
        h=thread*.14+mid*.18+grain*.05
        tint=.925+thread*.085+mid*.08+grain*.054
        rough=thread*.14+grain*.09
        break
      }
      case 'rubber':
        h=grain*.096+fine*.12;tint=.938+grain*.071+large*.04;rough=mid*.17+grain*.09;break
      case 'deck':
        h=fine*.037+grain*.046;tint=.953+fine*.052+grain*.051+mid*.022;rough=fine*.13+mid*.08;break
      case 'wood':{
        const stripe=wave(28*y+large*.62+mid*.14)
        h=stripe*.09+grain*.04;tint=.86+stripe*.044+large*.14+fine*.058;rough=stripe*.1+grain*.1;break
      }
      case 'stone':{
        const pore=Math.max(0,grain-.355)*2.9
        h=mid*.38+fine*.32+grain*.18-pore
        tint=.86+large*.073+mid*.097+fine*.12+grain*.10-pore*.33
        rough=large*.23+mid*.21+grain*.14
        break
      }
    }
    height[k]=h
    const a=Math.round(255*clamp(tint))
    colour.set([a,a,a,255],k*4)
    // Red is filled from the local concavity below. Blue preserves the
    // imported metal fraction except at recesses in bare metals.
    packed.set([255,Math.round(255*clamp(.85+rough)),255,255],k*4)
  }
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const k=j*size+i,l=height[j*size+((i-1)&mask)],r=height[j*size+((i+1)&mask)]
    const b=height[((j-1)&mask)*size+i],t=height[((j+1)&mask)*size+i]
    const dx=l-r,dy=b-t,scale=127.5/Math.hypot(dx,dy,1)
    normal.set([Math.round(127.5+dx*scale),Math.round(127.5+dy*scale),Math.round(127.5+scale),255],k*4)
    const pocket=clamp(((l+r+b+t)*.25-height[k])*1.7)
    packed[k*4]=Math.round(255-99*pocket)
    if(key==='brushed')packed[k*4+2]=Math.round(255-51*pocket)
  }
  function texture(data:Uint8Array){
    const tex=new T.DataTexture(data,size,size)
    tex.wrapS=tex.wrapT=T.RepeatWrapping
    tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter
    tex.generateMipmaps=true;tex.anisotropy=low?1:4
    tex.needsUpdate=true
    return tex
  }
  return {colour:texture(colour),packed:texture(packed),normal:low?null:texture(normal)}
}

const cache=new Map<string,ReturnType<typeof tile>>()
const applied=new WeakSet<T.Material>()
export function finish(g:T.BufferGeometry,m:T.MeshStandardMaterial,low:boolean,type?:Finish){
  const key=type??lookup.get(m.name.replace(/^finish\./,''))
  if(!key||m.transparent||m.emissive.getHex()!==0)return
  if(!applied.has(m)){
    if(m.map||m.normalMap||m.roughnessMap||m.aoMap||m.metalnessMap)return
    const id=key+(low?'-low':'')
    if(!cache.has(id))cache.set(id,tile(key,low))
    const maps=cache.get(id)!
    m.map=maps.colour
    m.roughnessMap=maps.packed
    m.roughness=Math.min(1,m.roughness/.85)
    // Red recess depth and exposed metal share the roughness sampler.
    // Low gets the same cavities without a tangent-space normal texture.
    m.aoMap=maps.packed
    if(key==='brushed')m.metalnessMap=maps.packed
    if(!low)m.normalMap=maps.normal
    applied.add(m)
  }
  surfaceCoordinates(g,periods[key],!low)
  g.userData.tilePeriod=periods[key]
}

export function finishAssembly(root:T.Object3D,low:boolean){
  root.traverse(o=>{
    if(o instanceof T.Mesh&&o.material instanceof T.MeshStandardMaterial)finish(o.geometry,o.material,low)
  })
}
