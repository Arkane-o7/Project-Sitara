import * as T from 'three/webgpu'

// Three associates the lights node with the scene. Replacing that list
// on every camera cut releases otherwise reusable render programs. Give a
// few recurring lighting configurations their own scene identity while
// retaining just one geometry graph, shadow rig, environment and camera.
export function stageLighting(stage:T.Scene,limit=6){
  const lamps:T.Light[]=[]
  stage.traverse(o=>{if((o as T.Light).isLight)lamps.push(o as T.Light)})
  const slots=new Map<string,T.Scene>()
  const overflow=new T.Scene()
  let changes=0,misses=0,overflowFrames=0
  function visible(o:T.Object3D){
    for(let node:T.Object3D|null=o;node;node=node.parent){
      if(!node.visible)return false
      if(node===stage)return true
    }
    return false
  }
  function select(){
    let key=''
    for(let i=0;i<lamps.length;i++)if(visible(lamps[i]))key+=i+','
    let scene=slots.get(key)
    if(!scene){
      if(slots.size===limit){
        overflowFrames++
        scene=overflow
      }else{
        misses++
        scene=new T.Scene()
        slots.set(key,scene)
      }
    }
    if(stage.parent!==scene){
      changes++
      scene.add(stage)
    }
    scene.environment=stage.environment
    scene.environmentIntensity=stage.environmentIntensity
    scene.fogNode=stage.fogNode
    return scene
  }
  const report=()=>({lamps:lamps.length,keys:[...slots.keys()],changes,misses,overflowFrames})
  return {select,report}
}
