// Reproduce no direct encoder, cancellation and reusing only a verified prefix.
import {openBrowser} from './browser.mjs'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/film-stop'
await mkdir(out,{recursive:true})
const browser=await openBrowser()
try{
  const page=await browser.newPage({viewport:{width:800,height:600},reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  const el=id=>page.locator('#film'+id)
  const click=id=>el(id).click({timeout:6000})
  const state=async wanted=>{
    await page.waitForFunction(()=>['done','error','stopped'].includes(document.querySelector('#filmExportPanel').dataset.state),undefined,{timeout:30000})
    console.log(await el('ProgressNote').innerText())
    assert.equal(await el('ExportPanel').getAttribute('data-state'),wanted)
  }
  const shot=id=>page.screenshot({path:out+'/'+id+'.png'})
  await page.addInitScript(()=>{
    window.videoClass=window.VideoEncoder
    Object.defineProperty(window,'VideoEncoder',{value:undefined,writable:true})
    const real=HTMLCanvasElement.prototype.toBlob
    window.framesRead=0
    HTMLCanvasElement.prototype.toBlob=function(callback,...args){
      window.framesRead++
      return real.call(this,b=>setTimeout(()=>callback(b),window.slow?120:0),...args)
    }
  })
  await page.goto(base+'/flight.html?film=launch&backend=gl&quality=low&mute')
  await el('Play').waitFor({timeout:24000})
  await click('Export')
  await el('Format').selectOption('movie')
  await el('Resolution').selectOption('960x540')
  await el('Out').fill('1215')
  await el('Out').blur()
  await click('Render')
  await state('error')
  assert.match(await el('ProgressNote').innerText(),/numbered PNGs/)
  assert.equal(await page.evaluate(()=>window.framesRead),0)
  await shot('unsupported')
  await el('Format').selectOption('video')
  await click('Render')
  await state('error')
  assert.match(await el('ProgressNote').innerText(),/numbered PNGs/)
  assert.equal(await page.evaluate(()=>window.framesRead),0)
  await page.evaluate(()=>{
    window.VideoEncoder=window.videoClass
    window.capacity=navigator.storage.estimate.bind(navigator.storage)
    navigator.storage.estimate=async()=>({usage:0,quota:2**20})
  })
  await click('Render')
  await state('error')
  assert.match(await el('ProgressNote').innerText(),/Insufficient browser storage/)
  assert.ok(await el('ClearRender').isHidden())
  assert.ok(await el('DownloadMovie').isHidden())
  await shot('compact-quota')
  await page.evaluate(()=>{navigator.storage.estimate=window.capacity})
  await el('Format').selectOption('frames')
  await click('Render')
  await state('done')
  assert(await el('DownloadFrames').isVisible())
  await el('Format').selectOption('movie')
  await page.evaluate(()=>{window.VideoEncoder=window.videoClass;window.slow=true;window.framesRead=0})
  await click('Render')
  await page.waitForFunction(()=>document.querySelector('#filmProgress').value>0)
  await page.keyboard.press('Escape')
  await state('stopped')
  const built=await page.evaluate(()=>{window.slow=false;return window.framesRead})
  assert(built>0&&built<15)
  assert.equal(await el('DownloadMovie').isVisible(),false)
  await shot('stop')
  await click('Render')
  await state('done')
  assert.equal(await page.evaluate(()=>window.framesRead),15)
  for(const k of ['Watch','DownloadFrames','DownloadMovie','DownloadSound'])assert(await el(k).isVisible())
  await click('Watch')
  await el('Review').waitFor()
  await page.keyboard.press('Escape')
  assert(await el('ExportPanel').isVisible())
  await click('ExportClose')
  assert.deepEqual(errors,[])
  console.log('Missing codecs, direct storage refusal, PNG fallback, cancellation and verified resumption after',built,'frames')
}finally{await browser.close()}
