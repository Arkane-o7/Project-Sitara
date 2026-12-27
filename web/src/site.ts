import * as T from 'three/webgpu'
import {dot,length,max,min,mix,positionView,screenCoordinate,smoothstep,texture,uniform,uv,vec2,vec3} from 'three/tsl'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

import {file} from './platform'

interface Coast {
  crs:number; pixel:[number,number];gridNorthDeg:number;scale:number
  spacing:number;firstNorth:number;edge:number[]
}

export async function buildSite(low:boolean,photo:T.Texture) {
  const site=new T.Group()
  const [meta,raw]=await Promise.all([
    file('/site.json').then(r=>r.json() as Promise<Coast>),
    file(low?'/shar-low.bin':'/shar.bin').then(r=>r.arrayBuffer())
  ])
  if(meta.crs!==32644 || meta.edge.length!==81 || meta.spacing!==250)throw Error('Invalid Sriharikota data')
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
  const data=grid.attributes.position,coords=grid.attributes.uv
  for(let i=0;i<nx*ny;i++){
    const a=i*5
    data.setXYZ(i,nodes[a],nodes[a+2],-nodes[a+1])
    coords.setXY(i,nodes[a+3],1-nodes[a+4])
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
  // Match the Mac transition on actual terrain range. The same close raster
  // is also sampled by the atmospheric shader below the local relief.
  const groundMaterial=new T.MeshStandardNodeMaterial({roughness:.94,side:T.DoubleSide})
  const st=uv(), border=min(st,st.oneMinus())
  const weight=smoothstep(0,.055,min(border.x,border.y))
    .mul(smoothstep(1100,5600,length(positionView)).oneMinus())
  const noise=dot(screenCoordinate.xy.floor(),vec2(.06711056,.00583715)).fract().mul(52.982).fract()
  groundMaterial.maskNode=weight.greaterThan(noise.add(.00001))
  const spill=uniform(0)
  const pos=st.mul(20480).sub(vec2(16828.3875,20480-11458.4562))
  const seams=pos.div(4.8).fract().sub(.5).abs()
  const joint=smoothstep(.486,.499,max(seams.x,seams.y))
  const concreteTint=vec3(.147,.141,.137).mul(joint.mul(.34).oneMinus())
  const base=mix(concreteTint,texture(photo).rgb.mul(.25),smoothstep(45,61,max(pos.x.abs(),pos.y.abs())))
  groundMaterial.colorNode=base.mul(spill.mul(smoothstep(55,215,length(pos)).mul(.66).add(.31)).oneMinus())
  const land=new T.Mesh(grid,groundMaterial)
  land.receiveShadow=true
  site.add(land)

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
  const leaves=new T.MeshStandardNodeMaterial({roughness:1,flatShading:true})
  // Retire subpixel crowns into the same observed field that supplies their colours.
  leaves.maskNode=smoothstep(750,1750,length(positionView)).oneMinus().greaterThan(noise.add(.00001))
  const crowns=new T.InstancedMesh(new T.DodecahedronGeometry(1,0),leaves,count)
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
    // Approximate linear reflectance from the green A08 pixels around the pad.
    const shade=random()
    crowns.setColorAt(i,colour.setRGB(.021+.03*shade,.042+.023*shade+.003*(random()-.5),
      .019+.018*shade+.004*(random()-.5)))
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
  site.add(deck,lamps)
  function light(local:number,range:number,yaw:number) {
    deck.rotation.y=yaw
    spill.value=local
    land.visible=range<18500
    deck.visible=lamps.visible=spurs.visible=range<5600
    crowns.visible=range<2700
  }
  return {root:site,light}
}
