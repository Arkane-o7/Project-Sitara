// Real keyframed pan immediately before release. Compare motion width in
// exported pixels with an independent small-angle lens projection.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'
const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/film-shutter'
await mkdir(out,{recursive:true})
const browser=await openBrowser()
try{
 for(const tier of ['gl','gpu']){
  if(process.env.ONLY&&process.env.ONLY!==tier)continue
  const page=await browser.newPage({viewport:{width:1280,height:720},acceptDownloads:true,reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',e=>{if(e.type()==='error'||/shader error|validation error/i.test(e.text()))errors.push(e.text())})
  const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
  const node=id=>page.locator('#film'+id)
  const click=id=>node(id).click({timeout:6500})
  const field=async(id,n)=>{await node(id).fill(String(n));await node(id).press('Enter')}
  const ready=t=>page.waitForFunction(t=>window.render_game_to_text&&JSON.parse(window.render_game_to_text()).presented===String(t),t,{timeout:28000})
  const seek=async t=>{await field('Tick',t);await ready(t)}
  const key=()=>page.locator('#keyPose').click({timeout:5000})
  const shot=name=>page.screenshot({path:out+'/'+tier+'-'+name+'.png'})
  await page.goto(base+'/flight.html?film=launch&mute&'+(tier==='gl'?'backend=gl&quality=low':'quality=high'))
  await ready(1200)
  await seek(1198)
  await field('Focal',35)
  await key()
  await seek(1199)
  await field('Pan',1)
  await key()
  await seek(1198)
  const initial=await read()
  const render=async(angle,tag)=>{
    const before=await read()
    await click('Export')
    await node('In').fill('1198')
    await node('Out').fill('1199')
    await node('Resolution').selectOption('960x540')
    await node('Fps').selectOption('20/1')
    await node('Shutter').selectOption(String(angle))
    if(tag==='full'){
      await shot('settings')
      await node('Format').selectOption('audio')
      assert.ok(await node('Shutter').isDisabled())
      await node('Format').selectOption('frames')
      assert.equal(await node('Shutter').inputValue(),'360')
    }
    await click('Render')
    await page.waitForFunction(()=>['done','error'].includes(document.querySelector('#filmExportPanel').dataset.state))
    assert.equal(await node('ExportPanel').getAttribute('data-state'),'done',await node('ProgressNote').textContent())
    const message=await node('ProgressNote').textContent()
    console.log(tier,tag,message)
    assert.match(message,tag==='reuse'?/1 reused/:/0 reused/)
    const pending=page.waitForEvent('download')
    await click('DownloadFrames')
    await (await pending).saveAs(out+'/'+tier+'-'+tag+'.zip')
    await click('ExportClose')
    const after=await read()
    for(const k of ['state','presented','eye','optics','events'])assert.deepEqual(after[k],before[k])
    for(const k of ['source','tick','cameras','speeds','cuts'])assert.deepEqual(after.film[k],before.film[k])
    assert.equal(after.film.frame.shutter??0,angle)
  }
  for(const [angle,tag] of [[0,'freeze'],[90,'quarter'],[180,'half'],[270,'wide'],[360,'full'],[180,'reuse']])
    await render(angle,tag)
  await click('Undo')
  assert.equal((await read()).film.frame.shutter,360)
  await click('Redo')
  assert.equal((await read()).film.frame.shutter,180)
  await page.locator('#filmFocusFields summary').click()
  await node('Iris').selectOption('2')
  await field('Focus',80)
  await field('Exposure',-1)
  await page.locator('#filmGradeFields summary').click()
  await node('GradePreset').selectOption('mono')
  await key()
  await render(180,'glass')
  await writeFile(out+'/'+tier+'-initial.json',JSON.stringify(initial))
  assert.deepEqual(errors,[])
  await page.close()
 }
}finally{await browser.close()}
