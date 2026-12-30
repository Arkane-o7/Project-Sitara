import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'

// A valid Opus stream can contain only silence. Decode both the real-time
// start and the accelerated part, allowing for codec pre-roll at the cut.
function sampleWindow(path){
  const rate=48000
  const data=execFileSync('ffmpeg',['-nostdin','-v','error','-xerror','-threads','1','-i',path,
    '-vn','-ar',String(rate),'-ac','2','-f','f32le','pipe:1'],{maxBuffer:10*1024*1024})
  const pcm=new Float32Array(data.buffer,data.byteOffset,data.byteLength/4)
  function window(start,end){
    assert.ok(pcm.length>=end*rate*2)
    let left=0,right=0,difference=0,peak=0
    for(let i=start*rate*2;i<end*rate*2;i+=2){
      const a=pcm[i],b=pcm[i+1]
      assert.ok(Number.isFinite(a)&&Number.isFinite(b))
      peak=Math.max(peak,Math.abs(a),Math.abs(b))
      left+=a*a
      right+=b*b
      difference+=(a-b)**2
    }
    const rms=v=>Math.sqrt(v/((end-start)*rate))
    return {left:rms(left),right:rms(right),width:rms(difference),peak}
  }
  return window
}
export function entrySamples(path){
  const window=sampleWindow(path)
  return {early:window(.4,1.3),turn:window(2.1,3.1),warp:window(5,9)}
}
function checkStereo(early,turn){
  for(const part of [early,turn]){
    assert.ok(Math.min(part.left,part.right)>.001,'Entry audio missing at 1×')
    assert.ok(part.width>.0001,'Entry stereo pair collapsed')
    assert.ok(part.peak<.8,'Entry clip overloaded')
  }
}

export function checkSeatSamples(path){
  const window=sampleWindow(path)
  const early=window(.4,1),turn=window(2.1,3.1)
  checkStereo(early,turn)
  return {early,turn}
}

export function checkEntrySamples({early,turn,warp}){
  checkStereo(early,turn)
  assert.ok(warp.peak<.0001,'Time acceleration leaked into the recording')
}
