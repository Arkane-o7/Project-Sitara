import * as T from 'three/webgpu'
import {Fn,If,Loop,abs,asin,atan,cameraPosition,cos,dFdx,dFdy,dot,exp,float,length,log2,max,min,mix,
  normalize,positionWorld,pow,select,smoothstep,sqrt,texture,uniform,vec2,vec3} from 'three/tsl'
import type {coastalAir} from './coastal-air'
import {localStorm} from './storm'
import type {Frame} from './coordinates'
import type {MoonLight} from './moon'
import type {earthLayers,peninsulaLayers} from './earth'

type Scalar=T.Node<'float'>
type Triple=T.Node<'vec3'>

// Air model from desktop/Shaders/Planet.ush. In flight a ray sees one
// globe plus atmosphere. The local relief mesh only supplies close detail.
// Ray distances in km, east / up / south. Geographic V grows north in Three.
export function createSky(low:boolean,earth:Awaited<ReturnType<typeof earthLayers>>,
                          detail:T.Texture,region:T.Texture,peninsula:Awaited<ReturnType<typeof peninsulaLayers>>,
                          aerosol:ReturnType<typeof coastalAir>) {
  // Below the source footprint, vary the light distribution without
  // drawing invented streets or adding emission beyond the recorded areas.
  const sparkle=new Uint8Array(256*256)
  let seed=4081
  for(let i=0;i<sparkle.length;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    sparkle[i]=Math.round(255*(seed/4294967296)**7)
  }
  const flecks=new T.DataTexture(sparkle,256,256,T.RedFormat)
  flecks.wrapS=flecks.wrapT=T.RepeatWrapping
  flecks.magFilter=T.LinearFilter
  flecks.minFilter=T.LinearMipmapLinearFilter
  flecks.generateMipmaps=true
  flecks.needsUpdate=true
  const up=uniform(new T.Vector3(0,1,0))
  const origin=uniform(new T.Vector3())
  const height=uniform(0),radius=uniform(6378.1366),level=uniform(0)
  const {sun,day,air,drift}=earth
  const lunar=uniform(0),moon=uniform(new T.Vector3(0,1,0))
  const storm=localStorm(low,air)
  const steps=low?7:16
  const layer=uniform(6),cirrus=uniform(new T.Vector3()),samples=low?2:6
  const geographic=(d:Triple)=>{
    const lateral=d.y.mul(origin.x).add(d.z.mul(origin.y))
    const north=d.y.mul(origin.y).sub(d.z.mul(origin.x))
    return vec2(atan(d.x,lateral).add(origin.z).mul(.5/Math.PI).add(.5),
      asin(north.clamp(-1,1)).mul(1/Math.PI).add(.5))
  }
  function column(z:Scalar,cosine:Scalar,H:number){
    const v=abs(cosine)
    const near=exp(z.div(-H)).mul(H).div(v.mul(.58)
      .add(sqrt(v.mul(v).mul(.1764).add(float(.63662*H).div(radius)))))
    const edge=z.sub(radius.mul(sqrt(cosine.mul(cosine).oneMinus().clamp(0,1)).oneMinus()))
    const chord=sqrt(radius.mul(2*Math.PI*H)).mul(exp(edge.max(0).div(-H)))
    return select(cosine.greaterThanEqual(0),near,chord.sub(near).max(0))
  }

  const shade=Fn(()=>{
    const ray=normalize(positionWorld.sub(cameraPosition))
    const pixelAngle=max(length(dFdx(ray)),length(dFdy(ray))).toVar()
    const eye=up.mul(height.add(radius))
    const b=dot(eye,ray), c=height.mul(radius.mul(2).add(height))
    const disc=b.mul(b).sub(c)
    const ground=b.lessThan(0).and(disc.greaterThanEqual(0))
    const surface=c.div(max(.0001,sqrt(max(0,disc)).sub(b)))
    const top=disc.add(radius.mul(2).add(100).mul(100))
    const edge=sqrt(top.max(0))
    const start=max(0,b.negate().sub(edge))
    const stop=select(ground,surface,max(0,edge.sub(b)))
    const span=max(0,stop.sub(start))
    const high=smoothstep(15,100,height)
    const fill=(elevation:Scalar,base:number)=>mix(float(1),
      smoothstep(-.065,.015,elevation).mul(1-base).add(base),high)
    const mu=dot(ray,sun).clamp(-1,1)
    const beta=vec3(.005802,.013558,.033100)
    const pR=mu.mul(mu).add(1).mul(.0596831)
    const pM=float(.0286479).div(pow(max(.04,float(1.64).sub(mu.mul(1.6))),1.5))
    // A limb ray can enter the layer twice. Clip both intervals to the
    // observer and terrain. Keep the air contributions at each midpoint.
    const base=layer.sub(1),cap=layer.add(1)
    const outer=disc.add(radius.mul(2).add(cap).mul(cap))
    const inner=disc.add(radius.mul(2).add(base).mul(base))
    const capRoot=sqrt(max(0,outer)),baseRoot=sqrt(max(0,inner))
    const below=height.lessThan(base)
    const crossesBase=b.lessThan(0).and(inner.greaterThan(0)).and(below.not())
    const enter=select(below,baseRoot.sub(b),max(0,b.negate().sub(capRoot)))
    const leave=min(stop,select(crossesBase,b.negate().sub(baseRoot),capRoot.sub(b)))
    const cloudAt=enter.add(leave).mul(.5)
    const farStart=baseRoot.sub(b)
    const farStop=min(stop,capRoot.sub(b))
    const second=crossesBase.and(ground.not()).and(farStop.greaterThan(farStart))
    const farAt=farStart.add(farStop).mul(.5)
    const farLight=vec3(0).toVar(),farThrough=vec3(1).toVar()
    const through=vec3(1).toVar(), light=vec3(0).toVar()
    const toCloud=vec3(1).toVar(), cloudLight=vec3(0).toVar()
    If(top.greaterThan(0).and(span.greaterThan(0)),()=>{
      const previous=start.toVar()
      Loop(steps,({i})=>{
        const u=float(i).add(1).div(steps)
        const s=select(ground,u.mul(u.oneMinus().add(1)),select(b.greaterThan(0),u.mul(u),u))
        const end=start.add(span.mul(s))
        const ds=end.sub(previous).toVar()
        const mid=previous.add(ds.mul(.5)).toVar()
        previous.assign(end)
        const hit=eye.add(ray.mul(mid)), z=max(0,length(hit).sub(radius))
        const cosine=dot(normalize(hit),sun)
        const clearance=cosine.add(sqrt(z.mul(2).div(radius)))
        const visible=smoothstep(-.005,.005,clearance)
        const direct=exp(beta.mul(column(z,cosine,8)).add(column(z,cosine,1.2).mul(.00444)).negate()).mul(visible)
        const mol=beta.mul(exp(z.div(-8))), haze=exp(z.div(-1.2)).mul(.00444)
        const extinction=mol.add(haze)
        const segment=exp(extinction.mul(ds).negate())
        const blue=smoothstep(-.295,-.03,cosine)
        const twilight=blue.mul(smoothstep(-.075,.12,cosine).oneMinus())
        const indirect=vec3(.043,.092,.157).mul(blue).add(vec3(.001,.002,.006))
          .mul(mix(float(1),float(.19),smoothstep(25,260,height).mul(smoothstep(.86,1,mu))))
          .add(vec3(.48,.14,.035).mul(twilight).mul(pow(mu.max(0),5)).mul(exp(z.div(-18))))
          .mul(fill(clearance,.004))
        const source=direct.mul(mol.mul(pR).add(haze.mul(.9).mul(pM))).mul(12.5).add(indirect.mul(extinction))
        // Fractional segment at the layer avoids bands as the view moves
        // through an atmospheric integration step.
        const fraction=cloudAt.sub(mid).div(max(ds,.00001)).add(.5).clamp(0,1)
        const scattered=through.mul(segment.oneMinus()).toVar()
        const contribution=scattered.mul(source).div(max(extinction,vec3(1e-8))).toVar()
        light.addAssign(contribution)
        cloudLight.addAssign(contribution.mul(fraction))
        toCloud.subAssign(scattered.mul(fraction))
        const distantFraction=farAt.sub(mid).div(max(ds,.00001)).add(.5).clamp(0,1)
        farLight.addAssign(contribution.mul(distantFraction))
        farThrough.subAssign(scattered.mul(distantFraction))
        through.mulAssign(segment)
      })
    })

    const solid=vec3(0).toVar()
    If(ground,()=>{
      const normal=normalize(eye.add(ray.mul(surface)))
      const uv=geographic(normal)
      const l=dot(normal,sun)
      const daylight=smoothstep(-.105,.16,l)
      const albedo=texture(day,uv).level(level).rgb.toVar()
      const city=texture(air,uv).level(level).r.toVar()
      // C1, 70–86° E and 4–20° N. Textures share the north-west
      // corner. Three flips the JPEG vertically on upload.
      const area=vec2(uv.x.fract().mul(360).sub(250),float(110).sub(uv.y.mul(180))).div(16)
      const rim=min(area,area.oneMinus())
      const inside=min(rim.x,rim.y)
      const incidence=abs(dot(normal,ray)).max(.06)
      const footprint=surface.mul(pixelAngle).div(sqrt(incidence))
      const areaMip=log2(max(1,footprint.mul(low?.54:1.08)))
      const blendArea=smoothstep(0,.115,inside).mul(smoothstep(3,12,surface))
        .mul(smoothstep(4.5,6.8,areaMip).oneMinus())
      If(inside.greaterThan(0).and(l.greaterThan(-.105)),()=>{
        const colour=texture(peninsula.day,vec2(area.x,area.y.oneMinus())).level(areaMip).rgb
        albedo.assign(mix(albedo,colour,blendArea))
      })
      const sea=smoothstep(.006,.047,albedo.b.sub(albedo.r)).toVar()
      const sunward=radius.mul(l.max(0))
      const rise=layer.mul(radius.mul(2).add(layer))
      const distance=rise.div(sqrt(sunward.mul(sunward).add(rise)).add(sunward))
      const shadePoint=normalize(normal.mul(radius).add(sun.mul(distance)))
      const shadowUV=geographic(shadePoint).add(drift)
      const cover=texture(air,shadowUV).level(level).g
      const shadow=cover.mul(smoothstep(-.03,.08,l)).toVar()
      const st=shadowUV.mul(vec2(13,7)).fract()
      const soft=log2(max(1,surface.mul(pixelAngle).mul(.66))).max(1)
      const structure=texture(air,vec2(st.x,st.y.mul(2).sub(1).abs().oneMinus())).level(soft).b
      const opticalDepth=shadow.mul(structure.mul(1.55).add(.38)).mul(2.15)
      shadow.assign(exp(opticalDepth.negate()).oneMinus())
      If(normal.y.greaterThan(.9996),()=>{
        // Local transverse Mercator grid. Blend the 120 km overview and
        // 20.48 km close-up independently before evaluating surface light.
        const en=vec2(normal.x,normal.z.negate()).mul(radius)
        const grid=en.add(vec2(en.y,en.x.negate()).mul(.00318594)).mul(.99968565)
        function layer(map:T.Texture,lod:number,regional:boolean){
          const st=regional?grid.div(120).add(.5):grid.add(vec2(16.8283875,20.48-11.4584562)).div(20.48)
          const edge=min(st,st.oneMinus())
          const fade=regional?smoothstep(35,59,length(grid)).oneMinus():smoothstep(0,.095,min(edge.x,edge.y))
          const blend=regional?fade.mul(smoothstep(95,320,surface).oneMinus()):fade
          const mip=log2(max(.001,surface).mul(lod)).clamp(0,10)
          const local=texture(map,st).level(mip).rgb.mul(.25)
          albedo.assign(mix(albedo,local,blend))
          sea.assign(mix(sea,smoothstep(.005,.04,local.b.sub(local.r)),blend))
          city.mulAssign(blend.mul(regional?.86:1).oneMinus())
        }
        layer(region,.016,true)
        layer(detail,.082,false)
      })
      // Blend radiance proxies *before* assigning the display palette.
      // The inner coast uses 240 samples/degree. Keep the filtering
      // footprint in kilometres across all three grids.
      const emission=vec3(2.6,1.29,.48).mul(city).mul(city).toVar()
      If(surface.greaterThan(3).and(l.lessThan(.012)),()=>{
        // The final row on Low contains half a source row of padding.
        const globalUV=vec2(uv.x,uv.y.oneMinus().mul(low?1687.5/1688:1))
        const lod=log2(max(1,footprint.mul(low?.084:.168)))
        const lights=texture(peninsula.world,globalUV).level(lod).r.toVar()
        const diffuse=texture(peninsula.world,globalUV).level(lod.add(1.2)).r.toVar()
        const coast=area.mul(2).sub(vec2(.625,.25))
        If(inside.greaterThan(0),()=>{
          lights.assign(mix(lights,texture(peninsula.night,area).level(areaMip).r,blendArea))
          diffuse.assign(mix(diffuse,texture(peninsula.night,area).level(areaMip.add(2.3)).r,blendArea))
          const margin=min(coast,coast.oneMinus())
          const edge=min(margin.x,margin.y)
          If(edge.greaterThan(0),()=>{
            const mip=log2(max(1,footprint.mul(2.16)))
            const blend=smoothstep(0,.085,edge).mul(smoothstep(4.5,6.8,mip).oneMinus())
            lights.assign(mix(lights,texture(peninsula.coast,coast).level(mip).r,blend))
            diffuse.assign(mix(diffuse,texture(peninsula.coast,coast).level(mip.add(2.3)).r,blend))
          })
        })
        // A06 is grayscale. Vary tint and concentration inside recorded
        // emission. Use integer repeats across the longitude seam.
        const grain=texture(flecks,coast.mul(5)).level(log2(max(1,footprint.mul(1.44)))).r
        const fine=texture(flecks,coast.mul(11)).level(log2(max(1,footprint.mul(3.16)))).r
        const cool=vec3(.79,.94,1),warm=vec3(1,.49,.18)
        const colour=texture(flecks,coast.mul(12/45)).level(log2(max(1,footprint.mul(.078)))).r
        const tint=mix(warm,cool,colour.mul(1.12).add(grain.mul(.85)).add(.23).clamp(0,1))
        // Keep a shallow response at the dim end of the display map.
        // The original zero stays black. Avoid losing isolated towns
        // once several 3 km footprints contribute to a single texel.
        const density=mix(lights.mul(lights),lights,float(.25))
        const strength=density.mul(grain.mul(.91).add(fine.mul(.86)).add(.054))
        const scattered=vec3(1,.68,.44).mul(diffuse.mul(diffuse)).mul(.039)
        const local=tint.mul(strength).add(scattered)
        // On a full disc the fine A06 pyramid averages many dark samples
        // into isolated towns. Keep detail from that pyramid and the
        // brighter footprint of the coarser A06 exposure at great range.
        // They are two views of the same data, so never add them.
        const disc=smoothstep(2600,7800,height)
        const wide=mix(local,max(local,emission),disc)
        emission.assign(mix(emission,wide,smoothstep(3,12,surface)))
      })
      const hue=mix(vec3(1,.38,.105),vec3(1,.99,.94),daylight)
      const incident=hue.mul(max(0,l).mul(2.6).add(daylight.mul(.23))).mul(shadow.mul(.67).oneMinus())
        .add(vec3(.035,.058,.135).mul(smoothstep(-.32,-.035,l)).add(.008).mul(fill(l,.014)))
      // An angular distribution of water slopes gives a tight sun path
      // over calm patches and a broader one over rougher areas. Vary
      // width and peak together instead of painting glints on a map.
      const alignment=dot(normal,normalize(sun.sub(ray))).clamp(0,1)
      const slopeField=texture(air,uv.mul(vec2(8,4)).add(drift)).level(soft).b
      const exponent=mix(float(102),float(329),slopeField)
      const spec=pow(alignment,exponent).mul(exponent.div(185)).mul(.84)
        .add(pow(alignment,46).mul(.047))
      // In orbit the upper air still sees a crescent of Sun beyond the
      // ground terminator. Estimate the diffuse blue return from that layer
      // on the actual solar depression of the ground intersection. It must
      // vanish on the night side and leave the day and city maps intact.
      const dusk=smoothstep(-.215,-.038,l).mul(smoothstep(-.028,.065,l).oneMinus())
        .mul(smoothstep(28,105,height))
      const residual=vec3(.009,.024,.069).mul(dusk).mul(shadow.mul(.37).oneMinus())
      const glow=emission.mul(smoothstep(-.14,.012,l).oneMinus()).add(residual)
      solid.assign(albedo.mul(incident).add(vec3(1.1,.92,.73).mul(spec).mul(sea).mul(smoothstep(-.006,.045,l)).mul(shadow.mul(.85).oneMinus()))
        .add(glow))
      // The clipped local ocean hands over to the planet under the
      // parachutes. Resolve wind lanes at the footprint of this pixel.
      const openSea=smoothstep(.001,.009,albedo.b.sub(albedo.r))
      If(height.lessThan(9).and(l.greaterThan(.005)).and(openSea.greaterThan(.1)),()=>{
        const st=uv.add(drift).mul(vec2(845,423)).fract()
        const lane=texture(air,vec2(st.x,st.y.mul(2).sub(1).abs().oneMinus()))
          .level(log2(max(1,pixelAngle.mul(surface).mul(43)))).b
        const view=dot(ray,normal).negate().clamp(0,1)
        const fresnel=view.oneMinus().pow(5).mul(.962).add(.021)
        const factor=smoothstep(4,9,height).oneMinus().mul(smoothstep(.005,.18,l)).mul(openSea)
        const reflected=vec3(.256,.474,.684).mul(fresnel).mul(.34)
        const coast=solid.mul(lane.mul(.32).add(.895)).add(reflected.mul(lane.mul(.35).add(.71)))
        solid.assign(mix(solid,coast,factor.mul(smoothstep(.09,1.9,surface))))
      })
    }).Else(()=>{
      const discLight=smoothstep(.999987,.999991,mu).mul(30).add(pow(mu.max(0),1600).mul(.07))
      solid.assign(vec3(1,.96,.87).mul(discLight))
    })
    const result=light.add(through.mul(solid)).toVar()
    If(ground.and(surface.lessThan(42)),()=>{
      const {light:source,coverage}=aerosol.terrain(surface,mu)
      result.assign(mix(result,source,coverage))
    })
    // Difference of chords through the thin emitting night layer.
    // Compute near and far intersections in km. Daytime and the
    // ground-facing hemisphere have no additive film overlay.
    If(height.greaterThan(107).and(b.lessThan(0)).and(ground.not()),()=>{
      const chord=(h:number)=>sqrt(max(0,disc.add(radius.mul(2).add(h).mul(h))))
      const lower=chord(83),upper=chord(99)
      const tangent=normalize(eye.sub(ray.mul(b)))
      const shade=smoothstep(-.29,.01,dot(tangent,sun)).oneMinus()
      const band=upper.sub(lower).div(440).mul(smoothstep(107,159,height)).mul(shade)
      const fringe=mix(vec3(.019,.0065,.0018),vec3(.0038,.012,.006),smoothstep(0,410,upper).oneMinus())
      result.addAssign(fringe.mul(band))
    })
    // Sky fill at dawn. Measure elevation from the curved horizon, so
    // climbing above the coast never leaves a horizontal band on the sea.
    const solar=dot(up,sun)
    // Scattered moonlight near the curved horizon. Apply before the
    // cloud layers so a dense bank still obscures the sky behind it.
    If(lunar.greaterThan(0).and(height.lessThan(32)),()=>{
      const edge=dot(ray,up).add(sqrt(c).div(height.add(radius))).abs()
      const distance=select(ground,smoothstep(1,44,surface),float(1))
      const haze=exp(edge.mul(-7))
      const forward=pow(dot(ray,moon).max(0),12)
      const veil=vec3(.016,.028,.062).add(vec3(.079,.107,.151).mul(haze))
        .add(vec3(.13,.166,.21).mul(forward))
      result.addAssign(veil.mul(lunar).mul(distance).mul(smoothstep(4,32,height).oneMinus()))
    })
    const dawn=smoothstep(-.255,-.135,solar).mul(smoothstep(-.09,.015,solar).oneMinus())
      .mul(smoothstep(4,26,height).oneMinus())
    If(dawn.greaterThan(0),()=>{
      const altitude=dot(ray,up).add(sqrt(c).div(height.add(radius))).abs()
      const east=mu.mul(.5).add(.5)
      const belt=exp(altitude.mul(-61))
      const haze=exp(altitude.mul(-18))
      const copper=mix(vec3(.046,.018,.014),vec3(.33,.087,.035),east.mul(east))
      const wash=vec3(.018,.052,.10).mul(haze).add(copper.mul(belt))
      const distance=select(ground,smoothstep(24,180,surface),float(1))
      result.addAssign(wash.mul(dawn).mul(distance))
      // G196–197. Project an optically thin upper layer, with its own
      // integrated advection. Fade before the eye enters the layer.
      const top=cirrus.z
      If(ground.not().and(height.lessThan(top.sub(.8))),()=>{
        const t=sqrt(max(0,disc.add(radius.mul(2).add(top).mul(top)))).sub(b)
        const normal=normalize(eye.add(ray.mul(t)))
        const uv=geographic(normal).add(cirrus.xy)
        // At grazing incidence a single pixel crosses many kilometres.
        // Include the horizontal spread of a 1.6 km deep layer (standard
        // deviation of a uniform slab). Keep fine detail on steep rays.
        const incidence=abs(dot(normal,ray)).max(.04)
        const slab=sqrt(incidence.pow(2).oneMinus().max(0)).mul(1.6/Math.sqrt(12))
        const size=length(vec2(t.mul(pixelAngle),slab)).div(incidence)
        function streak(cycles:number,tilt:number,phase:number){
          // Whole turns in longitude prevent a seam at the date line.
          const st=vec2(uv.x.add(uv.y.mul(tilt)),uv.y.mul(.68).add(phase)).mul(cycles).fract()
          // 2048 horizontal texels. Mirrored vertical lookup spans 2048
          // texels in half a circumference. Match the finer angular scale.
          const lod=log2(max(1,size.mul(cycles*2048*.68/Math.PI).div(radius)))
          return texture(air,vec2(st.x,st.y.mul(2).sub(1).abs().oneMinus())).level(lod).b
        }
        const structure=streak(3,.18,.14).mul(.55).add(streak(17,.21,.31).mul(.45))
        const scattering=mix(vec3(.049,.076,.135),copper.add(.075),haze)
        const opacity=smoothstep(.14,.77,structure).mul(.34).mul(dawn)
          .mul(smoothstep(4,top.sub(.8),height).oneMinus()).mul(smoothstep(.002,.022,altitude))
        result.addAssign(scattering.mul(opacity))
      })
    })
    // On grazing rays the remote bank is viewed through the full
    // low layer. Its coarse density is sufficient at this footprint.
    If(second,()=>{
      const n=normalize(eye.add(ray.mul(farAt)))
      const uv=geographic(n).add(drift)
      const l=dot(n,sun),day=smoothstep(-.065,.21,l)
      const sheet=texture(air,uv).level(max(level,1)).g
      const optical=sheet.mul(sqrt(sheet)).mul(min(farStop.sub(farStart),3.1))
      const radiance=mix(vec3(.013,.029,.066),vec3(.38,.52,.75),day)
        .add(vec3(1,.93,.82).mul(l.max(0))).mul(fill(l,.008))
      const remote=farLight.add(farThrough.max(0).mul(radiance))
      const weight=exp(optical.negate()).oneMinus().mul(smoothstep(0,2,inner.div(radius.mul(2))))
      result.assign(mix(result,remote,weight))
    })
    If(outer.greaterThan(0).and(leave.greaterThan(enter)),()=>{
      const step=leave.sub(enter).div(samples)
      const n=normalize(eye.add(ray.mul(cloudAt)))
      const l=dot(n,sun),daylight=smoothstep(-.096,.23,l)
      const incidence=abs(dot(n,ray)).max(.06)
      const ambient=mix(vec3(.016,.032,.069),vec3(.16,.26,.47),daylight)
      const beam=mix(vec3(1,.32,.12),vec3(1,.98,.94),daylight)
        .mul(smoothstep(-.065,.06,l)).mul(l.max(0).mul(1.3).add(.22))
      const fillLight=fill(l.add(sqrt(layer.mul(2).div(radius))),.008)
      // Directional scattering peaks on a sightline into backlit droplets.
      // A broad secondary shoulder keeps a cloud edge legible at grazing Sun.
      const sunward=mu.max(0)
      const phase=sunward.pow(8).mul(.36).add(sunward.pow(58).mul(1.52))
      const scatter=vec3(0).toVar(),transmission=float(1).toVar()
      Loop(samples,({i})=>{
        const t=enter.add(step.mul(float(i).add(.5))).toVar()
        const point=eye.add(ray.mul(t))
        const altitude=length(point).sub(radius).sub(layer).clamp(-1,1).toVar()
        const uv=geographic(normalize(point)).add(drift)
        // Use the historical field for the footprint. Both scales of
        // generated detail move with that field, including at high tilt.
        const parallel=max(.12,cos(uv.y.sub(.5).mul(Math.PI)))
        const size=max(step.mul(.14),t.mul(pixelAngle).div(sqrt(incidence.mul(parallel))))
        const lod=log2(max(.01,size.mul(4237.34).div(radius)))
        const sheet=texture(air,uv).level(max(level,lod.sub(3.7))).g
        function grain(a:number,b:number,bias:number,shift:number){
          const st=uv.mul(vec2(a,b)).add(vec2(.35,-.81).mul(altitude).mul(shift)).fract()
          return texture(air,vec2(st.x,st.y.mul(2).sub(1).abs().oneMinus())).level(lod.add(bias).max(0)).b
        }
        const coarse=grain(13,7,0,.00024)
        const fine=grain(107,54,3.041,.0021)
        const crest=low?float(.36):grain(349,175,4.75,.0038)
        const textureDensity=coarse.mul(.84).add(fine.mul(.67)).add(crest.mul(.32)).sub(.65).toVar()
        const thickness=textureDensity.mul(.52).add(sheet.mul(.21)).add(.81).clamp(.34,1)
        const profile=smoothstep(.4,1,abs(altitude).div(thickness)).oneMinus()
        const density=sheet.mul(sqrt(sheet)).mul(textureDensity.mul(1.82).add(.98).max(0)).mul(profile).toVar()
        // Bound grazing path opacity, where a handful of samples cannot
        // resolve the full chord. Integrate front to back, including the
        // partial interval when the camera itself is in the cloud.
        const opacity=exp(density.mul(min(step,3.1/samples)).mul(-1.04)).oneMinus()
        // Look toward the Sun through this bank. Against a low Sun the
        // bright and shaded edges move apart. Keep frequency and drift
        // locked to the sampled coverage, even on a backwards seek.
        const depth=thickness.sub(altitude).max(0).div(l.max(.12)).min(6)
        const ahead=point.add(sun.mul(depth.mul(.58)))
        const probe=geographic(normalize(ahead)).add(drift)
        const offset=probe.mul(vec2(107,54)).add(vec2(.35,-.81)
          .mul(altitude.add(l.mul(depth).mul(.58))).mul(.0021)).fract()
        const bank=texture(air,vec2(offset.x,offset.y.mul(2).sub(1).abs().oneMinus()))
          .level(lod.add(3.041).max(0)).b
        const relief=fine.sub(bank).mul(.87).clamp(-.46,.49)
        const occlusion=depth.mul(sheet).mul(bank.mul(.72).add(.36))
        const visibility=exp(occlusion.mul(-.78)).mul(relief.add(1))
        // Only a shallow sun-facing path gets the silver lining. In the
        // body, a cool secondary return falls off with the bank overhead.
        const lining=exp(occlusion.mul(-1.77)).mul(phase)
        const diffuse=altitude.mul(.23).add(.84).mul(exp(occlusion.mul(-.29)).mul(.34).add(.66))
        const colour=ambient.mul(diffuse)
          .add(beam.mul(visibility.mul(.98).add(lining))).mul(textureDensity.mul(.51).add(.99))
        scatter.addAssign(colour.mul(opacity).mul(transmission))
        transmission.mulAssign(opacity.oneMinus())
      })
      const weight=transmission.oneMinus()
      const cloud=cloudLight.mul(weight).add(toCloud.max(0).mul(scatter).mul(fillLight))
      const horizon=smoothstep(0,3.6,outer.div(radius.mul(2)))
      result.assign(mix(result,result.mul(transmission).add(cloud),horizon))
    })
    // Marine boundary layer. March along the curved horizon in
    // kilometres. The observer's air mass and the low droplets travel
    // with the same simulated displacement as the higher cloud field.
    const slope=dot(ray,up)
    const atNight=lunar.greaterThan(0)
    If(height.lessThan(5).and(solar.greaterThan(-.035).or(atNight)).and(abs(slope).lessThan(.39)),()=>{
      const atSea=texture(day,geographic(up)).level(float(0)).rgb.toVar()
      const ocean=smoothstep(.0005,.007,atSea.b.sub(atSea.r))
      const amount=ocean.mul(max(smoothstep(-.035,.095,solar),lunar.mul(2).min(1)))
        .mul(smoothstep(2,5,height).oneMinus())
      If(amount.greaterThan(.001),()=>{
        const elevation=slope.add(sqrt(c).div(height.add(radius)))
        const mist=exp(abs(elevation).mul(-39)).mul(smoothstep(1.2,12,stop))
        const forward=select(atNight,dot(ray,moon),mu).max(0).pow(5)
        const veil=select(atNight,vec3(.071,.103,.177).mul(lunar),
          mix(vec3(.427,.56,.72),vec3(1.08,.86,.65),forward))
        const incoming=mix(result,veil,mist.mul(.54)).toVar()
        const colour=vec3(0).toVar(),tau=float(1).toVar()
        const count=12
        const step=max(0,min(42,stop).sub(6)).div(count).toVar()
        If(step.greaterThan(0).and(elevation.greaterThan(.002)),()=>{
          Loop(count,({i})=>{
            const d=float(i).add(.5).mul(step).add(6).toVar()
            const z=height.add(slope.mul(d)).add(d.mul(d).div(radius.mul(2))).toVar()
            If(z.greaterThan(.43).and(z.lessThan(2.41)),()=>{
              const n=normalize(eye.add(ray.mul(d)))
              const uv=geographic(n).add(drift).toVar()
              const sample=(st:T.Node<'vec2'>,mip:number)=>{
                const tile=st.fract()
                return texture(air,vec2(tile.x,tile.y.mul(2).sub(1).abs().oneMinus())).level(float(mip)).b
              }
              const broad=sample(uv.mul(vec2(282,141)),2.2).toVar()
              const q=uv.mul(vec2(791,396))
              const uv2=vec2(q.x.sub(q.y),z.mul(.078).add(q.x.add(q.y).mul(.31)))
              const fleck=sample(uv2,1.35).toVar()
              const top=broad.mul(1.05).add(fleck.mul(.49)).add(.28).toVar()
              const lowEdge=smoothstep(.48,.8,z.add(fleck.mul(.15)))
              const puff=lowEdge.mul(smoothstep(-.09,.23,top.sub(z)))
                .mul(smoothstep(.55,.86,broad)).mul(smoothstep(7,15,d).mul(smoothstep(29,42,d).oneMinus()))
              const rim=smoothstep(-.79,.06,z.sub(top)).mul(.65).add(fleck.mul(.35))
              const lit=select(atNight,
                mix(vec3(.012,.033,.069),vec3(.22,.28,.39),rim).mul(lunar),
                mix(vec3(.145,.215,.344),vec3(1.72,1.62,1.38),rim)
                  .add(vec3(.51,.46,.35).mul(forward)))
              const airlight=mix(veil,lit,exp(d.mul(-.024)))
              const absorb=exp(step.mul(puff).mul(-.31)).oneMinus().toVar()
              colour.addAssign(airlight.mul(absorb).mul(tau))
              tau.mulAssign(absorb.oneMinus())
            })
          })
        })
        const bank=mix(incoming,incoming.mul(tau).add(colour),smoothstep(.002,.023,elevation).mul(.82))
        result.assign(mix(result,bank,amount.mul(smoothstep(.22,.39,abs(slope)).oneMinus())))
      })
    })
    return max(storm.shade(result,eye,ray,sun,stop),vec3(0))
  })
  const material=new T.MeshBasicNodeMaterial({side:T.BackSide,depthWrite:false,depthTest:false})
  material.colorNode=shade()
  const dome=new T.Mesh(new T.SphereGeometry(.6,24,12),material)
  dome.frustumCulled=false
  const move=(camera:T.Camera,h:number,frame:{s:Pick<Frame['s'],'radius'|'origin'|'cloudDeck'|'cirrusDeck'|'rotation'|'world'|'storm'>},source?:MoonLight)=>{
    lunar.value=source?.key??0
    if(source)moon.value.copy(source.direction)
    storm.move(frame)
    layer.value=frame.s.cloudDeck[2]*.001
    dome.position.copy(camera.position)
    up.value.copy(camera.position).normalize()
    radius.value=frame.s.radius*.001
    height.value=Math.max(.0005,h*.001)
    const [x,y,z]=frame.s.origin
    const norm=Math.hypot(x,y,z)
    const [east,north,altitude]=frame.s.cirrusDeck
    const circumference=2*Math.PI*(frame.s.radius+altitude)
    const parallel=Math.max(.12,Math.hypot(x,y)/norm)
    cirrus.value.set(-east/(circumference*parallel),-2*north/circumference,altitude*.001)
    // Wrapped inertial longitude minus accumulated spin can be many
    // revolutions away from the regional atlas on a multi-day replay.
    const lon=Math.atan2(y,x)-frame.s.rotation
    origin.value.set(Math.hypot(x,y)/norm,z/norm,Math.atan2(Math.sin(lon),Math.cos(lon)))
    level.value=Math.max(0,Math.log2(Math.max(1,h)/8e6))
  }
  return {dome,move}
}
