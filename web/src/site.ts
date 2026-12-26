import * as T from 'three/webgpu'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

import {file} from './platform'

interface Coast {
  crs:number; pixel:[number,number];gridNorthDeg:number;scale:number
  spacing:number;firstNorth:number;edge:number[]
}

export async function buildSite(low:boolean) {
  const site=new T.Group()
  const [photo,meta]=await Promise.all([
    new T.TextureLoader().loadAsync('/sriharikota.jpg'),
    file('/site.json').then(r=>r.json() as Promise<Coast>)
  ])
  if(meta.crs!==32644 || meta.edge.length!==81 || meta.spacing!==250)throw Error('Invalid Sriharikota data')
  photo.colorSpace=T.SRGBColorSpace
  photo.anisotropy=low?2:8
  function shore(north:number) {
    const f=T.MathUtils.clamp((north-meta.firstNorth)/meta.spacing,0,meta.edge.length-1)
    const i=Math.min(Math.floor(f),meta.edge.length-2)
    return T.MathUtils.lerp(meta.edge[i],meta.edge[i+1],f-i)
  }
  // UTM grid north differs slightly from true north at the Second Launch Pad.
  const angle=T.MathUtils.degToRad(-meta.gridNorthDeg)
  const cos=Math.cos(angle)/meta.scale,sin=Math.sin(angle)/meta.scale
  const west=-meta.pixel[0]*10,top=meta.pixel[1]*10
  // End rows at the image limits. Interior rows contain every beach sample.
  const rows=[top]
  for(let n=11250;n>=-9000;n-=125)rows.push(n)
  rows.push(top-20480)
  const segments=low?48:96
  const grid=new T.PlaneGeometry(1,1,segments,rows.length-1).rotateX(-Math.PI/2)
  const data=grid.attributes.position,uv=grid.attributes.uv
  for(let row=0;row<rows.length;row++){
    const n=rows[row],beach=shore(n)
    for(let col=0;col<=segments;col++){
      const i=row*(segments+1)+col
      const e=col===segments?beach:T.MathUtils.lerp(west,beach-50,col/(segments-1))
      const x=cos*e-sin*n,z=-sin*e-cos*n
      data.setXYZ(i,x,(col===segments?-14.2:-8.15)-(x*x+z*z)/12756273.2,z)
      uv.setXY(i,(e-west)/20480,1-(top-n)/20480)
    }
  }
  grid.computeVertexNormals()
  const land=new T.Mesh(grid,new T.MeshStandardMaterial({map:photo,roughness:.97,side:T.DoubleSide}))
  land.receiveShadow=true
  site.add(land)

  const seaShape=new T.PlaneGeometry(42000,42000,128,128).rotateX(-Math.PI/2)
  const seaData=seaShape.attributes.position
  for(let i=0;i<seaData.count;i++){
    const x=seaData.getX(i),z=seaData.getZ(i)
    seaData.setY(i,-14-(x*x+z*z)/12756273.2)
  }
  seaShape.computeVertexNormals()
  const ocean=new T.Mesh(seaShape,new T.MeshStandardMaterial({color:0x26475a,roughness:.37,metalness:.13}))
  site.add(ocean)
  const concrete:T.BufferGeometry[]=[],metal:T.BufferGeometry[]=[],paint:T.BufferGeometry[]=[]
  const slab=(group:T.BufferGeometry[],x:number,y:number,z:number,w:number,h:number,d:number,ry=0)=>{
    group.push(new T.BoxGeometry(w,h,d).rotateY(ry).translate(x,y,z))
  }
  // Estimated civil interface beneath the authored mobile platform.
  for(const sign of [-1,1]){
    slab(concrete,0,-6.05,sign*10.7,29,4.02,9.1)
    slab(concrete,sign*10.5,-6.1,0,8,4,12.4)
    slab(concrete,sign*31.3,-8,0,34,.28,96)
    slab(concrete,0,-8,sign*31.7,29,.28,32.6)
    for(let k=-6;k<=6;k++){
      slab(paint,sign*29,-7.85,k*7,.14,.04,3.6)
      slab(metal,sign*16.75,-7.84,k*7,.34,.08,6.9)
    }
    slab(concrete,-469,-7.91,sign*469,1300,.21,11,sign*Math.PI/4)
    for(const rail of [-2.1,2.1])slab(metal,-469,-7.75,469*sign+rail,1300,.18,.21,sign*Math.PI/4)
  }
  function merge(list:T.BufferGeometry[],color:number,roughness:number) {
    const mesh=new T.Mesh(mergeGeometries(list),new T.MeshStandardMaterial({color,roughness}))
    mesh.receiveShadow=true
    mesh.castShadow=true
    site.add(mesh)
    for(const item of list)item.dispose()
  }
  merge(concrete,0x767473,.86)
  merge(metal,0x425061,.5)
  merge(paint,0xd9ae5e,.6)

  // Spatially clustered low canopy. Keep the two visible diagonal access
  // corridors clear. Individual tree species and locations are illustrative.
  let seed=270122
  const random=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
  const count=low?1900:6200
  const crowns=new T.InstancedMesh(new T.DodecahedronGeometry(1,0),
    new T.MeshStandardMaterial({roughness:1,flatShading:true}),count)
  const tmp=new T.Object3D()
  const colour=new T.Color()
  for(let i=0;i<count;i++){
    const cluster=Math.floor(i/32)
    const angle=cluster*2.399
    const radius=80+700*((cluster*.618)%1)
    const x=Math.cos(angle)*radius+(random()-.5)*104
    const z=Math.sin(angle)*radius+(random()-.5)*106
    if(Math.abs(z)<65 && Math.abs(x)<70 || x>shore(-z)-85 || x<0 && Math.abs(Math.abs(x)-Math.abs(z))<16) {
      tmp.scale.setScalar(0)
    }else{
      const size=1.3+random()*3
      tmp.position.set(x,-7+size*.5,z)
      tmp.scale.set(size*1.24,size*(.8+random()),size*1.3)
      tmp.rotation.set(random()*.3,angle,random()*.4)
    }
    tmp.updateMatrix()
    crowns.setMatrixAt(i,tmp.matrix)
    crowns.setColorAt(i,colour.setHSL(.18+random()*.1,.29+random()*.28,.11+random()*.13))
  }
  site.add(crowns)
  const deck=new T.Group()
  for (const h of [5,24,43]) {
    const lamp=new T.PointLight(0xffcb90,380,21,1.8)
    lamp.position.set(2,h,-7.2)
    deck.add(lamp)
  }
  const lamps=new T.InstancedMesh(new T.SphereGeometry(.14,6,4),new T.MeshBasicMaterial({color:0xffcd77}),66)
  for(let i=0;i<lamps.count;i++){
    tmp.scale.setScalar(1)
    tmp.position.set(-24-i*7,-4,(i%2?1:-1)*(36+i*7))
    tmp.updateMatrix()
    lamps.setMatrixAt(i,tmp.matrix)
  }
  deck.add(lamps)
  site.add(deck)
  return site
}
