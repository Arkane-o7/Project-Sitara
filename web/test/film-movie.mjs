// Save, replay and seek an actual player-exported cut. No external frames or audio.
import assert from 'node:assert/strict'
import {mkdir,stat,writeFile} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'
const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/film-movie'
await mkdir(out,{recursive:true})
const splash=process.argv.includes('--splashdown'),departure=process.argv.includes('--departure')
const yard=process.argv.includes('--yard')
assert.ok([splash,departure,yard].filter(Boolean).length<=1)
const browser=await openBrowser()
try{
 for(const tier of ['gl','gpu']){
  if(process.env.ONLY&&process.env.ONLY!==tier)continue
  const page=await browser.newPage({viewport:{width:1366,height:768},acceptDownloads:true})
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  page.on('console',e=>{if(e.type()==='error'||/shader error|validation error/i.test(e.text()))errors.push(e.text())})
  const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
  const el=id=>page.locator('#film'+id)
  const click=id=>el(id).click({timeout:5200})
  const field=async(id,v)=>{await el(id).fill(String(v));await el(id).blur()}
  const choose=(id,v)=>el(id).selectOption(v,{timeout:4000})
  const download=async(id,suffix)=>{
    const pending=page.waitForEvent('download')
    await click(id)
    const file=await pending
    const path=out+'/'+tier+suffix
    await file.saveAs(path)
    return (await stat(path)).size
  }
  await page.goto(base+'/flight.html?film=launch&mute&'+(tier==='gl'?'backend=gl&quality=low':'quality=high'))
  await el('Play').waitFor({timeout:22000})
  await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).presented==='1200')
  if(yard){
    await click('Scenes')
    await page.locator('[data-scene="junction"]').click()
    await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).presented==='114950')
  }else if(departure){
    await click('Scenes')
    await page.locator('[data-scene="ready"]').click()
    await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).presented==='2110')
  }else if(splash){
    await click('Scenes')
    await page.locator('[data-scene="splash"]').click()
    await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).presented==='5106282',
      undefined,{timeout:65000})
  }else{
    await click('Shots')
    await click('LaunchEdit')
  }
  await click('Sound')
  await choose('Listener',splash||departure||yard?'camera':'range')
  await click('SoundClose')
  await choose('Rate','10')
  const before=await read()
  await click('Export')
  await choose('Format','movie')
  await field('In',yard?114899:departure?2100:splash?5106262:1198)
  await field('Out',yard?'115019':departure?'2220':splash?'5106402':process.env.FULL?'1530':'1314')
  await choose('Resolution','960x540')
  await choose('Fps',process.env.FPS??'24/1')
  await choose('Shutter',process.env.SHUTTER??'0')
  const start=performance.now()
  await click('Render')
  await page.waitForFunction(()=>['done','error','stopped'].includes(document.querySelector('#filmExportPanel').dataset.state),undefined,{timeout:200000})
  console.log(tier,await el('ProgressNote').innerText())
  await page.screenshot({path:out+'/'+tier+'-ready.png'})
  assert.equal(await el('ExportPanel').getAttribute('data-state'),'done')
  const wallMs=performance.now()-start
  await click('Watch')
  await page.waitForFunction(()=>{
    const v=document.querySelector('#filmReview')
    return v.error||v.readyState>=2
  },undefined,{timeout:10000})
  const review=await el('Review').evaluate(async video=>{
    if(video.error)throw Error(video.error.message)
    if(!video.muted)throw Error('Review ignored mute')
    await video.play()
    await new Promise((resolve,reject)=>{
      video.ontimeupdate=()=>{if(video.currentTime>.2)resolve()}
      setTimeout(()=>reject(Error('Review did not play')),5000)
    })
    video.pause()
    return {time:video.currentTime,duration:video.duration}
  })
  assert.ok(review.time>.2&&review.duration>5)
  await page.screenshot({path:out+'/'+tier+'-play.png'})
  await click('ReviewClose')
  const movie=await download('DownloadMovie','.webm')
  const wave=await download('DownloadSound','-mix.zip')
  const frames=await download('DownloadFrames','-frames.zip')
  await click('ExportClose')
  const after=await read()
  for(const key of ['state','events','eye','optics','presented'])assert.deepEqual(after[key],before[key])
  console.log(tier,{wallMs,movie,wave,frames})
  await writeFile(out+'/'+tier+'.json',JSON.stringify({wallMs,movie,wave,frames,version:browser.version(),state:before.state}))
  assert.deepEqual(errors,[])
  await page.close()
 }
}finally{await browser.close()}
