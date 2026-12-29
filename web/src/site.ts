import * as T from 'three/webgpu'
import {dot,length,max,min,mix,positionView,screenCoordinate,smoothstep,texture,uniform,uv,vec2,vec3} from 'three/tsl'

import {buildGrove} from './grove'
import {file} from './platform'

interface Coast {
  crs:number; pixel:[number,number];gridNorthDeg:number;scale:number
  spacing:number;firstNorth:number;edge:number[]
}

export async function buildSite(low:boolean,photo:T.Texture) {
  const site=new T.Group()
  const [meta,raw,crowns,cut]=await Promise.all([
    file('/site.json').then(r=>r.json() as Promise<Coast>),
    file(low?'/shar-low.bin':'/shar.bin').then(r=>r.arrayBuffer()),
    buildGrove(low),
    file(low?'/cut-low.bin':'/cut.bin').then(r=>r.arrayBuffer())
  ])
  if(meta.crs!==32644 || meta.edge.length!==81 || meta.spacing!==250)throw Error('Invalid Sriharikota data')
  photo.anisotropy=low?2:8
  // Identical sampled DEM nodes in both clients. Each point is ENU relative
  // to the deck followed by its image column and row, normalized from NW.
  const [magic,version,nx,ny]=new Uint32Array(raw,0,4)
  if(magic!==0x4d454453 || version!==1 || nx<2 || ny<2 || nx*ny*20+16!==raw.byteLength)
    throw Error('Invalid terrain mesh')
  const nodes=new Float32Array(raw,16)
  // SCUT removes terrain facets over the open First Pad duct. Keep the
  // measured height field for terrain queries and vegetation placement.
  const [tag,revision,w,h,count,extra]=new Uint32Array(cut,0,6)
  if(tag!==0x54554353||revision!==1||w!==nx||h!==ny||!count||count>128||
     !extra||extra>3072||extra%3||cut.byteLength!==24+count*4+extra*20)
    throw Error('Invalid First Pad terrain cut')
  const skip=new Uint32Array(cut,24,count)
  const patch=new Float32Array(cut,24+count*4)
  const grid=new T.BufferGeometry()
  const data=new T.BufferAttribute(new Float32Array((nx*ny+extra)*3),3)
  const coords=new T.BufferAttribute(new Float32Array((nx*ny+extra)*2),2)
  grid.setAttribute('position',data)
  grid.setAttribute('uv',coords)
  for(let i=0;i<nx*ny;i++){
    const a=i*5
    // Lower the coarse earth under the fixed apron liner. The fine
    // concrete lip and both sloped deflector faces are in the shared pack.
    const pit=Math.max(Math.abs(nodes[a]),Math.abs(nodes[a+1]))<12.5
    data.setXYZ(i,nodes[a],pit?-28:nodes[a+2],-nodes[a+1])
    coords.setXY(i,nodes[a+3],1-nodes[a+4])
  }
  const tri=new (nx*ny+extra>65535?Uint32Array:Uint16Array)(
    6*(nx-1)*(ny-1)-count*3+extra)
  let face=0,removed=0,k=0
  for(let row=0;row<ny-1;row++)for(let col=0;col<nx-1;col++){
    const i=row*nx+col
    if(face++===skip[removed])removed++
    else {tri[k++]=i;tri[k++]=i+nx;tri[k++]=i+1}
    if(face++===skip[removed])removed++
    else {tri[k++]=i+1;tri[k++]=i+nx;tri[k++]=i+nx+1}
  }
  if(removed!==count)throw Error('Invalid First Pad cut index')
  for(let i=0;i<extra;i++){
    const j=nx*ny+i,a=5*i
    data.setXYZ(j,patch[a],patch[a+2],-patch[a+1])
    coords.setXY(j,patch[a+3],1-patch[a+4])
    tri[k++]=j
  }
  grid.setIndex(new T.BufferAttribute(tri,1))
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

  // Rails, approach paving and apron fixtures come from the shared pad export.
  site.add(crowns)
  const deck=new T.Group()
  const upper=new T.SpotLight(0xffebcf,128,18,1.12,.72,2)
  for (const h of [5,24,43]) {
    // The work floods face out from the tower across the launcher.
    // A bare point source was projecting through the lift and arm walls.
    const lamp=h===43?upper:new T.SpotLight(0xffcb90,380,21,1.12,.72,1.8)
    lamp.position.set(2,h,-7.2)
    lamp.target.position.set(0,h-1.1,0)
    deck.add(lamp,lamp.target)
  }
  site.add(deck)
  function light(local:number,range:number,yaw:number,inside:boolean) {
    // The top lamp was flooding the sealed cabin through the hull.
    // Other deck lamps fall off before reaching the crew station.
    upper.intensity=inside?0:128
    deck.rotation.y=yaw
    spill.value=local
    land.visible=range<18500
    deck.visible=range<5600
    crowns.visible=range<5100
  }
  return {root:site,light}
}
