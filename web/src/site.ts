import * as T from 'three/webgpu'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

import {file} from './platform'

interface Coast {
  crs:number; pixel:[number,number];gridNorthDeg:number;scale:number
  spacing:number;firstNorth:number;edge:number[]
}

export async function buildSite(low:boolean) {
  const site=new T.Group()
  const [photo,meta,raw]=await Promise.all([
    new T.TextureLoader().loadAsync('/shar.jpg'),
    file('/site.json').then(r=>r.json() as Promise<Coast>),
    file(low?'/shar-low.bin':'/shar.bin').then(r=>r.arrayBuffer())
  ])
  if(meta.crs!==32644 || meta.edge.length!==81 || meta.spacing!==250)throw Error('Invalid Sriharikota data')
  photo.colorSpace=T.SRGBColorSpace
  photo.anisotropy=low?2:8
  function shore(north:number) {
    const f=T.MathUtils.clamp((north-meta.firstNorth)/meta.spacing,0,meta.edge.length-1)
    const i=Math.min(Math.floor(f),meta.edge.length-2)
    return T.MathUtils.lerp(meta.edge[i],meta.edge[i+1],f-i)
  }
  // Identical sampled DEM nodes in both clients. Each point is ENU relative
  // to the deck followed by its image column and row, normalized from NW.
  const [magic,version,nx,ny]=new Uint32Array(raw,0,4)
  if(magic!==0x4d454453 || version!==1 || nx<2 || ny<2 || nx*ny*20+16!==raw.byteLength)
    throw Error('Invalid terrain mesh')
  const nodes=new Float32Array(raw,16)
  const grid=new T.PlaneGeometry(1,1,nx-1,ny-1)
  const data=grid.attributes.position,uv=grid.attributes.uv
  for(let i=0;i<nx*ny;i++){
    const a=i*5
    data.setXYZ(i,nodes[a],nodes[a+2],-nodes[a+1])
    uv.setXY(i,nodes[a+3],1-nodes[a+4])
  }
  // Interpolate relief in projected space for the planted area.
  const theta=T.MathUtils.degToRad(-meta.gridNorthDeg)
  const c=Math.cos(theta)*meta.scale,s=Math.sin(theta)*meta.scale
  function ground(x:number,z:number) {
    const u=(x*c-z*s+(meta.pixel[0]+1024)*10)/20480
    const v=(x*s+z*c+meta.pixel[1]*10)/20480
    let a=0,b=ny-1
    while(b-a>1) {
      const mid=(a+b)>>1
      if(nodes[mid*nx*5+4]<v)a=mid
      else b=mid
    }
    function linear(row:number) {
      let l=row*nx,r=l+nx-1
      while(r-l>1){
        const i=(l+r)>>1
        if(nodes[i*5+3]<u)l=i
        else r=i
      }
      return T.MathUtils.lerp(nodes[l*5+2],nodes[r*5+2],
        (u-nodes[l*5+3])/(nodes[r*5+3]-nodes[l*5+3]))
    }
    const top=nodes[a*nx*5+4]
    return T.MathUtils.lerp(linear(a),linear(b),(v-top)/(nodes[b*nx*5+4]-top))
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
  // The foreground, lane markings and approach loop are shared authored
  // geometry (YARD). Keep distant access spurs outside that footprint.
  const concrete=[-1,1].map(sign=>new T.BoxGeometry(1160,.21,11)
    .rotateY(sign*Math.PI/4).translate(-487,-8.73,sign*487))
  const spurs=new T.Mesh(mergeGeometries(concrete),new T.MeshStandardMaterial({color:0x767473,roughness:.86}))
  spurs.receiveShadow=true
  site.add(spurs)
  concrete.forEach(slab=>slab.dispose())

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
    if(Math.abs(z)<84 && Math.abs(x)<82 || Math.abs(x)<36 && z>63 && z<116 || x>shore(-z)-85 || x<0 && Math.abs(Math.abs(x)-Math.abs(z))<16) {
      tmp.scale.setScalar(0)
    }else{
      const size=1.3+random()*3
      tmp.position.set(x,ground(x,z)+size*.75,z)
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
