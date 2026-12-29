// Use only player controls. This edit deliberately crosses six simulated
// hours, visits one camera twice and returns to a frame before ignition.
import assert from 'node:assert/strict'
import {mkdir,writeFile,stat} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'

const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/film-reel'
const angles=process.env.ANGLES==='1'
const clips=angles?[
  {name:'Ignition at the table',start:1195,end:1220,camera:2},
  {name:'Inside the module',start:1195,end:1220,camera:1},
  {name:'Across the range',start:1293,end:1323,camera:3},
  {name:'Looking back',start:1293,end:1323,camera:4}
]:[
  {name:'Junction',start:114935,end:114965},
  {name:'Glove test',start:620630,end:620653},
  {name:'Ignition',start:626786,end:626828},
  {name:'Junction',start:114935,end:114965}
]
const first=angles?1200:114890,last=clips.at(-1),scene=angles?'launch':'junction&preroll=3'
await mkdir(out,{recursive:true})
const browser=await openBrowser()
try{
 for(const tier of ['gl','gpu']){
  if(process.env.ONLY&&process.env.ONLY!==tier)continue
  const page=await browser.newPage({viewport:{width:1366,height:768},reducedMotion:'reduce',acceptDownloads:true})
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  page.on('console',e=>{if(e.type()==='error'||/shader error|validation error/i.test(e.text()))errors.push(e.text())})
  const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
  const el=id=>page.locator('#film'+id)
  const click=id=>el(id).click({timeout:5500})
  const field=async(id,v)=>{await el(id).fill(String(v));await el(id).blur()}
  const choose=(id,v)=>el(id).selectOption(v,{timeout:4500})
  const shot=name=>page.screenshot({path:out+'/'+tier+'-'+name+'.jpg',quality:90})
  const ready=t=>page.waitForFunction(t=>window.render_game_to_text&&JSON.parse(window.render_game_to_text()).presented===String(t),t,{timeout:40000})
  const download=async(id,suffix)=>{
    const pending=page.waitForEvent('download')
    await click(id)
    const file=await pending
    const path=out+'/'+tier+suffix
    await file.saveAs(path)
    return (await stat(path)).size
  }
  await page.goto(base+'/flight.html?film='+scene+'&mute&'+(tier==='gl'?'backend=gl&quality=low':'quality=high'))
  await ready(first)
  if(angles){
    await choose('Mount','seat')
    await click('Shots')
    await click('LaunchEdit')
  }
  const initial=await read()
  await click('Export')
  await click('ExportReel')
  assert.equal(await el('ReelPlay').isEnabled(),false)
  assert.equal(await el('ClipIn').inputValue(),String(first))
  await click('Highlights')
  const moments=(await read()).film.reel
  console.log(tier,'highlights',moments.map(c=>c.name))
  const ignition=angles?1200:626792
  assert.ok(moments.some(c=>c.start<ignition&&c.end>ignition))
  assert.ok(!moments.some(c=>c.name==='Splashdown'))
  await shot('moments')
  await click('ReelUndo')
  assert.equal((await read()).film.reel,undefined)
  await choose('ClipSource','1')
  assert.ok(Number(await el('ClipIn').inputValue())<=first)
  await field('ClipOut',await el('ClipIn').inputValue())
  assert.equal(await el('ClipAdd').isEnabled(),false)
  async function details(clip){
    await field('ClipName',clip.name)
    await field('ClipIn',clip.start)
    await field('ClipOut',clip.end)
    if(clip.camera)await choose('ClipCamera',String(clip.camera))
  }
  for(const clip of [clips[0],clips[2],clips[1]]){
    await details(clip)
    await click('ClipAdd')
  }
  await click('Earlier')
  await click('Later')
  await click('Earlier')
  await el('ReelList').locator('button').first().click()
  if(angles)await details(last)
  await click('ClipAdd')
  await field('ClipIn',last.start+1)
  await click('ClipUpdate')
  assert.equal((await read()).film.reel.at(-1).start,last.start+1)
  await click('ReelRemove')
  await click('ReelUndo')
  await click('ReelUndo')
  assert.deepEqual((await read()).film.reel,clips)
  assert.equal(await el('ClipIn').inputValue(),String(last.start))
  await shot('trim')
  for(const [width,height] of [[320,568],[667,375],[1366,768]]){
    await page.setViewportSize({width,height})
    const clipped=await el('ReelPanel').evaluate(p=>[p,...p.querySelectorAll('button,section,label')].filter(e=>e.scrollWidth>e.clientWidth+1&&e.clientWidth).map(e=>e.id||e.textContent.slice(0,22)))
    if(width<700)await shot('compact-'+width)
    assert.deepEqual(clipped,[],width+' px')
  }
  console.log(tier,'cue',await el('ClipIn').inputValue())
  await click('ClipCue')
  await ready(last.start)
  if(angles)assert.equal((await read()).film.camera,last.camera)
  await click('Undo')
  await ready(first)
  assert.equal((await read()).film.reel.length,3)
  await click('Redo')
  await ready(last.start)
  await click('Save')
  await page.waitForSelector('#filmEditor[data-saved=true]')
  const saved=await read()
  await page.reload()
  await ready(first)
  await click('Library')
  await page.locator('[data-open]').first().click()
  await ready(last.start)
  const restored=await read()
  assert.deepEqual(restored.film.reel,clips)
  assert.equal(restored.film.source.record,initial.film.source.record)
  assert.deepEqual(restored.state,saved.state)
  assert.deepEqual(restored.film.cuts,initial.film.cuts)
  if(angles){
    await choose('Camera','1')
    assert.equal(await el('Remove').isEnabled(),false)
  }
  await choose('Rate','5')
  await click('EditTab')
  await click('Reel')
  await page.evaluate(()=>{
    window.timelineProof=[]
    function record(){
      const {film:f,presented}=JSON.parse(window.render_game_to_text())
      if(f.playing&&!f.cuing&&!f.seeking)window.timelineProof.push([f.clip,f.tick,Number(presented),f.camera])
      if(!window.timelineProof.length||f.playing)requestAnimationFrame(record)
    }
    requestAnimationFrame(record)
  })
  await click('ReelPlay')
  await page.waitForFunction(()=>document.getElementById('filmStatus').textContent==='Reel ended',undefined,{timeout:45000})
  const preview=await page.evaluate(()=>window.timelineProof)
  for(const [i,c] of clips.entries()){
    const rows=preview.filter(([id])=>id===i)
    assert.equal(rows[0]?.[1],c.start,JSON.stringify(preview))
    assert.equal(rows.at(-1)?.[1],c.end-1)
    assert.ok(rows.every(([,t,shown,cam])=>t===shown&&t>=c.start&&t<c.end&&(!c.camera||cam===c.camera)))
  }
  assert.equal((await read()).presented,String(last.end-1))
  await click('Reel')
  await click('ReelExport')
  assert.equal(await el('UseReel').isChecked(),true)
  assert.equal(await el('In').isVisible(),false)
  await page.setViewportSize({width:320,height:568})
  await el('UseReel').focus()
  assert.ok(await el('UseReel').evaluate(el=>{
    const b=el.getBoundingClientRect()
    return b.width>=16&&b.height>=16&&b.left>0&&b.top>0&&b.right<=innerWidth&&b.bottom<=innerHeight
  }))
  await shot('reel-mobile')
  await page.setViewportSize({width:1366,height:768})
  await click('UseReel')
  assert.equal(await el('In').isVisible(),true)
  await click('UseReel')
  await choose('Format','movie')
  await choose('Resolution','960x540')
  await choose('Fps','24/1')
  await choose('Shutter',process.env.SHUTTER??'180')
  await shot('forecast')
  assert.match(await el('Forecast').textContent(),angles?/132 frames · 5.500 s/:/150 frames · 6.250 s/)
  let output
  if(process.env.RENDER==='1'){
    const begin=performance.now()
    await click('Render')
    await page.waitForFunction(()=>['done','error','stopped'].includes(document.querySelector('#filmExportPanel').dataset.state),undefined,{timeout:300000})
    console.log(tier,await el('ProgressNote').innerText())
    await shot('ready')
    assert.equal(await el('ExportPanel').getAttribute('data-state'),'done')
    output={elapsed:performance.now()-begin,movie:await download('DownloadMovie','.webm'),
      sound:await download('DownloadSound','-mix.zip'),pictures:await download('DownloadFrames','-frames.zip')}
    await click('ClearRender')
    await click('ClearRender')
    await page.waitForFunction(()=>document.getElementById('filmProgressNote').textContent.startsWith('Removed'))
  }
  await click('ExportClose')
  const final=await read()
  assert.equal(final.presented,String(last.end-1))
  assert.equal(final.film.source.record,initial.film.source.record)
  assert.deepEqual(final.film.reel,clips)
  await writeFile(out+'/'+tier+'.json',JSON.stringify({backend:final.backend,preview,output,moments,clips,version:browser.version(),state:angles?initial.state:undefined}))
  assert.deepEqual(errors,[])
  console.log(tier,preview.length,'preview poses',output??'UI only')
  await page.close()
 }
}finally{await browser.close()}
