import {openBrowser} from './browser.mjs'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const dir=process.env.ART,base=process.env.BASE??'http://127.0.0.1:4526'
const sizes={gl:[1280,720],gpu:[1440,900],wide:[1920,1080],phone:[393,852],small:[320,568],side:[667,375],tablet:[820,930],mid:[1024,768]}
const browser=await openBrowser()
try{
  await mkdir(dir)
  for(const key of (process.env.ONLY??'gl,gpu').split(',')){
    const [width,height]=sizes[key],large=key==='gpu'||key==='wide'
    const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,hasTouch:width<950,reducedMotion:width<720?'reduce':'no-preference'})
    const errors=[]
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.message.slice(0,120))})
    page.on('console',m=>{if(m.type()==='error'||/validation error|shader error/i.test(m.text()))errors.push(m.text().slice(0,180))})
    const shot=label=>page.screenshot({path:dir+'/'+key+'-'+label+'.jpg',quality:93})
    const read=ms=>page.evaluate(async ms=>{await window.advanceTime(ms);return JSON.parse(window.render_game_to_text())},ms)
    const visit=async(file,query='')=>{
      await page.goto(base+'/'+file+'.html?manual&probe&mute&'+(large?'backend=gpu&quality=high':'backend=gl&quality=low')+query)
      await page.waitForFunction(()=>window.render_game_to_text&&document.querySelector('#loading')?.hidden,null,{timeout:80000})
    }
    try{
      const handoff=async art=>{
        assert.equal(art.variant,5)
        assert.equal(art.name,'The handoff')
        assert.equal(art.crew.length,3)
        assert.equal(await page.locator('#nextScene,#nextCard,#edition,#picture').count(),0)
        assert.equal(await page.locator('a[href*="opening="]').count(),0)
      }
      await visit('signal')
      const first=await read(0)
      await shot('handoff')
      assert.equal(first.mode,'ready')
      await handoff(first.art)
      const second=await read(540)
      assert.equal(first.tick,second.tick)
      assert.equal(second.art.age>first.art.age,width>=720)
      if(width>=720)assert.notDeepEqual(second.art.crew[0],first.art.crew[0])
      await page.locator('#artMotion').click()
      const frozen=(await read(340)).art
      assert.equal(frozen.age===second.art.age,width>=720)
      if(width<720)await page.locator('#artMotion').click()
      await page.locator('#artMotion').click()
      const t=performance.now()
      for(let i=0;i<16;i++){
        const action=await read(570)
        assert.equal(action.tick,0)
        assert.equal(action.art.crew.length,3)
        if([1,5,9,14].includes(i))await shot('swim-'+i)
      }
      const frameTime=Math.round((performance.now()-t)/16)
      await page.locator('#lift').click()
      const flying=await read(2000)
      assert.equal(flying.mode,'flight')
      assert.equal(flying.art,undefined)
      await shot('pad')
      if(process.env.GAME!=='no'){
        await visit('flight')
        const title=await read(0)
        await shot('game')
        assert.equal(title.mode,'title')
        await handoff(title.opening.art)
        assert.equal(title.state.tick,'0')
        await read(3900)
        await shot('game-moved')
        if(key==='gpu'||key==='gl'){
          for(const file of ['flight','signal']){
            for(const old of ['1','4','5','10','dawn']){
              await visit(file,'&opening='+old)
              const s=await read(0)
              await handoff(s.opening?.art??s.art)
              assert.equal(String(s.state?.tick??s.tick),'0')
            }
          }
        }
      }
      assert.deepEqual(errors,[])
      console.log(key,first.backend,first.art.name,frameTime,'ms / driven frame including four screenshots')
    }catch(e){await shot('failed');console.error(errors.slice(0,2));throw e}
    finally{await page.close()}
  }
}finally{await browser.close()}
