// Load the local capture independently of the game, seek both ways and play.
import {openBrowser} from './browser.mjs'
import {readFile,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {extname} from 'node:path'

const out=process.env.ART??'../artifacts/verify/flight-photo'
const browser=await openBrowser()
try{
  for(const tag of (process.env.ONLY??'gl,gpu').split(',')){
    const notes=JSON.parse(await readFile(out+'/'+tag+'-movie.json','utf8'))
    const page=await browser.newPage({viewport:{width:880,height:540}})
    await page.setContent('<style>body{margin:0;background:black}video{width:100%;height:100%}</style><input type=file hidden><video muted playsinline></video>')
    await page.locator('input').setInputFiles(out+'/'+tag+'-clip'+extname(notes.movie))
    const meta=await page.evaluate(async()=>{
      const v=document.querySelector('video')
      function until(name){
        return new Promise((resolve,reject)=>{
          const timeout=setTimeout(()=>reject(Error('Timed out waiting for '+name)),16000)
          v.addEventListener(name,()=>{clearTimeout(timeout);resolve()},{once:true})
          v.onerror=()=>reject(Error(v.error?.message))
        })
      }
      window.until=until
      const ready=until('canplay')
      v.src=URL.createObjectURL(document.querySelector('input').files[0])
      await ready
      return {duration:v.duration,seekable:v.seekable.length?v.seekable.end(0):0,size:[v.videoWidth,v.videoHeight]}
    })
    console.log(tag,'on load',meta)
    assert.deepEqual(meta.size,notes.resolution)
    const expected=notes.stop-notes.startTime
    assert(Math.abs(meta.duration-expected)<.15&&meta.seekable>=expected-.15,'Seekable after download')
    for(const t of [6.95,.5,4.8,0]){
      const at=await page.evaluate(async t=>{
        const v=document.querySelector('video')
        const done=window.until('seeked')
        v.currentTime=t
        await done
        return v.currentTime
      },t)
      assert(Math.abs(at-t)<.02)
      if(t>.1)await page.screenshot({path:out+'/'+tag+'-watch-'+t+'.jpg'})
    }
    const stats=await page.evaluate(async()=>{
      const v=document.querySelector('video')
      const end=window.until('ended')
      await v.play()
      await end
      const q=v.getVideoPlaybackQuality()
      return {end:v.currentTime,count:q.totalVideoFrames,drops:q.droppedVideoFrames}
    })
    assert(Math.abs(stats.end-meta.duration)<.05)
    console.log(tag,stats)
    await writeFile(out+'/'+tag+'-watch.json',JSON.stringify({meta,stats}))
    await page.close()
  }
}finally{await browser.close()}
