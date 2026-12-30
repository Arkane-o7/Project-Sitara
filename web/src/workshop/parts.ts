import * as T from 'three/webgpu'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import type {V3} from '../pilot'

const tau=Math.PI*2
const Y=new T.Vector3(0,1,0)
const pose=([x,y,z]:V3)=>new T.Vector3(x,y,z)

export function texture(width:number,height:number,paint:(ctx:CanvasRenderingContext2D)=>void){
  const image=document.createElement('canvas')
  image.width=width
  image.height=height
  paint(image.getContext('2d')!)
  const t=new T.CanvasTexture(image)
  t.colorSpace=T.SRGBColorSpace
  t.anisotropy=4
  return t
}
export function cells(low:boolean){
  const n=low?256:512
  return texture(n,n,g=>{
    g.scale(n/512,n/512)
    g.fillStyle='#8d8272';g.fillRect(0,0,512,512)
    g.fillStyle='#101526';g.fillRect(2,2,508,508)
    for(let i=0;i<8;i++)for(let j=0;j<10;j++){
      const x=4+i*63,y=5+j*50.2
      const v=(i*23+j*157)%19
      g.fillStyle='rgb('+(17+v)+','+(34+v)+','+(63+v*1.7)+')'
      g.beginPath()
      for(const [a,b] of [[0,7],[6,0],[55,0],[61,7],[61,41],[55,48],[6,48],[0,41]])g.lineTo(x+a,y+b)
      g.closePath()
      g.fill()
      g.strokeStyle='#7d8ea194';g.lineWidth=.9;g.stroke()
      for(let k=3;k<60;k+=3){
        g.fillStyle='#c4dcff33';g.fillRect(x+k,y+2,.7,44)
      }
      for(const row of [11,35]){
        g.fillStyle='#a6a49a'
        g.fillRect(x,y+row,63,1.2)
        g.fillStyle='#edc574'
        g.fillRect(x+58,y+row-1,5,3)
      }
    }
  })
}

// A low frequency folded surface plus fine, directional creases. There are
// no photographic samples in these maps.
export function ripples(low:boolean){
  const n=low?128:256
  const pixels=new Uint8Array(n*n*4)
  const h=(a:number,b:number)=>{
    const x=tau*a/n,y=tau*b/n
    const d=Math.sin(7*x-3*y+2*Math.sin(3*y+x))+Math.cos(6*y+Math.sin(5*x+2*y))
    return .65*Math.abs(d)+.17*Math.cos(23*x+5*y+4*d)+.12*Math.sin(39*y-21*x+6*d)
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const v=new T.Vector3((h(x-1,y)-h(x+1,y))*1.6,(h(x,y-1)-h(x,y+1))*1.6,1).normalize()
    const i=(y*n+x)*4
    pixels.set([(v.x+1)*127,(v.y+1)*127,(v.z+1)*127,255],i)
  }
  const t=new T.DataTexture(pixels,n,n)
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.generateMipmaps=true
  t.magFilter=T.LinearFilter
  t.minFilter=T.LinearMipmapLinearFilter
  t.needsUpdate=true
  return t
}

// Batch static details per surface and joint. The number of draw calls is
// independent of the number of pin heads, cable bends and latch teeth.
export function batch(parent:T.Group,low:boolean){
  const pieces=new Map<T.Material,T.BufferGeometry[]>()
  function put(g:T.BufferGeometry,mat:T.Material,color:number,p:V3,rotation?:T.Quaternion){
    if(rotation)g.applyQuaternion(rotation)
    g.translate(...p)
    const c=new T.Color(color),data=new Float32Array(g.getAttribute('position').count*3)
    for(let i=0;i<data.length;i+=3)c.toArray(data,i)
    g.setAttribute('color',new T.BufferAttribute(data,3))
    if(!pieces.has(mat))pieces.set(mat,[])
    pieces.get(mat)!.push(g)
  }
  function tile(mat:T.Material,c:number,p:V3,size:V3,rotation?:T.Quaternion){
    put(new T.BoxGeometry(...size),mat,c,p,rotation)
  }
  function tube(mat:T.Material,c:number,p:V3,end:V3,r:number,tip=r,n=low?6:10){
    const a=pose(p),b=pose(end),direction=b.clone().sub(a)
    const q=new T.Quaternion().setFromUnitVectors(Y,direction.normalize())
    put(new T.CylinderGeometry(tip,r,b.distanceTo(a),n),mat,c,a.lerp(b,.5).toArray(),q)
  }
  function wire(mat:T.Material,c:number,path:V3[],r=.0035){
    const arc=new T.CatmullRomCurve3(path.map(pose))
    put(new T.TubeGeometry(arc,low?6:16,r,low?4:6,false),mat,c,[0,0,0])
  }
  function build(){
    for(const [mat,pile] of pieces){
      const geometry=mergeGeometries(pile,false)
      const solid=new T.Mesh(geometry,mat)
      solid.castShadow=solid.receiveShadow=!low
      parent.add(solid)
      for(const g of pile)g.dispose()
    }
    pieces.clear()
  }
  return {put,tile,tube,wire,build}
}
export type Batch=ReturnType<typeof batch>
