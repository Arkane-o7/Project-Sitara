// Run the early return through both pilots. Recover the moving cover
// from the indexed Three.js draw buffer at each 50 ms step. Feed the CM
// coordinates to blender/check_cover.py for triangle contact checks.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {PerspectiveCamera,Quaternion,Vector3} from 'three/webgpu'
import create from '../../build/wasm/effects.mjs'
import pilot from '../../build/wasm/pilot.mjs'
import {client} from '../src/wasm-client.mjs'
import {suspension} from '../src/fabric.ts'

const [reference,out]=process.argv.slice(2)
assert.ok(reference&&out,'Provide packed-cover output and a new destination')
const executable=new URL('../../build/native/pilot'+(process.platform==='win32'?'.exe':''),import.meta.url)
const ticks=Array.from({length:16},(_,i)=>240039+i)
const commands=['prepare 5','work 239938','adopt',...ticks.map(t=>'advance '+t+' 0')]
const run=execFileSync(fileURLToPath(executable),[],{input:commands.join('\n')+'\n',encoding:'utf8',maxBuffer:4<<20})
const replies=run.trimEnd().split('\n')
const control=client(await pilot())
const flight=[]
try{
  for(const [i,cmd] of commands.entries()){
    const snapshot=JSON.parse(control.send(cmd))
    assert.deepEqual(snapshot,JSON.parse(replies[i]))
    if(i>=3){
      const s=snapshot.state
      assert.equal(Number(s.tick),ticks[i-3])
      assert.equal(!!s.rig.cover,ticks[i-3]>=240043)
      flight.push(s)
    }
  }
}finally{control.close()}
await mkdir(out)
const lib=await create()
const quat=([w,x,y,z])=>new Quaternion(x,y,z,w)
for(const low of [false,true]){
  const tag=low?'vehicle-low':'vehicle'
  const ref=JSON.parse(await readFile(join(reference,tag+'.json'),'utf8'))
  const rig=suspension(lib,low)
  const eye=new PerspectiveCamera(35,16/9,.1,1000)
  eye.position.set(0,0,60)
  const packed=ref.points.map(p=>new Vector3(...p))
  const samples=[],point=new Vector3()
  for(const s of flight){
    rig.update({s},eye,720)
    const g=rig.group.children[0].geometry
    assert.ok(rig.group.visible&&rig.group.children[0].visible)
    const metal=g.groups.filter(x=>x.materialIndex===1)
    assert.equal(metal.length,1)
    const [{start,count}]=metal
    assert.equal(count,ref.indices.length)
    assert.ok(start>=0&&start+count<=g.drawRange.count)
    assert.equal(g.groups.reduce((n,x)=>n+x.count,0),g.drawRange.count)
    const ix=g.index.array
    const offset=ix[start]-ref.indices[0]
    assert.ok(offset>=0)
    for(const [i,k] of ref.indices.entries())assert.equal(ix[start+i],k+offset)
    const inverse=quat(s.q).invert().multiply(quat(s.site))
    const centre=new Vector3(...s.com)
    const values=new Float32Array(3*packed.length)
    let delta=0,min=Infinity
    const position=g.getAttribute('position')
    for(let i=0;i<packed.length;i++){
      const j=i+offset
      point.set(position.getX(j),-position.getZ(j),position.getY(j)).applyQuaternion(inverse).add(centre)
      point.toArray(values,3*i)
      delta=Math.max(delta,point.distanceTo(packed[i]))
      min=Math.min(min,point.z)
    }
    if(!s.rig.cover)assert.ok(delta<.00002)
    samples.push({tick:s.tick,bottom:min,furthest:delta})
    await writeFile(join(out,tag+'-'+s.tick+'.f32'),values,{flag:'wx'})
  }
  assert.ok(samples.at(-1).bottom>39.7)
  await writeFile(join(out,tag+'.json'),JSON.stringify(samples,null,2)+'\n',{flag:'wx'})
  console.log(tag,samples.map(x=>+x.bottom.toFixed(3)))
}
