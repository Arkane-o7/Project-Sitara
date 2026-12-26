import * as T from 'three/webgpu'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { file } from './platform'

type Triple = [number,number,number]
export type Part = {
  id:string, label:string, pivot_enu:Triple, bounds_enu:[Triple,Triple],
  provenance:string[], sockets:Record<string,Triple>, layers:string[]
}
export const local = ([e,n,u]:Triple) => new T.Vector3(e,u,-n)
export const vector = (v:T.Vector3) => v.toArray().map(x=>+x.toFixed(6))
export const partOf = (obj:T.Object3D|null, name='part'):string => {
  while(obj && !obj.userData[name]) obj=obj.parent
  return obj?.userData[name] ?? ''
}

export async function loadAssembly(low:boolean) {
  const loader = new GLTFLoader()
  const pack = (name:string) => loader.loadAsync('/'+name+(low ? '-low' : '')+'.glb').then(g=>g.scene)
  const [ship, pad, manifest] = await Promise.all([
    pack('vehicle'),pack('pad'),file('/assembly.json').then(r=>r.json() as Promise<{parts:Part[]}>)
  ])
  const objects = new Map<string,T.Object3D>()
  for(const p of [...ship.children,...pad.children]) objects.set(p.userData.part,p)
  const parts = new Map(manifest.parts.map(p=>[p.id,p]))
  for(const p of manifest.parts) {
    if(p.id==='CAL') continue
    const item=objects.get(p.id)
    if(!item || item.position.distanceTo(local(p.pivot_enu))>1e-5) throw Error('Invalid pivot '+p.id)
    item.traverse(child=>{
      if(child instanceof T.Mesh) {
        child.castShadow=child.receiveShadow=true
        child.userData.part=p.id
        child.userData.surface=partOf(child,'surface')
      }
    })
  }
  return {ship,pad,parts,objects}
}
export type Assembly = Awaited<ReturnType<typeof loadAssembly>>
