import * as T from 'three/webgpu'
import {dot,length,max,min,mix,positionView,screenCoordinate,smoothstep,texture,uniform,uv,vec2,vec3} from 'three/tsl'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

import {buildGrove} from './grove'
import {file} from './platform'

interface Coast {
  crs:number; pixel:[number,number];gridNorthDeg:number;scale:number
  spacing:number;firstNorth:number;edge:number[]
}

export async function buildSite(low:boolean,photo:T.Texture) {
  const site=new T.Group()
  const [meta,raw,crowns]=await Promise.all([
    file('/site.json').then(r=>r.json() as Promise<Coast>),
    file(low?'/shar-low.bin':'/shar.bin').then(r=>r.arrayBuffer()),
    buildGrove(low)
  ])
  if(meta.crs!==32644 || meta.edge.length!==81 || meta.spacing!==250)throw Error('Invalid Sriharikota data')
  photo.anisotropy=low?2:8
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

  site.add(crowns)
  const tmp=new T.Object3D()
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
    crowns.visible=range<5100
  }
  return {root:site,light}
}
