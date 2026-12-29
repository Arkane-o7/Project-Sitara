// Compare a fixed pier through a cut with an uncut listener, and with
// the cabin and active camera. The export must work with preview audio off.
import assert from 'node:assert/strict'
import {openBrowser} from './browser.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/film-mix'
await mkdir(out,{recursive:true})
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
  const click=id=>el(id).click({timeout:5500})
  const field=async(id,v)=>{await el(id).fill(String(v));await el(id).blur()}
  const choose=(id,v)=>el(id).selectOption(v,{timeout:4500})
  await page.goto(base+'/flight.html?film=launch&mute&'+(tier==='gl'?'backend=gl&quality=low':'quality=high'))
  await el('Play').waitFor({timeout:22000})
  await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).presented==='1200')
  if(process.env.CREW){
    await click('Scenes')
    await page.locator('[data-scene="pressure"]').click()
    await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).presented==='503')
  }
  if(process.env.RADIO){
    await click('Scenes')
    await page.locator('[data-scene="orbit"]').click()
    await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).presented==='176595',undefined,{timeout:90000})
  }
  const original=await read()
  const mic=async s=>{
    await click('Sound')
    await choose('Listener',s)
    await click('SoundClose')
  }
  const render=async(name,a=1198,b=1320,rate='24/1')=>{
    const before=await read()
    await click('Export')
    await choose('Format','audio')
    await field('In',a)
    await field('Out',b)
    await choose('Fps',rate)
    await click('Render')
    await page.waitForFunction(()=>['done','error'].includes(document.querySelector('#filmExportPanel').dataset.state),undefined,{timeout:120000})
    console.log(tier,name,await el('ProgressNote').innerText())
    assert.equal(await el('ExportPanel').getAttribute('data-state'),'done')
    if(name==='cut')await page.screenshot({path:out+'/'+tier+'-audio.png'})
    const pending=page.waitForEvent('download')
    await click('DownloadFrames')
    const download=await pending
    assert.match(download.suggestedFilename(),/audio.*\.zip$/i)
    await download.saveAs(out+'/'+tier+'-'+name+'.zip')
    await click('ExportClose')
    const after=await read()
    for(const k of ['state','events','eye','optics','presented'])assert.deepEqual(after[k],before[k])
    assert.deepEqual(after.film.source,original.film.source)
  }
  if(process.env.RADIO){
    const pass=(name)=>render(name,195518,195548,'20/1')
    await mic('cabin')
    await pass('receiver')
    await click('Sound')
    const radio=page.getByRole('slider',{name:'Radio'})
    assert.equal(await radio.count(),1,'Radio has an independent fader')
    await page.screenshot({path:out+'/'+tier+'-radio.png'})
    await radio.press('Home')
    assert.equal(await radio.inputValue(),'0')
    await click('SoundClose')
    await pass('muted')
    await click('Sound')
    await radio.press('End')
    await choose('Listener','camera')
    await click('SoundClose')
    await pass('orbital')
    assert.deepEqual(errors,[])
    await page.close()
    continue
  }
  if(process.env.CREW){
    await mic('camera')
    await render('charge',493,533)
    await render('relief',1705,1745)
    await render('fan',2040,2140)
    await render('handover',2190,2210)
    assert.deepEqual(errors,[])
    await page.close()
    continue
  }
  await mic('range')
  await render('single')
  await click('Shots')
  await click('LaunchEdit')
  await choose('Rate','10')
  await render('cut')
  await mic('cabin')
  await render('seat',1198,1218)
  await mic('camera')
  await render('move',1296,1308,'24000/1001')
  await mic('range')
  await click('EditTab')
  await choose('Speed','0.5')
  await click('SetSpeed')
  await render('slow',1198,1308)
  await choose('Speed','2')
  await click('SetSpeed')
  await render('fast',1198,1310)
  assert.deepEqual(errors,[])
  await writeFile(out+'/'+tier+'-start.json',JSON.stringify(original.state))
  await page.close()
 }
}finally{await browser.close()}
