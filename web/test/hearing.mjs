// Run from web: node --experimental-strip-types test/hearing.mjs
import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {client} from '../src/wasm-client.mjs'
import {defaults,fields,listener} from '../src/acoustics.ts'
import {speaker} from '../src/speaker.mjs'
import driver from '../../build/wasm/pilot.mjs'
import effects from '../../build/wasm/effects.mjs'

const path=process.env.ART??'../artifacts/mix'
await mkdir(path,{recursive:true})
const pilot=client(await driver())
const solve=listener(await effects())
const dsp=await WebAssembly.compile(await readFile('../build/wasm/mixer.wasm'))
assert.deepEqual(WebAssembly.Module.imports(dsp),[])
const run=line=>{
  const r=JSON.parse(pilot.send(line))
  assert.equal(r.result,0,r.message)
  return r.state
}
for (const c of [1,2,3])run('cmd 0 '+c+' 1 1 '+c+' 0')
const frames=[]
for(let i=-20;i<200;i++)frames.push(run('advance '+(i+1200)+' 0'))
const space=[]
for(let i=0;i<60;i++)space.push(run('advance '+(14700+i)+' 0'))
assert.equal(space[0].sound,null)
assert.ok(space[0].firing)
const near=[3.53,7.63,41.70],far=[-1630,-715,-4],crew=[0,0,37]
function writeWave(out,pcm,hz){
  const bytes=Buffer.alloc(pcm.length*2+44)
  bytes.write('RIFF')
  bytes.writeUInt32LE(bytes.length-8,4)
  bytes.write('WAVEfmt ',8)
  bytes.writeUInt32LE(16,16)
  bytes.writeUInt16LE(1,20);bytes.writeUInt16LE(2,22)
  bytes.writeUInt32LE(hz,24);bytes.writeUInt32LE(hz*4,28)
  bytes.writeUInt16LE(4,32);bytes.writeUInt16LE(16,34)
  bytes.write('data',36);bytes.writeUInt32LE(bytes.length-44,40)
  for(let i=0;i<pcm.length;i++)bytes.writeInt16LE(Math.round(32767*pcm[i]),44+2*i)
  return writeFile(out,bytes)
}
function record(name,states,eye,cabin=false,isolate=false,hz=48000,block=128,engineOnly=false) {
  const audio=speaker(dsp)
  const samples=hz/20, pcm=new Float32Array(states.length*samples*2)
  let offset=0,cpu=0,lag=0,first=-1,jet=-1,peak=0,total=0
  for (const f of states) {
    const start=performance.now()
    const params=solve(f,eye,[1,0,0],cabin?2:0)
    params.set(defaults,fields)
    if(isolate||engineOnly) {
      params[fields+6]=0
      params[10]=0
    }
    if(f.met===0 || lag<0&&params[14]>=0)lag=params[14]
    if(params[17]>0 && jet<0)jet=f.met
    assert.ok(audio.set(params,offset===0))
    for(let left=samples;left>0;left-=block) {
      const n=Math.min(left,block)
      pcm.set(audio.read(n,hz).subarray(0,2*n),offset)
      offset+=n*2
    }
    cpu+=performance.now()-start
  }
  for(let i=0;i<pcm.length;i++){
    if(Math.abs(pcm[i])>1e-6 && first===-1)first=Math.floor(i/2)
    total+=pcm[i]*pcm[i]
    peak=Math.max(peak,Math.abs(pcm[i]))
  }
  audio.close()
  const rms=Math.sqrt(total/pcm.length)
  console.log(name,hz,'lag',lag.toFixed(6),'first',first,'jet',jet,'rms',rms.toFixed(5),'peak',peak.toFixed(5),'CPU ms/s',(1000*cpu*hz/(500*pcm.length)).toFixed(2))
  assert.ok(peak<=.76)
  if (isolate) {
    assert.ok(Math.abs(first-hz*(lag+1))<7)
    assert.ok(jet>=lag && jet<=lag+.051)
  }
  return {pcm,lag,first,jet,peak,rms}
}
const tower=record('tower',frames,near,false,true)
const remote=record('remote',frames,far,false,true)
assert.ok(tower.rms>remote.rms*3 && remote.rms>.001)
const repeat=record('remote-again',frames,far,false,true,48000,891)
assert.deepEqual(repeat.pcm,remote.pcm)
record('short',frames,far,false,true,44100,93)
assert.equal(record('vacuum',space,[0,0,202000]).peak,0)
const cabin=record('cabin',frames,crew,true)
const sealed=record('orbital',space,[0,0,202000],true)
assert.ok(sealed.rms>.001 && sealed.rms<cabin.rms)
for(const [tag,rec] of Object.entries({tower,remote,cabin,sealed,
  tracking:record('tracking',frames,far),table:record('table',frames,[-45.22,-42.419,14.284])}))
  await writeWave(path+'/'+tag+'.wav',rec.pcm,48000)
pilot.close()
// Render a commanded abort at the fixed tower and remote microphones.
// Use an independent client to avoid state from the nominal flight.
const drill=client(await driver())
const send=line=>{
  const reply=JSON.parse(drill.send(line))
  assert.equal(reply.result,0,reply.message)
  return reply.state
}
for(const c of ['cmd 0 1 5 3 48 1','cmd 0 2 1 1 1 0','cmd 0 3 1 1 2 0',
                'cmd 0 4 1 3 3 0','advance 1060 0','cmd 1060 5 1 3 4 0','cmd 1060 6 1 1 48 2'])send(c)
const abort=[]
for(let i=0;i<=650;i++)abort.push(send('advance '+(i+1060)+' 0'))
assert.equal(abort[1].firing,64)
const delay=solve(abort[1],near,[1,0,0],0)[14]
assert.ok(delay>.024&&delay<.026)
assert.ok(solve(abort[1],near,[1,0,0],0)[17]>0)
assert.equal(solve(abort[1],far,[1,0,0],0)[17],0)
assert.ok(solve(abort[10],near,[1,0,0],0)[10]>.01)
assert.equal(solve(abort[1],crew,[1,0,0],2)[27],1)
const plume=record('escape',abort,near), distant=record('escape-range',abort,far)
const cut=(recording,t0,t1)=>{
  const v=recording.pcm.subarray(t0*96000,t1*96000)
  return Math.sqrt(v.reduce((sum,x)=>sum+x*x,0)/v.length)
}
// Compare the engine channel separately. Wind and continuous venting
// remain audible at the stand for the full interval. In that full mix
// a distant engine can be quieter than natural changes in the wind.
const motor=record('tower-engine',abort,near,false,false,48000,128,true)
const farMotor=record('range-engine',abort,far,false,false,48000,128,true)
const parts=[cut(motor,.1,2),cut(motor,14,18),cut(motor,28,30)]
console.log('escape engine rms ignition coast jettison at tower',parts)
assert.ok(parts[0]>parts[1]*2&&parts[2]>parts[1])
assert.ok(parts[0]>.01&&parts[2]>.0004&&cut(motor,19,26)<1e-6)
assert.ok(cut(plume,.1,2)>cut(plume,14,18)&&cut(plume,19,26)>.004)
assert.ok(cut(farMotor,5.5,7)>cut(farMotor,0,4)*2&&cut(farMotor,0,4)===0)
assert.ok(farMotor.jet>5&&farMotor.jet<5.6)
const source=solve(abort[28*20],near,[1,0,0],0)
assert.ok(source[18]>20&&source[18]<21&&source[19]>2400&&source[19]<2500)
assert.ok(plume.rms>distant.rms)
for(const [name,r] of Object.entries({escape:plume,'escape-range':distant}))
  await writeWave(path+'/'+name+'.wav',r.pcm,48000)
drill.close()
