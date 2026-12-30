import * as T from 'three/webgpu'
import {dot,float,length,max,min,mix,positionLocal,positionView,smoothstep,texture,uniform,uv,vec2,vec3} from 'three/tsl'

import {apronLight,groundDetail,hallLight} from './ground-detail'
import {buildGrove} from './grove'
import {file} from './platform'

interface Coast {
  crs:number; pixel:[number,number];gridNorthDeg:number;scale:number
  spacing:number;firstNorth:number;edge:number[]
}

export async function buildSite(low:boolean,photo:T.Texture) {
  const site=new T.Group()
  const solar=uniform(new T.Vector3())
  const [meta,raw,crowns,cut]=await Promise.all([
    file('/site.json').then(r=>r.json() as Promise<Coast>),
    file(low?'/shar-low.bin':'/shar.bin').then(r=>r.arrayBuffer()),
    buildGrove(low,solar),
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
  const groundMaterial=new T.MeshPhysicalNodeMaterial({specularIntensity:.20,roughness:.94,side:T.DoubleSide,transparent:true,forceSinglePass:true})
  const st=uv(), border=min(st,st.oneMinus())
  const fadeScale=uniform(1)
  const weight=smoothstep(0,.055,min(border.x,border.y))
    .mul(smoothstep(1100,5600,length(positionView)).mul(fadeScale).oneMinus())
  // Blend at the range boundary instead of a visible screen-door pattern
  // across the coast. Render before the other transparent local effects.
  groundMaterial.opacityNode=weight
  groundMaterial.maskNode=weight.greaterThan(.00001)
  const spill=uniform(0)
  const yawAxis=uniform(new T.Vector2(1,0))
  const hallSun=uniform(new T.Vector3())
  const grain=groundDetail(low)
  // Use local metres, independent of the rebased flight origin. The DEM
  // and registered satellite raster retain their original coordinates.
  const p=positionLocal.xz
  const pad=vec2(p.x.mul(yawAxis.x).sub(p.y.mul(yawAxis.y)),dot(p,yawAxis.yx))
  const coarse=texture(grain,p.div(252))
  const mid=texture(grain,p.div(46).add(coarse.rg.mul(.035)))
  const fine=texture(grain,p.div(6.7))
  const pixel=texture(photo).rgb.mul(.25)
  const water=smoothstep(.002,.018,pixel.b.sub(pixel.r))
  const variation=coarse.r.mul(.41).add(mid.r.mul(.37)).add(fine.g.mul(.22)).sub(.5)
  const cover=smoothstep(-.034,.008,pixel.g.sub(pixel.r).add(variation.mul(.09)))
  const earth=mix(vec3(.157,.134,.064),vec3(.052,.12,.029),cover)
  const textureLight=variation.mul(1.44).add(1).sub(mid.b.mul(.15)).add(mid.g.sub(.5).mul(.47))
  const scrub=mix(pixel,earth,float(.5)).mul(textureLight)
  const landColour=mix(scrub,pixel,water)
  // Far-side penetration and a short contact component from the registered
  // canopy. Offset along the actual local solar vector, including at dusk.
  const footprint=p.add(vec2(2048,2570)).div(4096)
  const edge=min(footprint,footprint.oneMinus())
  const inside=smoothstep(0,.012,min(edge.x,edge.y))
  const canopy=texture(crowns.field,footprint).r
  const direction=solar.xz.div(solar.y.max(.27).mul(4096))
  const a=smoothstep(.10,.31,texture(crowns.field,footprint.add(direction.mul(3))).r)
  const b=smoothstep(.33,.56,texture(crowns.field,footprint.add(direction.mul(8))).r)
  const shadow=max(a,b).mul(smoothstep(-.01,.19,solar.y))
  const root=smoothstep(0,.42,canopy)
  const shade=root.mul(.62).add(shadow.mul(.47)).clamp(0,.78).mul(inside)
  const wooded=mix(landColour,vec3(.046,.061,.024).mul(textureLight),root.mul(inside).mul(.50))
  const soil=wooded.mul(shade.oneMinus())
  const yard=smoothstep(45,61,max(pad.x.abs(),pad.y.abs()))
  const stone=vec3(.147,.141,.137).mul(mid.r.mul(.46).add(fine.g.mul(.24)).add(.65))
  const base=mix(stone,soil,yard).mul(apronLight(pad)).mul(hallLight(pad,hallSun))
  // The sky fill is metered for the white stack. Distant undergrowth
  // sees a smaller patch of sky, as do the crown cards in grove.ts.
  // Limit indirect light, preserving the moving pool from the engines.
  const lowSun=smoothstep(-.12,.19,solar.y).oneMinus()
  groundMaterial.aoNode=lowSun.mul(smoothstep(50,198,length(p))).mul(.61).oneMinus()
  groundMaterial.colorNode=base.mul(spill.mul(smoothstep(55,215,length(p)).mul(.66).add(.31)).oneMinus())
  const land=new T.Mesh(grid,groundMaterial)
  land.renderOrder=-5
  land.receiveShadow=true
  site.add(land)

  // Rails, approach paving and apron fixtures come from the shared pad export.
  site.add(crowns.clumps)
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
  function light(local:number,range:number,yaw:number,inside:number,sun:T.Vector3) {
    // The top lamp was flooding the sealed cabin through the hull.
    // Other deck lamps fall off before reaching the crew station.
    upper.intensity=128*(1-inside)
    solar.value.copy(sun)
    hallSun.value.copy(sun).applyAxisAngle(deck.up,-yaw)
    yawAxis.value.set(Math.cos(yaw),Math.sin(yaw))
    deck.rotation.y=yaw
    spill.value=local
    land.visible=range<18500
    crowns.clumps.visible=range<5100
    crowns.detail.visible=range<(low?840:1610)
  }
  function fades(land:boolean,trees:boolean){
    fadeScale.value=+land
    crowns.fadeScale.value=+trees
  }
  return {root:site,deck,light,grain,hallSun,fades,wind:crowns.move}
}
