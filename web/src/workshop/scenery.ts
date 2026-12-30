import * as T from 'three/webgpu'
import {loadAssembly,loadVehicle} from '../assembly'
import {earthLayers,peninsulaLayers} from '../earth'
import {createSky} from '../sky'
import {buildSite} from '../site'
import {boosterWake} from '../wake'
import {coastalAir} from '../coastal-air'
import {engineLight} from './exhaust'
import {microphone} from './mix'
import type {FabricLibrary} from '../fabric'
import type {EntryLibrary} from '../entry-light'
import type {OceanLibrary} from '../ocean'
import type {EarLibrary} from '../acoustics'

// Keep completed work on a failed connection. Retrying replaces only rejected
// promises. The renderer receives one complete set before it can leave design.
export function scenery(low:boolean,ship?:ReturnType<typeof loadVehicle>){
  const ready=new Set<string>(),tasks:string[]=[]
  function task<T>(name:string,load:()=>Promise<T>){
    tasks.push(name)
    let current:Promise<T>|undefined
    return ()=>current??=load().then(value=>{
      ready.add(name)
      return value
    },(error:unknown)=>{
      current=undefined
      throw new Error('Unable to load '+name.toLowerCase(),{cause:error})
    })
  }
  const texture=(file:string)=>new T.TextureLoader().loadAsync('/'+file)
  const hardware=task('Launch pad',()=>loadAssembly(low,ship))
  const world=task('Earth and weather',earthLayers)
  const island=task('Sriharikota',()=>texture('shar.jpg'))
  const terrain=task('Terrain',async()=>buildSite(low,await island()))
  const coast=task('Coastline',()=>texture('region.jpg'))
  const region=task('Peninsula',()=>peninsulaLayers(low))
  const mist=task('Exhaust',()=>texture('T_Mist.png'))
  const water=task('Ocean',()=>texture('T_Ripples.png'))
  const physics=task('Flight effects',async()=>{
    const path=new URL('/effects.mjs',location.origin).href
    const m=await import(/* @vite-ignore */path)
    return m.default() as Promise<OceanLibrary&EntryLibrary&FabricLibrary&EarLibrary>
  })
  const atmosphere=coastalAir()
  async function load(){
    const [assembly,earth,detail,site,regional,peninsula,atlas,ripples,lib]=await Promise.all([
      hardware(),world(),island(),terrain(),coast(),region(),mist(),water(),physics()
    ])
    const listen=await microphone(lib)
    const sky=createSky(low,earth,detail,regional,peninsula,atmosphere)
    // No occupied access arm or reference couplers in modular flights.
    for(const id of ['T0','ARM','UMB'])assembly.objects.get(id)!.visible=false
    atlas.flipY=false
    atlas.colorSpace=T.NoColorSpace
    const wake=boosterWake(atlas,low)
    const jets=engineLight(atlas,low)
    return {assembly,sky,earth,site,ripples,lib,listen,wake,jets}
  }
  const progress=()=>({done:ready.size,total:tasks.length,waiting:tasks.find(key=>!ready.has(key))})
  return {load,progress,atmosphere}
}
