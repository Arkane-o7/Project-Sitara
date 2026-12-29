// Inspect the file a player actually receives. A valid container, wall
// duration and a few key frames can all survive a long gap in the ascent.
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {checkQuiet} from './motion-capture.mjs'
import {pathToFileURL} from 'node:url'

export function checkTake(path,cabin=false){
  checkQuiet()
  const run=(bin,flags)=>execFileSync(bin,['-v','error',...flags],{maxBuffer:4*1024*1024})
  const packets=JSON.parse(run('ffprobe',['-show_packets','-show_entries','packet=codec_type,pts_time','-of','json',path])).packets
  const streams={}
  for(const type of ['video','audio']){
    const t=packets.filter(p=>p.codec_type===type).map(p=>Number(p.pts_time))
    const gaps=t.slice(1).map((v,i)=>v-t[i])
    const largest=Math.max(...gaps)
    const summary={count:t.length,start:t[0],end:t.at(-1),largest,at:t[gaps.indexOf(largest)]}
    streams[type]=summary
    console.log(type,summary)
    assert.ok(t.at(-1)-t[0]>=32,'Incomplete '+type+' stream')
    assert.ok(gaps.every(delta=>delta>0),'Nonmonotonic '+type+' timestamps')
    assert.ok(largest<=(type==='video'?.30:.15),'Interrupted '+type+' stream at '+summary.at)
    if(type==='video'){
      if(cabin){
        // F3 begins at +107, X at +138.4. Cover the cut and the first
        // seated seconds, including gaps which straddle either edge.
        const cut=gaps.filter((_,i)=>t[i+1]>=31&&t[i]<35)
        console.log('cabin gap',Math.max(...cut))
        assert.ok(cut.length&&Math.max(...cut)<.1,'Cockpit cut lost 100 ms or more of video')
      }
      for(let k=28;k<31;k+=.5){
        assert.ok(t.filter(v=>v>=k&&v<k+.5).length>=5,'Fewer than 5 frames in half a second during staging at '+k)
      }
    }
  }
  for(const edge of ['start','end'])assert.ok(Math.abs(streams.audio[edge]-streams.video[edge])<.25,'Stream '+edge+' mismatch')
  run('ffmpeg',['-xerror','-threads','2','-i',path,'-map','0:v','-map','0:a','-fps_mode:v','passthrough','-enc_time_base:v','demux','-f','null','-'])
  return streams
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)checkTake(process.argv[2])
