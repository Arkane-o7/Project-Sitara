// Real clocks, the ordinary rewind transport and actual downloaded files.
import assert from 'node:assert/strict'
import {mkdir,readFile} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'
const base=process.env.BASE??'http://127.0.0.1:4185'
const dir=process.env.ART??'../artifacts/rewind-live'
await mkdir(dir,{recursive:true})
const browser=await openBrowser()
try{
  for(const tag of process.env.ONLY?.split(',')??['gl','gpu']){
    const page=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.stack))
    page.on('console',m=>{if(m.type()==='error'||/validation error|shader error/i.test(m.text()))errors.push(m.text())})
    const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
    const history=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('sitara.hangar.1')).runs)
    const key=k=>page.keyboard.press(k)
    const shot=name=>page.screenshot({path:dir+'/'+tag+'-'+name+'.png'})
    const at=t=>page.waitForFunction(n=>JSON.parse(window.render_game_to_text()).review?.tick>=n,t)
    const seek=async t=>{
      await page.fill('#pastTick',String(t))
      await page.waitForFunction(n=>JSON.parse(window.render_game_to_text()).review?.tick===n,t)
      return (await read()).review
    }
    const photo=async name=>{
      const [image]=await Promise.all([page.waitForEvent('download'),key('F2')])
      const file=dir+'/'+tag+'-'+name+'.png'
      await image.saveAs(file)
      return readFile(file)
    }
    try{
      await page.goto(base+'/hangar.html?probe&mute&backend='+(tag==='gl'?'gl&quality=low':'gpu&quality=high'))
      await page.waitForFunction(()=>typeof window.render_game_to_text==='function')
      await page.click('#blueprints')
      await page.getByRole('button',{name:/Aarambh 01/}).click()
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).design.coreDelay===111)
      await page.click('#launch')
      await page.selectOption('#rate','100')
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.tick>4300)
      await key('Space')
      await page.selectOption('#camera','mounted')
      await key('ArrowRight')
      await key('+')
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).paused)
      await page.click('#blueprints')
      await page.waitForSelector('#rewindOpen')
      const current=await read(),saved=await history()
      await page.click('#rewindOpen')
      await at(0)
      assert.equal((await read()).mode,'chase')
      const ratio=await page.locator('#pastFly').evaluate(el=>{
        const style=getComputedStyle(el)
        const light=s=>s.match(/\d+/g).slice(0,3).map(n=>Number(n)/255)
          .map(c=>c<.04045?c/12.92:((c+.055)/1.055)**2.4).reduce((l,c,i)=>l+c*[.2126,.7152,.0722][i],0)
        const fg=light(style.color),bg=light(style.backgroundColor)
        return (Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05)
      })
      assert.ok(ratio>=4.5,'Fly from here contrast '+ratio)
      const before=await seek(2699)
      assert.equal(before.solids,2)
      const first=await photo('before')
      const after=await seek(2760)
      const firstDrop=await photo('after')
      assert.ok(!first.equals(firstDrop)&&after.debris.length===2)
      await page.selectOption('#pastCamera','track')
      await seek(40)
      await shot('ground')
      await page.selectOption('#pastCamera','chase')
      await seek(2200)
      await page.selectOption('#pastRate','0.25')
      await page.click('#pastPlay')
      await at(2210)
      await page.click('#pastPlay')
      assert.ok((await read()).review.tick<2230)
      assert.deepEqual(await seek(2699),before)
      assert.deepEqual(await seek(2760),after)
      const again=await photo('again')
      assert.ok(again.equals(firstDrop),'Repeated seek changed the captured image')
      await page.selectOption('#pastRate','1')
      await seek(2620)
      await key('F3')
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).recording)
      await at(2695)
      await shot('burnout')
      await at(2780)
      const [clip]=await Promise.all([page.waitForEvent('download'),key('F3')])
      await clip.saveAs(dir+'/'+tag+'-detach.webm')
      await page.click('#pastPlay')
      await page.waitForFunction(()=>!JSON.parse(window.render_game_to_text()).recording)
      await page.waitForSelector('#pastFly:enabled')
      await key('Escape')
      await page.waitForSelector('#rewindOpen')
      const returned=await read()
      assert.equal(returned.review,undefined)
      assert.deepEqual(returned.state,current.state)
      for(const id of ['azimuth','zoom','elevation','fov','mode'])assert.equal(returned.scene[id],current.scene[id],id)
      assert.deepEqual(await history(),saved)
      assert.equal(await page.locator('#closePanel').evaluate(b=>{
        b.click()
        return document.activeElement.id
      }),'view','immediate pilot focus')
      await key('Space')
      await page.waitForFunction(n=>JSON.parse(window.render_game_to_text()).state.tick>n,current.state.tick)
      console.log(tag,'identical',again.length,'byte still after repeated seeks, contrast',ratio,'resumed at',current.state.tick)
      assert.deepEqual(errors,[])
    }catch(error){
      await shot('failed').catch(()=>{})
      throw error
    }finally{await page.close()}
  }
}finally{await browser.close()}
