// Exercise every 20 Hz escape sample, independent of the renderer and camera.
// Use the exported ENU bells in the actual attached or released body frame.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Quaternion,Vector3} from 'three'
import create from '../../build/wasm/effects.mjs'
import pilot from '../../build/wasm/pilot.mjs'
import {client} from '../src/wasm-client.mjs'

const assembly=JSON.parse(await readFile('../build/assets/assembly.json','utf8'))
const es=assembly.parts.find(p=>p.id==='ES').sockets
const vector=v=>new Vector3(...v), quat=([w,x,y,z])=>new Quaternion(x,y,z,w)
const path=client(await pilot())
const fx=await create()
const f=fx._si_plume_new(),start=fx._si_plume_input(f)/8
const buffer=fx.HEAPF64.subarray(start,start+248+83*15)
buffer[0]=buffer[5]=buffer[155]=1
const run=line=>{
  const reply=JSON.parse(path.send(line))
  assert.equal(reply.result,0,reply.message)
  return reply.state
}
for(const command of ['cmd 0 1 5 3 48 1','cmd 0 2 1 1 1 0','cmd 0 3 1 1 2 0','cmd 0 4 1 3 3 0',
  'advance 1060 0','cmd 1060 5 1 3 4 0','cmd 1060 6 1 1 48 2'])run(command)
const slots=['hem','lem','cjm'].flatMap(tag=>[0,1,2,3].map(i=>tag+i)).concat('pitch')
const results=[[],[]],maximum=[0,0],peakAt=[0,0],burns=[0,0,0,0]
let exhaust=0
for(let i=0;i<=844;i++){
  const t=1060+i,s=run('advance '+t+' 0'),p=s.parts[6]
  assert.equal(+s.tick,t)
  const site=quat(s.site).invert(),q=site.clone().multiply(quat(p.attached?s.q:p.q))
  const pos=v=>vector(v).sub(vector(s.r)).applyQuaternion(site)
  const origin=p.attached?new Vector3():pos(p.r)
  const station=vector(p.attached?s.com:p.station)
  const eye=new Vector3(-7,-57,-14)
  const enu=(offset,v)=>buffer.set(v.toArray(),offset)
  enu(6,pos(s.origin).sub(eye))
  buffer.set(s.padWind,12)
  enu(15,vector(assembly.parts.find(p=>p.id==='CY').sockets.vent).add(pos(s.origin)).sub(eye))
  const force=[s.escape.highEachN,s.escape.lowN,p.jettisonN,s.escape.pitchN]
  for(const [j,n] of force.entries())if(n>0)burns[j]++
  for(const [k,name] of slots.entries()){
    const j=156+7*k
    enu(j,vector(es[name]).sub(station).applyQuaternion(q).add(origin).sub(eye))
    enu(j+3,vector(es[name+'Axis']).sub(vector(es[name])).normalize().applyQuaternion(q))
    buffer[j+6]=force[k>>2]
  }
  const data=s.escape.trail
  assert.ok(data.length%15===0&&data.length<=83*15)
  if(data.length){
    assert.equal(data.length/15,s.soundPath.length/6)
    const j=data.length-15
    assert.equal(data[j],i)
    assert.deepEqual(data.slice(j+1,j+4),s.soundPath.slice(-5,-2))
    assert.equal(data[j+4],s.soundPath.at(-1))
    assert.equal(data[j+5],+!p.attached)
    for(const [axis,k] of [[new Vector3(1,0,0),6],[new Vector3(0,1,0),9]]){
      const actual=vector(data.slice(j+k,j+k+3)).multiplyScalar(.0001)
      assert.ok(actual.distanceTo(axis.applyQuaternion(q))<.0001)
    }
  }
  buffer[247]=data.length/15
  buffer.set(data,248)
  for(let low=0;low<=1;++low){
    const now=performance.now()
    const cards=fx._si_plume_render(f,s.world,s.met,s.pressure,s.seed,s.firing,low)
    results[low].push(performance.now()-now)
    assert.ok(cards>=0&&cards<=1280,'capacity at '+t)
    assert.ok(cards===Array.from({length:7},(_,j)=>fx._si_plume_count(f,j)).reduce((a,b)=>a+b))
    assert.equal(fx._si_plume_count(f,4)>0,force.some(x=>x>0),'combustion '+t)
    for(const j of [1,2,6])assert.equal(fx._si_plume_count(f,j),0,'stand '+t)
    if(cards>maximum[low]){maximum[low]=cards;peakAt[low]=t}
    if(i>810)assert.equal(fx._si_plume_count(f,3),0)
    if(!low&&fx._si_plume_count(f,3)>0)exhaust++
  }
}
for(const n of burns)assert.ok(n>0)
console.log('845 flight ticks per tier. HEM, LEM, CJM, pitch active ticks',burns,'wake',exhaust)
for(const [i,data] of results.entries()){
  data.sort((a,b)=>a-b)
  console.log(i?'Low':'High',maximum[i],'cards at',peakAt[i],
    'WASM geometry only, ms p50 / p95 / p99',...[.5,.95,.99].map(f=>data[Math.floor(data.length*f)].toFixed(3)))
}
fx._si_plume_free(f)
path.close()
