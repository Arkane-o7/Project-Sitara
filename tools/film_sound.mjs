// Print the listener recorded at each exported frame through the game mixer.
// Run in the project root with the reel capture folder as argv[2].
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {speaker} from '../web/src/speaker.mjs'

const source=process.argv[2]
const samples=JSON.parse(readFileSync(join(source,'poses.json')))
const cuts=JSON.parse(readFileSync(join(source,'cuts.json'))).filter(c=>!c.i)
const module=new WebAssembly.Module(readFileSync('build/web-data/mixer.wasm'))
const hz=48000,frames=hz/20
const track=new Float32Array(frames*2*samples.length)
const ramp=t=>.5-.5*Math.cos(Math.PI*Math.min(1,t/128))
const report=[]
assert.equal(samples.length,cuts.reduce((n,c)=>n+c.n,0))
for(const {label,start,n} of cuts){
  let sum=0,peak=0
  const voice=speaker(module)
  for(let i=0;i<n;i++){
    const s=samples[start+i]
    assert.equal(s.label,label)
    // A seek pauses the editor. The exported shot runs at normal audio
    // speed, with time compression represented by its changes of pose.
    const controls=Float64Array.from([...s.pose,...s.mix])
    controls[1]=1
    assert.equal(voice.set(controls,i===0),true)
    for(let k=0;k<frames;k+=1024){
      const len=Math.min(frames-k,1024)
      const a=voice.read(len,hz)
      for(let j=0;j<len;j++){
        const t=i*frames+k+j
        const gain=ramp(Math.min(t,n*frames-t-1))
        for(let channel=0;channel<2;channel++){
          const value=gain*a[2*j+channel]
          sum+=value**2
          peak=Math.max(peak,Math.abs(value))
          track[(start*frames+t)*2+channel]=value
        }
      }
    }
  }
  voice.close()
  assert.ok(Number.isFinite(sum)&&peak<=1)
  const rms=Math.sqrt(sum/(2*n*frames))
  report.push({label,start,n,peak,rms})
  console.log(label,peak.toFixed(4),rms.toFixed(4))
}
assert.ok(report.some(x=>x.peak>.02))
writeFileSync(join(source,'listener.json'),JSON.stringify(report,null,2),{flag:'wx'})
writeFileSync(join(source,'listener.f32'),new Uint8Array(track.buffer),{flag:'wx'})
