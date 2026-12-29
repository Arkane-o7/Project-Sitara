import {strict as assert} from 'node:assert'
import {mkdir} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'
const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/film-variant-flow'
await mkdir(out,{recursive:true})
const browser=await openBrowser()
try{
 const page=await browser.newPage({viewport:{width:1100,height:710},hasTouch:true,reducedMotion:'reduce'})
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 const el=id=>page.locator('#film'+id)
 const key=async id=>{await el(id).focus();await page.keyboard.press('Enter')}
 const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
 const ready=(t,b)=>page.waitForFunction(([t,b])=>{
   if(!window.render_game_to_text)return false
   const f=JSON.parse(window.render_game_to_text())
   return f.presented===String(t)&&f.state.branch===b&&!f.film.seeking
 },[t,b],{timeout:30000})
 const roll=()=>page.evaluate(()=>Object.entries(localStorage).filter(([k])=>k.startsWith('sitara.film.1.')).map(([,v])=>JSON.parse(v)))
 const photo=name=>page.screenshot({path:out+'/'+name+'.jpg',quality:93})
 await page.goto(base+'/flight.html?film=launch&quality=low&backend=gl&mute&probe')
 await ready(1200,1)
 await page.locator('#keyPose').click()
 await el('Focal').fill('33')
 await el('Focal').press('Enter')
 assert.equal((await read()).film.draft,true)
 const before=(await read()).film
 for(const w of [320,390,720,1024]){
  await page.setViewportSize({width:w,height:w<=390?650:720})
  await key('Scenes')
  await key('Variants')
  await el('VariantPanel').waitFor()
  const layout=await el('VariantPanel').evaluate(p=>{
    const controls=[...p.querySelectorAll('button,input')].filter(c=>!c.hidden)
    return {overflow:p.scrollWidth-p.clientWidth,clipped:controls.filter(c=>{
      const box=c.getBoundingClientRect(),bounds=p.getBoundingClientRect()
      return box.left<bounds.left||box.right>bounds.right||box.height<18
    }).map(c=>c.id)}
  })
  await photo('choices-'+w)
  console.log(w,layout)
  assert.ok(layout.overflow<=1)
  assert.deepEqual(layout.clipped,[])
  await page.keyboard.press('Escape')
  assert.equal(await el('VariantPanel').isVisible(),false)
 }
 await key('Scenes')
 await key('Variants')
 await el('Follow').uncheck()
 await el('BurnEnd').fill('620')
 // Fail only the second new film write so the baseline rollback is observable.
 await page.evaluate(()=>{
    const write=Storage.prototype.setItem
    let n=0
    Storage.prototype.setItem=function(k,v){
      if(k.startsWith('sitara.film.1.')&&++n===2){
        Storage.prototype.setItem=write
        throw new DOMException('Test quota','QuotaExceededError')
      }
      return write.call(this,k,v)
    }
 })
 await key('VariantShort')
 await page.locator('#filmStatus[data-error=true]').waitFor()
 assert.match(await el('Status').textContent(),/storage/)
 assert.deepEqual(await roll(),[])
 assert.deepEqual((await read()).film,before)
 await el('Scenes').tap()
 await el('Variants').tap()
 await el('Follow').uncheck()
 await el('BurnEnd').fill('620')
 await el('VariantShort').tap()
 await ready(1200,2)
 const pair=(await roll()).sort((a,b)=>a.source.branch-b.source.branch)
 assert.equal(pair.length,2)
 assert.equal(pair[0].cameras[0].keys[0].focal,33)
 assert.equal(pair[1].cameras[0].keys[0].focal,33)
 assert.equal(pair[1].origin.id,pair[0].id)
 assert.equal(pair[1].source.end,13600)
 assert.equal(pair[1].cuts.length,1)
 await el('Tick').fill('13600')
 await el('Tick').press('Enter')
 await ready(13600,2)
 assert.equal((await read()).state.phase,'failed')
 await key('Scenes')
 await key('Variants')
 assert.equal(await el('VariantShort').isDisabled(),true)
 await key('VariantParent')
 await ready(1200,1)
 assert.equal((await read()).film.focal,33)
 assert.equal((await read()).film.source.record,before.source.record)
 assert.deepEqual(errors,[])
 console.log('Layout, keys, touch, opt-out, draft, quota recovery and T+620 s cutoff passed.')
}finally{await browser.close()}
