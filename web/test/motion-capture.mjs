// Pipe only real 20 Hz browser frames. Keep partial captures out of completed files.
import {rename} from 'node:fs/promises'
import {execFileSync,spawn} from 'node:child_process'
import {once} from 'node:events'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
const quiet=fileURLToPath(new URL('../../tools/quiet.py',import.meta.url))
export const checkQuiet=()=>process.platform==='win32'?execFileSync('py',['-3',quiet,'--check']):execFileSync('python3',[quiet,'--check'])

export function recorder(page,path){
  checkQuiet()
  const file=path+'.partial.mp4'
  const ff=spawn('ffmpeg',['-v','error','-n','-threads','1','-f','image2pipe','-framerate','20',
    '-vcodec','mjpeg','-i','pipe:0','-an','-c:v','libx264','-preset','veryfast','-threads','2','-crf','16',
    '-pix_fmt','yuv420p','-movflags','+faststart',file],{stdio:['pipe','ignore','inherit']})
  const done=once(ff,'close')
  let count=0
  return {
    async frame(){
      const image=await page.screenshot({type:'jpeg',quality:95})
      if(!ff.stdin.write(image))await once(ff.stdin,'drain')
      count++
    },
    async close(){
      ff.stdin.end()
      assert.equal((await done)[0],0)
    },
    async publish(expected){
      assert.equal(count,expected)
      const {streams:[track]}=JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-of','json',file]))
      assert.deepEqual([track.width,track.height,track.r_frame_rate,+track.nb_frames],[1280,720,'20/1',count])
      await rename(file,path+'.mp4')
    }
  }
}
