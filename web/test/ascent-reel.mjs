// Capture the actual player in a muted, isolated browser. No uploads or audio.
// Run from web with BASE and a fresh ART directory. Review stills before --movie.
import {openBrowser} from './browser.mjs'
import assert from 'node:assert/strict'
import {execFileSync,spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdir,statfs,writeFile,rename} from 'node:fs/promises'
import {dirname,join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {pipeline} from 'node:stream/promises'

const base=process.env.BASE??'http://127.0.0.1:4320'
assert.match(base,/^http:\/\/127\.0\.0\.1:\d+$/)
const movie=process.argv.includes('--movie')
const trail=process.argv.includes('--trail')
const folder=resolve(process.env.ART??'../artifacts/ascent-'+(movie?'video':'stills'))
const clips=trail?[[1350,1410,'chase'],[1580,1720,'chase']]:
            [[1189,1289,'remote'],[2155,2215,'chase'],[3909,3965,'west'],
             [10972,11024,'chase'],[29965,30017,'chase']]
const frames=clips.reduce((n,[first,end])=>n+end-first,0)
const quiet=fileURLToPath(new URL('../../tools/quiet.py',import.meta.url))
function checkQuiet(){
  if(process.platform==='win32')execFileSync('py',['-3',quiet,'--check'])
  else execFileSync('python3',[quiet,'--check'])
}
checkQuiet()
if(movie)for(const tool of ['ffmpeg','ffprobe'])execFileSync(tool,['-version'])
await mkdir(dirname(folder),{recursive:true})
const {bavail,bsize}=await statfs(dirname(folder))
assert.ok(bavail*bsize>=50_075_000_000,'Defer optional capture to keep at least 50 GB free')
await mkdir(folder)
const browser=await openBrowser()
try{
  const page=await browser.newPage({viewport:{width:900,height:1600}})
  const errors=[]
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto(base+'/flight.html?mute&probe&manual&quality=high')
  const frame=t=>page.evaluate(async t=>{
    const read=()=>JSON.parse(window.render_game_to_text())
    const delta=t-Number(read().state.tick)
    if(delta<0)throw Error('Capture ran past the requested frame')
    await window.advanceTime(delta*50)
    const r=read()
    return {tick:Number(r.state.tick),model:r.state.model,mode:r.mode,active:r.directed,
      resolution:r.resolution,backend:r.backend}
  },t)
  for(const id of ['begin','primary','primary','primary']){
    await page.click('#'+id)
    await frame(0)
  }
  if(trail)await page.selectOption('#camera','chase')
  else await page.keyboard.press('p')
  await page.keyboard.press('u')
  await page.evaluate(()=>document.activeElement.blur())
  const start=await frame(0)
  assert.equal(typeof start.model,'string')
  async function* render(){
    for(const [first,end,mode] of clips){
      if(trail){
        // Real chase controls. Cut from the side to a high rear view.
        await frame(first)
        await page.locator('canvas').evaluate(el=>el.focus())
        if(first===1580){
          for(let j=0;j<7;j++)await page.keyboard.press('-')
          for(let j=0;j<15;j++)await page.keyboard.press('ArrowUp')
        }
      }
      console.log(mode,first,end-1)
      for(let t=first;t<end;t++){
        if(!movie&&![first,Math.floor((first+end)/2),end-1].includes(t))continue
        if((t-first)%20===0)checkQuiet()
        assert.deepEqual(await frame(t),{tick:t,model:start.model,mode,active:!trail,
          resolution:[900,1600],backend:'WebGPU'})
        assert.deepEqual(errors,[])
        const png=await page.screenshot({type:'png'})
        assert.deepEqual(errors,[])
        if(movie)yield png
        else await writeFile(join(folder,'frame-'+t+'.png'),png,{flag:'wx'})
      }
    }
  }
  if(movie){
    const temp=join(folder,'capture.partial.mp4')
    const encoder=spawn('ffmpeg',['-loglevel','error','-n','-threads','1','-f','image2pipe',
      '-framerate','20','-vcodec','png','-i','pipe:0','-an','-c:v','libx264','-preset','veryfast',
      '-threads','2','-crf','16','-pix_fmt','yuv420p','-movflags','+faststart',temp],
      {stdio:['pipe','ignore','inherit']})
    const [[code]]=await Promise.all([once(encoder,'close'),pipeline(render(),encoder.stdin)])
    assert.equal(code,0)
    const {streams}=JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-of','json',temp]))
    assert.equal(streams.length,1)
    const {codec_name,width,height,nb_frames,r_frame_rate}=streams[0]
    assert.deepEqual([codec_name,width,height,+nb_frames,r_frame_rate],['h264',900,1600,frames,'20/1'])
    await rename(temp,join(folder,trail?'Sitara-Trail.mp4':'Sitara-Ascent.mp4'))
  }else{
    for await(const _ of render())throw Error('Unexpected video data')
  }
  await writeFile(join(folder,'capture.json'),JSON.stringify({base,movie,trail,start,clips,frames},null,2)+'\n')
}finally{await browser.close()}
