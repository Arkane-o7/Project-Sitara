import assert from 'node:assert/strict'
import {flightCues,instruments} from '../src/flight-sounds.ts'

const events=[]
const update=flightCues(event=>events.push(event))
update(10,5,false,15,false)
update(10,5,false,15,true)
update(10.4,4.6,true,15,true)
update(11.4,4.6,true,15,true)
update(11.5,4.6,false,15,true)
update(12.1,4,false,15,true)
update(12.1,4,false,15,true)
update(13.1,3,false,15,false)
update(14.1,2,false,15,true)
update(15.1,1,false,15,true)
update(16.1,0,false,15,true)
update(157,0,false,15,true)
update(157.05,0,false,12,true)
update(157.1,0,false,12,true)
update(156,0,false,8,true)
assert.deepEqual(events,['count','hold','count','final','stage'])

// Check the actual PCM created for each device, without using an audio device.
for(const sampleRate of [16000,44100,48000,96000]){
  const buffers=[]
  const ctx={
    sampleRate,currentTime:1,
    createGain:()=>({connect(){}}),
    createBuffer(channels,n){
      assert.equal(channels,1)
      const data=new Float32Array(n)
      buffers.push(data)
      return {getChannelData:()=>data}
    },
    createBufferSource:()=>({connect(){},start(){}})
  }
  const bus=instruments(ctx,{})
  for(const cue of ['press','fit','release','shutter','count','final','hold','stage']){
    ctx.currentTime++
    bus.play(cue)
    bus.play(cue)
    const data=buffers.at(-1)
    const peak=data.reduce((v,x)=>Math.max(v,Math.abs(x)),0)
    assert.ok(peak>.03&&peak<.8,cue+' peak '+peak)
    assert.ok(Math.abs(data.at(-1))<.005,cue+' tail')
  }
  assert.equal(buffers.length,8)
}
console.log('Hold, resume, staging, seek and all eight cue buffers passed at four sample rates.')
