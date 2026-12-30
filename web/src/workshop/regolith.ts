import * as T from 'three/webgpu'
import {normalMap,texture,uv,vec2,vec3} from 'three/tsl'

export function sequence(seed:number){
  let bits=seed
  return ()=>{
    bits=(Math.imul(1664525,bits)+1013904223)>>>0
    return bits/4294967296
  }
}

// Synthetic sub-grid detail informed by X49/50. No recorded colour or
// topography is encoded in this tile. RG are tangent slopes, B is tone.
function grain(low:boolean){
  const n=low?256:512,mask=n-1,rand=sequence(19377)
  const height=new Float32Array(n*n),tone=new Float32Array(n*n)
  const index=(x:number,y:number)=>(x&mask)+n*(y&mask)
  const pixels=new Uint8Array(4*n*n)
  for(const k of [4,8,16,32,64,128,256]){
    const field=Float32Array.from({length:k*k},()=>rand()*2-1)
    const get=(i:number,j:number)=>field[(i%k)+(j%k)*k]
    const slope=.19*(k/256)**.27
    for(let y=0;y<n;y++){
      const b=y*k/n,j=Math.floor(b),v=(b-j)**2*(3-2*(b-j))
      for(let x=0;x<n;x++){
        const a=x*k/n,i=Math.floor(a),u=(a-i)**2*(3-2*(a-i))
        const top=get(i,j)*(1-u)+get(i+1,j)*u
        const bottom=get(i,j+1)*(1-u)+get(i+1,j+1)*u
        const m=top+(bottom-top)*v
        height[index(x,y)]+=m*slope*n/k
        tone[index(x,y)]+=m*.042
      }
    }
  }
  for(let k=0;k<1000;k++){
    const radius=n*(.004+.088*(1-k/1000)**38)
    const cx=rand()*n,cy=rand()*n
    const deep=.067+rand()*.29,reach=radius*1.48
    const asymmetry=.93+rand()*.14
    for(let j=Math.floor(cy-reach);j<=cy+reach;j++)for(let i=Math.floor(cx-reach);i<=cx+reach;i++){
      const f=Math.hypot((i-cx)*asymmetry,j-cy)/radius
      if(f>=1.48)continue
      const a=index(i,j)
      const bowl=Math.max(0,1-f*f)**1.45,rim=Math.exp(-((f-.96)**2)*31)
      const profile=(.17*rim-bowl)*deep
      height[a]+=radius*profile
      tone[a]+=deep*(.28*rim-.17*bowl)
    }
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=index(x,y),dx=(height[index(x-1,y)]-height[index(x+1,y)])*.5
    const dy=(height[index(x,y-1)]-height[index(x,y+1)])*.5
    pixels[i*4]=Math.min(255,Math.max(0,128+dx*128))
    pixels[i*4+1]=Math.min(255,Math.max(0,128+dy*128))
    pixels[i*4+2]=Math.min(255,Math.max(0,128+tone[i]*213+(rand()-.5)*33))
    pixels[i*4+3]=255
  }
  const map=new T.DataTexture(pixels,n,n)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.anisotropy=low?2:6
  map.generateMipmaps=true
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipMapLinearFilter
  map.needsUpdate=true
  return map
}

export function regolith(low:boolean){
  const map=grain(low)
  const material=new T.MeshStandardNodeMaterial({roughness:.99,metalness:0})
  // Metre-based UVs stay registered while the mesh changes resolution.
  const a=texture(map,uv().div(7.5))
  const b=texture(map,uv().div(85).add(vec2(.49,.21)))
  const c=texture(map,uv().div(1048).add(vec2(.34,.56)))
  const d=texture(map,uv().div(15360))
  const grit=texture(map,uv().div(.64))
  const value=a.b.sub(.502).mul(1.12).add(b.b.sub(.502).mul(1.07))
    .add(c.b.sub(.502).mul(.9)).add(d.b.sub(.502).mul(.72)).add(grit.b.sub(.502).mul(1.49)).add(1).max(.21)
  material.colorNode=vec3(.186,.177,.162).mul(value)
  const slopes=a.rg.sub(.502).mul(.79).add(b.rg.sub(.502).mul(.77)).add(grit.rg.sub(.502).mul(.56))
    .add(c.rg.sub(.502).mul(.67)).add(d.rg.sub(.502).mul(.44))
  material.normalNode=normalMap(vec3(slopes.add(.5),1))
  return material
}
