// Exercise a direct movie both in isolation and against a complete bundle.
// Trim the same real recording with the player's tools. Never supply images.
import assert from 'node:assert/strict'
import {mkdir,stat,writeFile} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'
const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/film-direct'
const full=!!process.env.FULL
const compare=!!process.env.COMPARE
const scene=process.env.SCENE??(full?'window':'launch')
const fps=process.env.FPS??'20/1'
const [n,d]=fps.split('/').map(Number)
const resolution=process.env.RES??'960x540'
const choice=process.env.SHUTTER??(full?'0':'180')
const browser=await openBrowser()
await mkdir(out,{recursive:true})
try{
 for(const tier of ['gl','gpu']){
  if(process.env.ONLY&&process.env.ONLY!==tier)continue
  const page=await browser.newPage({viewport:{width:1320,height:748},acceptDownloads:true})
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  page.on('console',e=>{if(e.type()==='error'||/shader error|validation error/i.test(e.text()))errors.push(e.text())})
  const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
  const el=id=>page.locator('#film'+id)
  const click=id=>el(id).click({timeout:9500})
  const choose=(id,v)=>el(id).selectOption(v,{timeout:6000})
  const shot=name=>page.screenshot({path:out+'/'+tier+'-'+name+'.jpg',quality:92})
  const field=async(id,n)=>{await el(id).fill(String(n));await el(id).blur()}
  const download=async(id,suffix)=>{
    const pending=page.waitForEvent('download')
    await click(id)
    const file=await pending,path=out+'/'+tier+suffix
    await file.saveAs(path)
    return (await stat(path)).size
  }
  const entries=()=>page.evaluate(async()=>{
    const root=await navigator.storage.getDirectory()
    const list=[]
    async function visit(f){
      for await(const [name,file] of f.entries()){
        if(file.kind==='file')list.push([name,(await file.getFile()).size])
        else await visit(file)
      }
    }
    await visit(await root.getDirectoryHandle('sitara-renders'))
    return list
  })
  if(process.env.POSES)await page.addInitScript(()=>{
    const send=Worker.prototype.postMessage
    window.mic=[]
    Worker.prototype.postMessage=function(data,...args){
      if(data?.action==='synth'){
        for(const packet of data.packets){
          const {start,end,reset,params}=packet
          window.mic.push({start,end,reset,params:[...params]})
        }
      }
      return send.call(this,data,...args)
    }
  })
  if(process.env.PIXELS)await page.addInitScript(()=>{
    // Observe exactly the bitmaps transferred by the direct encoder path,
    // preserving the canvas and the original ImageBitmap for the worker.
    window.observedMovies=[]
    const create=window.createImageBitmap.bind(window)
    window.createImageBitmap=async function(source,...args){
      const bitmap=await create(source,...args)
      if(source instanceof HTMLCanvasElement&&document.querySelector('#filmExportPanel')?.dataset.state==='working'&&
        document.querySelector('#filmFormat')?.value==='video'){
        const {width,height}=bitmap
        const c=new OffscreenCanvas(width,height).getContext('2d',{alpha:false,willReadFrequently:true})
        c.drawImage(bitmap,0,0)
        const data=c.getImageData(0,0,width,height).data
        const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',data))
        window.observedMovies.push([...hash].map(v=>v.toString(16).padStart(2,'0')).join(''))
      }
      return bitmap
    }
  })
  await page.goto(base+'/flight.html?film='+scene+'&reel=flight&mute&'+(tier==='gl'?'quality=low&backend=gl':'quality=high'))
  await el('ReelPanel').waitFor({timeout:90000})
  const initial=await read()
  assert.equal(initial.backend,tier==='gl'?'WebGL 2':'WebGPU')
  const india=scene==='india'||scene==='longpass'
  if(india)assert.equal(initial.film.reel.length,7)
  if(!full){
    const trims=[[1338,1348],[1348,1356],[3916,3925],[234418,234427],[234427,234435]]
    if(india){
      trims.splice(3,0,[124914,124922])
      trims.push([1192931,1192942])
    }
    for(const i of initial.film.reel.keys()){
      await el('ReelList').locator('button').nth(i).click()
      await field('ClipIn',trims[i][0])
      await field('ClipOut',trims[i][1])
      await click('ClipUpdate')
    }
  }
  const before=await read(),list=before.film.reel
  const seconds=list.reduce((s,c)=>s+c.end-c.start,0)/20
  const count=Math.ceil(seconds*n/d-1e-7)
  await click('ReelExport')
  assert.ok(await el('UseReel').isChecked())
  await choose('Format','video')
  await choose('Resolution',resolution)
  await choose('Fps',fps)
  await choose('Shutter',choice)
  assert.ok(await el('Resume').isHidden())
  assert.ok((await el('Forecast').innerText()).startsWith(count+' frames'))
  const allowance=await el('ProgressNote').innerText()
  console.log(tier,scene,count,seconds,allowance)
  await shot('forecast')
  const state=()=>el('ExportPanel').getAttribute('data-state')
  const settled=()=>page.waitForFunction(()=>['done','error','stopped'].includes(document.querySelector('#filmExportPanel').dataset.state),null,{timeout:450000})
  if(process.env.POSES){
    await choose('Format','audio')
    await click('Render')
    await settled()
    assert.equal(await state(),'done')
    await writeFile(out+'/'+tier+'-mic.json',JSON.stringify(await page.evaluate(()=>window.mic)))
    await download('DownloadFrames','-mix.zip')
    await page.close()
    continue
  }
  if(process.env.FAIL){
    // Fail after a completed camera cut has already reached private storage.
    await page.evaluate(()=>{
      const save=window.createImageBitmap.bind(window)
      let n=0
      window.createImageBitmap=async function(source,...args){
        if(source instanceof HTMLCanvasElement&&++n===15){
          window.createImageBitmap=save
          throw Error('Test readback failure')
        }
        return save(source,...args)
      }
    })
    await click('Render')
    await settled()
    assert.equal(await state(),'error')
    assert.match(await el('ProgressNote').innerText(),/Test readback failure/)
    assert.ok(await el('DownloadMovie').isHidden())
    assert.deepEqual(await entries(),[],'Remove aborted video and audio scratch files')
    await shot('failed')
  }
  if(process.env.STOP){
    await click('Render')
    await page.waitForFunction(limit=>{
      const status=document.querySelector('#filmProgressNote').textContent
      return +status.match(/Rendering movie (\d+)/)?.[1]>=limit||document.querySelector('#filmExportPanel').dataset.state==='error'
    },Number(process.env.STOP),{timeout:90000})
    console.log('stopping',await el('ProgressNote').innerText())
    await click('CancelRender')
    await settled()
    assert.equal(await state(),'stopped')
    assert.ok(await el('Watch').isHidden())
    assert.ok(await el('DownloadMovie').isHidden())
    assert.deepEqual(await entries(),[],'No abandoned private files after stopping a direct render')
    await shot('cancel')
  }
  async function render(kind){
    const t=performance.now()
    await click('Render')
    await settled()
    const wall=performance.now()-t
    const note=await el('ProgressNote').innerText()
    console.log(tier,kind,note)
    await shot(kind)
    assert.equal(await state(),'done',note)
    for(const id of ['DownloadSound','DownloadFrames'])assert.equal(await el(id).isHidden(),kind==='video')
    const movie=await download('DownloadMovie',kind==='video'?'.webm':'-bundle.webm')
    if(kind==='video')assert.deepEqual(await entries(),[['movie.webm',movie]])
    else if(process.env.ARCHIVES){
      await download('DownloadSound','-mix.zip')
      await download('DownloadFrames','-frames.zip')
    }
    return {wall,movie,note}
  }
  if(process.env.PIXELS)await page.evaluate(()=>{window.observedMovies=[]})
  const video=await render('video')
  if(process.env.PIXELS){
    const hashes=await page.evaluate(()=>window.observedMovies)
    await writeFile(out+'/'+tier+'-pixels.json',JSON.stringify(hashes))
    assert.equal(hashes.length,count)
  }
  await click('Watch')
  await page.waitForFunction(()=>{const v=document.querySelector('#filmReview');return v.error||v.readyState>=2})
  const review=await el('Review').evaluate(async v=>{
    if(v.error)throw Error(v.error.message)
    if(!v.muted)throw Error('Review unexpectedly audible')
    await v.play()
    return {w:v.videoWidth,h:v.videoHeight,duration:v.duration}
  })
  assert.equal(review.w+'x'+review.h,resolution)
  assert.ok(Math.abs(review.duration-count*d/n)<.02)
  await page.waitForFunction(()=>document.querySelector('#filmReview').currentTime>.21)
  await shot('watch')
  await click('ReviewClose')
  let bundle
  if(compare){
    await choose('Format','movie')
    assert.ok(await el('Resume').isVisible())
    await shot('bundle-estimate')
    bundle=await render('movie')
  }
  if(!compare&&process.env.SOUND){
    await choose('Format','audio')
    await click('Render')
    await settled()
    console.log(tier,'audio',await el('ProgressNote').innerText())
    assert.equal(await state(),'done')
    await download('DownloadFrames','-mix.zip')
  }
  await click('ClearRender')
  await click('ClearRender')
  await page.waitForFunction(()=>document.querySelector('#filmProgressNote').textContent.startsWith('Removed'))
  assert.deepEqual(await entries(),compare||process.env.SOUND?[['movie.webm',video.movie]]:[])
  await click('ExportClose')
  const after=await read()
  for(const k of ['state','events','eye','optics','presented'])assert.deepEqual(after[k],before[k])
  for(const k of ['source','reel','cameras','cuts','speeds'])assert.deepEqual(after.film[k],before.film[k])
  await writeFile(out+'/'+tier+'.json',JSON.stringify({list,video,bundle,review,allowance,resolution,count,seconds,n,d,
    choice,backend:initial.backend,version:browser.version()}))
  assert.deepEqual(errors,[])
  await page.close()
 }
}finally{await browser.close()}
