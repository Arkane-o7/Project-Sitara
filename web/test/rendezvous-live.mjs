// Unaccelerated wall clock. Only the same time controls available to a player.
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'
const base=process.env.BASE??'http://127.0.0.1:4185'
const dir=process.env.ART??'../artifacts/saathi-live'
await mkdir(dir,{recursive:true})
const browser=await openBrowser()
try{
  for(const tag of process.env.ONLY?.split(',')??['gl','gpu']){
    const page=await browser.newPage({viewport:{width:1280,height:720}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.stack))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
    const key=k=>page.keyboard.press(k)
    const shot=name=>page.screenshot({path:dir+'/'+tag+'-'+name+'.png'})
    const speed=()=>page.inputValue('#rate')
    const rate=n=>page.selectOption('#rate',String(n))
    try{
      await page.goto(base+'/hangar.html?probe&meter&mute&backend='+(tag==='gl'?'gl&quality=low':'gpu&quality=high'))
      await page.waitForFunction(()=>typeof window.render_game_to_text==='function')
      await page.click('#blueprints')
      await page.getByRole('button',{name:/Saathi 01/}).click()
      await page.click('#launch')
      await rate(100)
      await page.waitForSelector('#deploy',{state:'visible'})
      const cruise=await read()
      assert.equal(await speed(),'1')
      await page.click('#deploy')
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.twins?.age>1)
      await shot('release')
      await rate(20)
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.twins.mode==='holding')
      assert.equal(await speed(),'1')
      await page.click('#dock')
      await rate(20)
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.twins.gap<=.4)
      assert.equal(await speed(),'1')
      await key('F3')
      assert.ok((await read()).recording)
      await rate(5)
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.twins.mode==='latched')
      assert.equal(await speed(),'1')
      await shot('latch')
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).won)
      const [file]=await Promise.all([page.waitForEvent('download'),key('F3')])
      await file.saveAs(dir+'/'+tag+'-docking.webm')
      await key('F2')
      const [photo]=await Promise.all([page.waitForEvent('download'),page.click('#still')])
      await photo.saveAs(dir+'/'+tag+'-docking.png')
      await key('Escape')
      await page.click('#sendA')
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.twins.received>.01)
      await page.click('#undock')
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.twins.gap>.1)
      const released=await read()
      assert.equal(released.state.twins.link,0)
      console.log(tag,cruise.design.name,cruise.state.tick,'to',released.state.tick,'live contact',
        released.state.twins.contactSpeed*1000,'mm/s, PNG and WebM')
      assert.deepEqual(errors,[])
    }catch(e){
      console.error(errors)
      await shot('failed')
      throw e
    }finally{await page.close()}
  }
}finally{await browser.close()}
