// Hold the real planet and vehicle scenery. The title must already be animated
// and navigable. Flight stays at the same mission tick until the site arrives.
import {openBrowser} from './browser.mjs'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const dir=process.env.ART
await mkdir(dir)
const browser=await openBrowser()
try{
  for(const kind of (process.env.ONLY??'gl,gpu').split(',')){
    const high=kind==='gpu'
    for(const source of ['signal','flight']){
      const page=await browser.newPage({viewport:high?{width:1680,height:960}:{width:1280,height:720}})
      const errors=[]
      page.on('pageerror',e=>errors.push(e.message))
      page.on('console',m=>{if(m.type()==='error'||/shader error|validation error/i.test(m.text()))errors.push(m.text().slice(0,160))})
      let release
      const held=new Set(),promise=new Promise(resolve=>{release=resolve})
      await page.route(/\/(T_Weather\.png|shar\.jpg|(pad|vehicle)(-low)?\.glb)$/,async r=>{
        held.add(new URL(r.request().url()).pathname)
        await promise
        await r.continue()
      })
      const shot=id=>page.screenshot({path:dir+'/'+kind+'-'+source+'-'+id+'.jpg',quality:94})
      const read=async(ms=0)=>page.evaluate(async t=>{
        await window.advanceTime(t)
        const s=JSON.parse(window.render_game_to_text())
        return {tick:s.state?.tick??s.tick,art:s.art??s.opening?.art}
      },ms)
      const start=performance.now()
      try{
        await page.goto(process.env.BASE+'/'+source+'.html?mute&manual&probe&'+(high?'quality=high&backend=gpu':'quality=low&backend=gl'),{waitUntil:'domcontentloaded'})
        await page.waitForFunction(()=>window.render_game_to_text&&document.querySelector('#loading').hidden,null,{timeout:10000})
        const elapsed=Math.round(performance.now()-start)
        const initial=await read()
        assert.equal(initial.art.crew.length,3)
        await shot('before')
        const second=await read(800)
        assert.notDeepEqual(initial.art.crew,second.art.crew)
        const first=source==='signal'
        assert.equal(await page.locator('#nextScene,#nextCard').count(),0)
        assert.equal(second.art.name,'The handoff')
        assert.equal(second.tick,initial.tick)
        const motion=page.locator(first?'#artMotion':'#motion')
        await motion.click()
        const frozen=await read(400)
        assert.deepEqual(frozen.art,second.art)
        assert.equal(frozen.tick,initial.tick)
        await motion.click()
        assert.ok((await read(400)).art.age>frozen.art.age)
        if(first){
          await page.locator('#lift').click()
          await page.getByRole('dialog',{name:'Preparing for flight'}).waitFor({timeout:3000})
          await shot('held')
          await page.keyboard.press('Escape')
          await page.waitForFunction(()=>!document.querySelector('#preflight').open)
          assert.equal((await read()).tick,initial.tick)
        }
        assert.ok([...held].some(v=>v.startsWith('/vehicle')),'the vehicle request must be held')
        release()
        await page.waitForLoadState('load')
        await page.locator(first?'#lift':'#fly').click()
        await page.waitForFunction(signal=>{const s=JSON.parse(window.render_game_to_text());return (signal?s.mode==='flight':!s.opening?.art)&&document.querySelector('#loading').hidden},first,{timeout:50000})
        await read(300)
        await shot('after')
        assert.deepEqual(errors,[])
        console.log(kind,source,'menu available in',elapsed,'ms with',held.size,'resources held, live motion, same tick, launch')
      }catch(e){await shot('failed');if(errors.length)console.error(errors);throw e}
      finally{release();await page.close()}
    }
  }
}finally{await browser.close()}
