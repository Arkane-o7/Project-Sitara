import * as T from 'three/webgpu'

export interface HallLibrary {
  HEAPF64:Float64Array
  _si_hall_stride:()=>number
  _si_hall_count:(low:number)=>number
  _si_hall_lights:(low:number)=>number
  _si_hall_cover:(east:number,north:number,up:number,gate:number)=>number
  _si_hall_fade:(east:number,north:number,up:number)=>number
  _si_pad_fill:(range:number)=>number
}

const stride=10
const reference=125
const diffuse=110/reference

// All positions are already installed in pad-relative ENU. The group shares
// the translation of the terrain, independent of the rolling vehicle yaw.
export function makeBanks(rows:Float64Array,low:boolean){
  if(rows.length!==(low?4:9)*stride)throw Error('Incomplete SVAB lamp table')
  const group=new T.Group()
  group.name='Assembly hall lights'
  function point(p:T.Vector3,i:number){
    p.set(rows[i],rows[i+2],-rows[i+1])
  }
  const banks=Array.from({length:rows.length/stride},(_,i)=>{
    const k=i*stride
    const outer=T.MathUtils.degToRad(rows[k+9])
    const inner=T.MathUtils.degToRad(rows[k+8])
    const power=rows[k+6]/reference
    const lamp=new T.SpotLight(0xf3fbff,power,rows[k+7],outer,1-inner/outer,2)
    point(lamp.position,k)
    point(lamp.target.position,k+3)
    if(!low&&i===4){
      lamp.castShadow=true
      lamp.shadow.mapSize.set(1024,1024)
      lamp.shadow.camera.near=.25
      lamp.shadow.normalBias=.022
      lamp.shadow.bias=-.00015
    }
    group.add(lamp,lamp.target)
    return {lamp,power}
  })
  group.visible=false
  function apply(fade:number){
    group.visible=fade>0
    group.userData.power=fade
    for(const b of banks)b.lamp.intensity=b.power*fade
  }
  return {group,banks,apply}
}

export function buildBay(lib:HallLibrary,low:boolean){
  if(lib._si_hall_stride?.()!==stride)throw Error('Refresh the effects module for assembly lighting')
  const start=lib._si_hall_lights(+low)>>3
  const rows=lib.HEAPF64.subarray(start,start+stride*lib._si_hall_count(+low))
  const {group,apply,banks}=makeBanks(rows,low)
  const buffer=new T.Vector3()
  const shell=new T.Color(1,.957,.89),floor=new T.Color(.84,.79,.72)
  function cover(pad:T.Vector3,eye:T.Vector3,gate:number,ambient:T.HemisphereLight){
    const {x,y,z}=buffer.subVectors(eye,pad)
    const fade=lib._si_hall_fade(x,-z,y)
    apply(fade)
    if(fade<=0)return
    group.position.copy(pad)
    const weight=lib._si_hall_cover(x,-z,y,gate)
    ambient.color.lerp(shell,weight)
    ambient.groundColor.lerp(floor,weight)
    ambient.intensity=T.MathUtils.lerp(ambient.intensity,diffuse,weight)
  }
  function report(){
    return group.visible?banks.map(({lamp})=>({
      intensity:lamp.intensity,at:lamp.position.toArray(),shadow:lamp.castShadow
    })):[]
  }
  return {group,cover,report,padFill:lib._si_pad_fill}
}
