// New Chromium process, standard local input and native media controls.
// No Director code is loaded. Decode to completion and seek around each cut.
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'
const out=process.env.ART??'../artifacts/film-movie'
const tier=process.env.ONLY??'gl'
const ref=JSON.parse(await readFile(out+'/'+tier+'-decode.json','utf8'))
const browser=await openBrowser()
try{
 const page=await browser.newPage({viewport:{width:960,height:540}})
 const dev=await page.context().newCDPSession(page)
 await dev.send('Media.enable')
 dev.on('Media.playerErrorsRaised',({errors})=>console.log('decode errors',JSON.stringify(errors).slice(0,1200)))
 dev.on('Media.playerMessagesLogged',({messages})=>{for(const m of messages)console.log('decode log',m.message.slice(0,180))})
 page.on('console',e=>console.log('player',e.text().slice(0,220)))
 await page.setContent('<style>body{margin:0;background:black}video{width:100%;height:100%}</style><input type=file hidden><video muted playsinline></video>')
 await page.locator('input').setInputFiles(out+'/'+tier+'.webm')
 const stats=await page.evaluate(async()=>{
   const video=document.querySelector('video')
   video.muted=true
   for(const event of ['loadstart','canplay','pause','play','playing','error','ended'])
     video.addEventListener(event,()=>console.log(event,video.currentTime,video.duration,video.readyState,video.error?.message))
   video.src=URL.createObjectURL(document.querySelector('input').files[0])
   const finish=new Promise((resolve,reject)=>{
     video.onended=resolve
     video.onerror=()=>reject(Error(video.error?.message))
     setTimeout(()=>reject(Error('Playback stalled at '+video.currentTime)),45000)
   })
   await new Promise((resolve,reject)=>{
     video.addEventListener('canplay',resolve,{once:true})
     video.addEventListener('error',()=>reject(Error(video.error?.message)),{once:true})
     setTimeout(()=>reject(Error('Cannot start the film.')),8000)
   })
   try{await video.play();await finish}
   catch(error){await new Promise(resolve=>setTimeout(resolve,950));throw error}
   const q=video.getVideoPlaybackQuality()
   return {duration:video.duration,finish:video.currentTime,width:video.videoWidth,height:video.videoHeight,
     frames:q.totalVideoFrames,dropped:q.droppedVideoFrames,seekable:video.seekable.length}
 },undefined)
 console.log(tier,stats)
 assert(Math.abs(stats.duration-ref.samples/48000)<.003)
 assert(Math.abs(stats.finish-stats.duration)<.003)
 assert(stats.seekable>0)
 assert.equal(stats.frames,ref.frames)
 const seeks=[]
 for(const cut of [...ref.cuts].reverse()){
   for(const i of [cut+1,cut-1,cut]){
     const at=(i+.5)*stats.duration/ref.frames
     const frame=await page.evaluate(async at=>{
       const video=document.querySelector('video')
       const done=new Promise((resolve,reject)=>{
         const timeout=setTimeout(()=>reject(Error('Seek stalled')),4500)
         video.onseeked=()=>{clearTimeout(timeout);resolve(video.currentTime)}
       })
       video.currentTime=at
       return done
     },at)
     assert(Math.abs(frame-at)<.002)
     seeks.push(frame)
     await page.screenshot({path:out+'/'+tier+'-watch-'+String(i).padStart(4,'0')+'.jpg',quality:93})
   }
 }
 await writeFile(out+'/'+tier+'-watch.json',JSON.stringify({stats,seeks}))
 await page.close()
}finally{await browser.close()}
