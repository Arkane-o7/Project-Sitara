import * as T from 'three/webgpu'
import {attribute,float,mix,smoothstep,texture,uniform,vec2,vec3} from 'three/tsl'

// One small, mipmapped patch shared by every fitted head. Stay in rest
// coordinates so the variation follows a smile or blink without crawling.
let pores:T.DataTexture|undefined
function grain(){
  if(pores)return pores
  const data=new Uint8Array(128*128)
  let seed=617
  for(let k=0;k<data.length;k++)data[k]=(seed=Math.imul(1664525,seed)+1013904223>>>0)>>>24
  pores=new T.DataTexture(data,128,128,T.RedFormat)
  pores.wrapS=pores.wrapT=T.RepeatWrapping
  pores.generateMipmaps=true
  pores.magFilter=T.LinearFilter
  pores.minFilter=T.LinearMipmapLinearFilter
  pores.needsUpdate=true
  return pores
}

// Reconstruct the finish across primitive boundaries on the articulated
// MakeHuman surface. A triangle-centre material choice leaves a staircase at
// the temples, nostrils and lip line, especially on the reduced mesh.
// Coordinates follow blender/portrait.py, with the eyes at y=0.
export function portraitFinish(i:number){
  const skin=uniform(new T.Color([0xac6c48,0xc2855e,0x914f32][i]))
  const lip=uniform(new T.Color([0x83463b,0xa15c50,0x733b34][i]))
  const moustache=uniform(Number(i===0))
  const p=attribute('portrait','vec3')
  const x=p.x.abs(),y=p.y,z=p.z
  const edge=y.add(x.mul(x).mul(.43)).sub(.424)
  const temple=z.sub(1.045).sub(smoothstep(.48,.66,x).mul(.084))
  const band=edge.max(temple.negate())
  const seam=smoothstep(-.017,.016,band)
  const occlusion=smoothstep(-.172,-.01,band).mul(.42).oneMinus()
  const arch=y.add(.66).sub(smoothstep(0,.085,x).mul(.014))
  const mouth=x.div(.269).pow(2).add(arch.div(.097).pow(2))
  const vermilion=smoothstep(.62,1.18,mouth).oneMinus().mul(smoothstep(1.25,1.35,z))
  const crease=smoothstep(.003,.019,arch.add(.004).abs()).oneMinus().mul(vermilion)
  const nostril=x.sub(.098).div(.061).pow2().add(y.add(.459).div(.037).pow2())
  const nose=smoothstep(.43,1.3,nostril).oneMinus().mul(smoothstep(1.34,1.395,z))
  const hairline=y.add(.54).add(x.mul(x).mul(1.05))
  const hair=smoothstep(.019,.067,hairline.abs()).oneMinus().mul(smoothstep(.175,.264,x).oneMinus())
    .mul(smoothstep(1.31,1.39,z)).mul(moustache)
  const tone=mix(skin,lip,vermilion).mul(crease.mul(.55).oneMinus()).mul(nose.mul(.74).oneMinus())
  const uv=vec2(p.x.add(z.mul(.29)),y)
  const detail=texture(grain(),uv.mul(1.18)).r.sub(.5)
  const mottling=texture(grain(),uv.mul(.195)).r.sub(.5)
  const orbit=x.sub(.306).div(.246).pow2().add(y.sub(.016).div(.142).pow2())
  const shade=smoothstep(.18,1.28,orbit).oneMinus().mul(.23)
  const textureTint=vec3(1,.99,1).add(vec3(.11,.19,.16).mul(mottling)).add(detail.mul(.16))
  // Keep the variation anchored in rest space as the jaw and lids move.
  // The nose and forehead are smoother. Warm the cheek planes below the
  // sockets and let the hood occlude the jaw, without emitting in shadow.
  const cheek=x.sub(.41).div(.33).pow2().add(y.add(.32).div(.265).pow2())
  const blush=smoothstep(.08,1.28,cheek).oneMinus().mul(smoothstep(1,1.2,z))
  const bridge=smoothstep(.05,.24,x).oneMinus().mul(smoothstep(1.29,1.47,z))
  const brow=smoothstep(.06,.32,y).mul(smoothstep(.3,.63,x).oneMinus())
  const cavity=smoothstep(-.99,-.69,y).mul(.24).add(.76)
  const complexion=vec3(1,.993,.98).add(vec3(.148,-.016,-.034).mul(blush))
  const flesh=mix(tone,vec3(.038,.018,.012),hair.mul(.86)).mul(occlusion).mul(complexion).mul(cavity)
    .mul(textureTint).mul(shade.oneMinus())
  const hood=vec3(.0152,.0212,.0343).mul(float(1).sub(smoothstep(.01,.052,band).oneMinus().mul(.28)))
  const finish=new T.MeshStandardNodeMaterial({vertexColors:true})
  finish.colorNode=mix(flesh,hood,seam)
  const smooth=bridge.max(brow).mul(.145).add(vermilion.mul(.18))
  finish.roughnessNode=mix(float(.63).add(detail.mul(.16)).sub(smooth),float(.87),seam)
  return finish
}
