// Reuse an authored lens move, round trip a portable edit and protect bad input.
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'
const out=process.env.ART??'../artifacts/film-shots'
const base=process.env.BASE??'http://127.0.0.1:4185'
const browser=await openBrowser()
await mkdir(out,{recursive:true})
try{
 for(const tier of ['gpu','gl']){
  if(process.env.ONLY&&process.env.ONLY!==tier)continue
  const page=await browser.newPage({viewport:{width:1366,height:768},acceptDownloads:true})
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  page.on('console',e=>{if(e.type()==='error'||/shader error|validation error/i.test(e.text()))errors.push(e.text())})
  const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
  const wait=t=>page.waitForFunction(t=>window.render_game_to_text&&JSON.parse(window.render_game_to_text()).presented===String(t),t,{timeout:25000})
  const click=id=>page.locator('#'+id).click({timeout:4500})
  const field=async(id,value)=>{
    const node=page.locator('#film'+id)
    await node.fill(String(value))
    await node.press('Enter')
  }
  const seek=async n=>{await field('Tick',n);await wait(n)}
  const shot=id=>page.screenshot({path:out+'/'+tier+'-'+id+'.png'})
  await page.goto(base+'/flight.html?film=launch&mute&'+(tier==='gl'?'backend=gl&quality=low':'quality=high'))
  await wait(1200)
  const initial=await read()
  await field('Name','Pad close-up')
  await click('keyPose')
  await seek(1230)
  await field('Focal',26)
  await click('keyPose')
  await click('filmShots')
  await click('filmStoreShot')
  await shot('templates')
  await click('filmShotClose')
  await page.reload()
  await wait(1200)
  await seek(1270)
  await click('filmShots')
  await page.locator('[data-template]').first().click()
  const duplicate=await read()
  assert.deepEqual(duplicate.film.keys.map(k=>[k.tick,k.focal]),[[1270,21],[1300,26]])
  assert.equal(duplicate.film.preview,2)
  assert.equal(duplicate.film.cuts.length,1)
  await click('filmCut')
  await click('filmShots')
  await click('filmLaunchEdit')
  await wait(1200)
  const prepared=await read()
  assert.equal(prepared.film.cuts.length,3)
  assert.equal(prepared.film.mount,'free')
  await click('filmUndo')
  await wait(1270)
  assert.deepEqual((await read()).film.cuts,duplicate.film.cuts.concat({tick:1270,camera:2}))
  await click('filmRedo')
  await wait(1200)
  await seek(1320)
  assert.equal((await read()).film.mount,'range')
  await seek(1580)
  const before=await read()
  assert.equal(before.film.mount,'onboard')
  assert.deepEqual(before.film.source,initial.film.source)
  await shot('sequence')
  await click('filmLibrary')
  const downloading=page.waitForEvent('download')
  await click('filmDownload')
  const file=out+'/'+tier+'.sitara-film'
  await (await downloading).saveAs(file)
  const bytes=await readFile(file,'utf8'),p=JSON.parse(bytes)
  assert.equal(p.source.record,before.film.source.record)
  await page.reload()
  await wait(1200)
  await click('filmLibrary')
  await page.setInputFiles('#filmFile',file)
  await wait(1580)
  const loaded=await read()
  for(const k of ['state','events','eye','optics','film'])assert.deepEqual(loaded[k],before[k])
  await click('filmLibrary')
  p.cuts[1].camera=9001
  const missing=out+'/'+tier+'-missing.sitara-film'
  await writeFile(missing,JSON.stringify(p))
  await page.setInputFiles('#filmFile',missing)
  await page.waitForSelector('#filmStatus[data-error=true]',{timeout:8500})
  assert.deepEqual((await read()).film,before.film)
  await click('filmSave')
  await page.waitForSelector('#filmEditor[data-saved=true]')
  assert.deepEqual(errors,[])
  console.log(tier,'reusable shifted shot, three-shot edit, undo, file transfer, unknown camera rejection')
  await page.close()
 }
}finally{await browser.close()}
