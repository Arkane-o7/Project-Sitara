// Real PNG capture, deliberate slow IO, interrupted ZIP, quota error and a damaged frame.
// Uses an isolated ephemeral profile. No system-wide storage or timing changes.
import assert from 'node:assert/strict'
import {mkdir,writeFile,stat} from 'node:fs/promises'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {openBrowser} from './browser.mjs'
const out=process.env.ART??'../artifacts/film-store'
const base=process.env.BASE??'http://127.0.0.1:4185'
await mkdir(out,{recursive:true})
const browser=await openBrowser()
const cdp=await browser.newBrowserCDPSession()
const rss=[]
let busy=false
async function memory(){
  if(busy||process.platform==='win32')return
  busy=true
  try{
    const {processInfo}=await cdp.send('SystemInfo.getProcessInfo')
    const ids=processInfo.map(p=>p.id).filter(i=>i>1&&Number.isSafeInteger(i))
    const {stdout}=await promisify(execFile)('ps',['-o','rss=','-p',ids.join(',')])
    rss.push(stdout.trim().split(/\s+/).map(Number).reduce((a,b)=>a+b,0))
  }finally{busy=false}
}
const timer=setInterval(()=>memory().catch(()=>{}),150)
try{
 for(const tier of ['gl','gpu']){
  if(process.env.ONLY&&process.env.ONLY!==tier)continue
  rss.length=0
  const page=await browser.newPage({viewport:{width:1280,height:720},acceptDownloads:true})
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  page.on('console',e=>{if(e.type()==='error'||/shader error|validation error/i.test(e.text()))errors.push(e.text())})
  const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
  const wait=t=>page.waitForFunction(t=>window.render_game_to_text&&JSON.parse(window.render_game_to_text()).presented===String(t),t,{timeout:25000})
  const node=id=>page.locator('#film'+id)
  const click=id=>node(id).click({timeout:8000})
  const field=async(id,value)=>{await node(id).fill(String(value));await node(id).blur()}
  const shot=id=>page.screenshot({path:out+'/'+tier+'-'+id+'.png'})
  const status=()=>node('ProgressNote').innerText()
  const done=async expected=>{
    await page.waitForFunction(()=>['done','error','stopped'].includes(document.querySelector('#filmExportPanel').dataset.state),undefined,{timeout:120000})
    const state=await node('ExportPanel').getAttribute('data-state')
    console.log(tier,state,await status())
    assert.equal(state,expected)
  }
  const save=async tag=>{
    const pending=page.waitForEvent('download')
    await click('DownloadFrames')
    const path=out+'/'+tier+'-'+tag+'.zip'
    await (await pending).saveAs(path)
    return (await stat(path)).size
  }
  await page.addInitScript(()=>{
    const estimate=navigator.storage.estimate.bind(navigator.storage)
    navigator.storage.estimate=()=>window.lowSpace?Promise.resolve({usage:0,quota:2**20}):estimate()
    const encode=HTMLCanvasElement.prototype.toBlob
    window.intervals=[]
    HTMLCanvasElement.prototype.toBlob=function(callback,...rest){
      const t=performance.now()
      return encode.call(this,blob=>{
        window.intervals.push({start:t,ms:performance.now()-t,width:this.width,height:this.height})
        if(window.delay)setTimeout(()=>callback(blob),window.delay)
        else callback(blob)
      },...rest)
    }
  })
  await page.goto(base+'/flight.html?film=launch&mute&'+(tier==='gl'?'backend=gl&quality=low':'quality=high'))
  await wait(1200)
  await click('Shots')
  await click('LaunchEdit')
  await wait(1200)
  const before=await read()
  const size=()=>page.locator('#filmStage canvas').evaluate(c=>[c.width,c.height])
  const preview=await size()
  await click('Export')
  await field('In',1198)
  await field('Out',1197)
  assert.equal(await node('Render').isDisabled(),true)
  await field('Out',1204)
  await node('Resolution').selectOption('3840x2160')
  await node('Fps').selectOption('20/1')
  const angle=process.env.SHUTTER??'0'
  await node('Shutter').selectOption(angle)
  await page.evaluate(()=>window.lowSpace=true)
  await click('Render')
  await done('error')
  assert.match(await status(),/Insufficient browser storage/)
  assert.deepEqual(await size(),preview)
  assert.equal(await page.evaluate(()=>window.intervals.length),0)
  await shot('quota')
  await page.evaluate(()=>{window.lowSpace=false;window.delay=220})
  await click('Render')
  await page.waitForFunction(()=>document.querySelector('#filmProgress').value>=1)
  await click('CancelRender')
  await done('stopped')
  const partial=await node('Progress').evaluate(e=>e.value)
  assert.ok(partial>0&&partial<6)
  assert.deepEqual(await size(),preview)
  assert.deepEqual((await read()).state,before.state)
  await shot('stopped')
  await click('ExportClose')
  await click('Save')
  await page.reload()
  await wait(1200)
  await click('Library')
  await node('Projects').locator('[data-open]').first().click()
  await node('Editor').locator('dialog[open]').waitFor({state:'detached'})
  await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).film.frame.width===3840)
  await click('Export')
  assert.equal(await node('Out').inputValue(),'1204')
  assert.equal(await node('Shutter').inputValue(),angle)
  await page.evaluate(()=>window.delay=180)
  const start=performance.now()
  await click('Render')
  await done('done')
  const wallMs=performance.now()-start
  assert.match(await status(),new RegExp(partial+' reused'))
  assert.ok(wallMs>(6-partial)*170)
  assert.deepEqual(await size(),preview)
  const bytes=await save('slow')
  const times=await page.evaluate(()=>window.intervals)
  assert.equal(times.length,6-partial)
  await shot('done')
  // Damage the second PNG in this isolated test only. The first valid
  // picture must survive. Rebuild from the damaged entry, then clear it.
  await page.evaluate(async()=>{
    const parent=await (await navigator.storage.getDirectory()).getDirectoryHandle('sitara-renders')
    const folders=[]
    for await(const f of parent.values())folders.push(f)
    if(folders.length!==1)throw Error('Expected one temporary render')
    const folder=folders[0],zip=await folder.getFileHandle('frames.zip')
    const journal=await (await (await folder.getFileHandle('journal')).getFile()).text()
    const first=JSON.parse(journal.slice(journal.indexOf(' ')+1,journal.indexOf('\n')))
    const offset=first.bytes+30*2+'frames/000000.png'.length*2+50
    const bit=new Uint8Array(await (await zip.getFile()).slice(offset,offset+1).arrayBuffer())
    bit[0]^=1
    const writer=await zip.createWritable({keepExistingData:true})
    await writer.write({type:'write',position:offset,data:bit})
    await writer.close()
    window.delay=0
  })
  await click('Render')
  await done('done')
  assert.match(await status(),/1 reused/)
  await save('repaired')
  await node('Resume').uncheck()
  await click('Render')
  await done('done')
  assert.match(await status(),/0 reused/)
  await save('fast')
  const fast=await page.evaluate(()=>window.intervals.slice(-6))
  await click('ClearRender')
  await click('ClearRender')
  await node('ProgressNote').filter({hasText:'Removed'}).waitFor({timeout:10000})
  assert.equal(await page.evaluate(async()=>{
    const folder=await (await navigator.storage.getDirectory()).getDirectoryHandle('sitara-renders')
    let files=0
    for await(const entry of folder.values())files++
    return files
  }),0)
  await click('ExportClose')
  const after=await read()
  assert.deepEqual(after.film.source,before.film.source)
  assert.deepEqual(after.state,before.state)
  assert.deepEqual(after.events,before.events)
  assert.deepEqual(errors,[])
  const record={tier,version:browser.version(),preview,bytes,wallMs,partial,times,fast,
    rssSamples:rss.length,peakProcessTreeKiB:rss.length?Math.max(...rss):null}
  console.log(tier,bytes,wallMs,partial,record.peakProcessTreeKiB,fast.map(t=>Math.round(t.ms)))
  await writeFile(out+'/'+tier+'.json',JSON.stringify(record))
  await page.close()
 }
}finally{clearInterval(timer);await browser.close()}
