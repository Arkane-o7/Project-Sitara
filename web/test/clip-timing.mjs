// Check the live timing monitor against packets from the encoder.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {ClipTiming} from '../src/clip-timing.ts'

function inspect(file){
  const stream=JSON.parse(execFileSync('ffprobe',['-v','error','-show_entries',
    'packet=codec_type,pts_time,duration_time','-of','json',file]))
  const time=new ClipTiming()
  for(const packet of stream.packets){
    const picture=packet.codec_type==='video'
    const span=1000*Number(packet.duration_time??(picture?1/30:.06))
    time.note(picture,1000*Number(packet.pts_time),span)
  }
  return time.warning(true)
}
for(const arg of process.argv.slice(2)){
  const [status,path]=arg.split('=')
  const text=inspect(path)
  console.log(path,text||'complete')
  if(status==='late')assert.match(text,/picture.*4\.27 s/i)
  else assert.equal(text,'')
}

// Boundary conditions for empty, picture-only and truncated streams.
const time=new ClipTiming()
assert.match(time.warning(false),/no picture/i)
time.note(true,0,33)
assert.equal(time.warning(false),'')
assert.match(time.warning(true),/no audio/i)
time.note(false,0,60)
time.note(false,60,60)
assert.equal(time.warning(true),'')
assert.match(time.warning(true,530),/short/i)
time.note(false,120,60)
time.note(false,180,60)
assert.match(time.warning(true),/picture.*end/i)
time.note(true,200,33)
assert.equal(time.warning(true),'')
time.note(true,550,33)
assert.match(time.warning(true),/picture.*gap/i)
const switched=new ClipTiming()
switched.note(true,0,33)
switched.note(false,310,60)
assert.match(switched.warning(true),/audio.*0\.31 s/i)
console.log('Missing tracks, late start, early stop and stalled picture checked.')
