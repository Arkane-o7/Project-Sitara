// Exercise export through the player with no clock script, no fast-forward and no fake state.
import assert from 'node:assert/strict'
import {mkdir,writeFile,stat} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'
const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/film-export'
const shutter=Number(process.env.SHUTTER??0)
const browser=await openBrowser()
await mkdir(out,{recursive:true})
try{
 for(const tier of ['gl','gpu']){
  if(process.env.ONLY&&process.env.ONLY!==tier)continue
  const page=await browser.newPage({viewport:{width:1366,height:768},acceptDownloads:true})
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  page.on('console',e=>{if(e.type()==='error'||/shader error|validation error/i.test(e.text())){errors.push(e.text());console.error(e.text().slice(0,300))}})
  const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
  const wait=t=>page.waitForFunction(t=>window.render_game_to_text&&JSON.parse(window.render_game_to_text()).presented===String(t),t,{timeout:25000})
  const node=id=>page.locator('#film'+id)
  const click=id=>node(id).click({timeout:5000})
  const field=async(id,value)=>{await node(id).fill(String(value));await node(id).blur()}
  const seek=async t=>{await node('Tick').fill(String(t));await node('Tick').press('Enter');await wait(t)}
  const choose=(id,s)=>node(id).selectOption(String(s))
  const shot=id=>page.screenshot({path:out+'/'+tier+'-'+id+'.png'})
  const done=async()=>{
    await page.waitForFunction(()=>['done','error','stopped'].includes(document.querySelector('#filmExportPanel').dataset.state),{},{timeout:120000})
    const state=await node('ExportPanel').getAttribute('data-state')
    const status=await node('ProgressNote').innerText()
    console.log(tier,state,status)
    return state
  }
  await page.goto(base+'/flight.html?film=launch&mute&'+(tier==='gl'?'backend=gl&quality=low':'quality=high'))
  await wait(1200)
  await click('Shots')
  await click('LaunchEdit')
  await wait(1200)
  await seek(1298)
  await click('EditTab')
  await choose('Speed',.5)
  await click('SetSpeed')
  await click('CameraTab')
  const before=await read()
  assert.equal(before.film.speeds.at(-1).rate,.5)
  await click('Save')
  for(const rate of ['0.25','10']){
    await choose('Rate',rate)
    await click('Export')
    await field('In',1298)
    await field('Out',1303)
    await choose('Resolution','960x540')
    await choose('Fps','24/1')
    assert.equal(await node('Shutter').inputValue(),rate==='10'?String(shutter):'0')
    await choose('Shutter',shutter)
    if(shutter){
      assert.match(await node('Forecast').textContent(),/ms max/)
      assert.match(await node('Forecast').textContent(),new RegExp(' '+shutter/90*4+' samples/frame'))
    }
    await node('Resume').uncheck()
    await node('Forecast').filter({hasText:/12 frames/}).waitFor({timeout:5000})
    await shot('prepare')
    const start=performance.now()
    await click('Render')
    assert.equal(await done(),'done')
    await shot('ready')
    const file=out+'/'+tier+'-'+rate+'.zip'
    const pending=page.waitForEvent('download')
    await click('DownloadFrames')
    await (await pending).saveAs(file)
    console.log(tier,rate,'wall ms',Math.round(performance.now()-start),'size',(await stat(file)).size)
    await click('ExportClose')
    const after=await read()
    assert.equal(after.film.frame.shutter??0,shutter)
    for(const k of ['state','events','eye','optics','presented'])assert.deepEqual(after[k],before[k])
    for(const k of ['source','speeds','cameras','cuts','tick'])assert.deepEqual(after.film[k],before.film[k])
    await seek(1520)
    assert.equal((await read()).film.mount,'onboard')
    await seek(1298)
  }
  assert.deepEqual(errors,[])
  await writeFile(out+'/'+tier+'-before.json',JSON.stringify(before))
  await page.close()
 }
}finally{await browser.close()}
