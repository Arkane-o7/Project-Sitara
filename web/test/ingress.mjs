import assert from 'node:assert/strict'
import {openBrowser} from './browser.mjs'
import {mkdir,writeFile} from 'node:fs/promises'

const base=process.env.BASE??'http://127.0.0.1:4173'
const dir=process.env.ART??'../artifacts/ingress/browser'
await mkdir(dir,{recursive:true})
const browser=await openBrowser()
try{
  for(const [tag,query,width,height] of [['gpu','',1440,900],['gl','&quality=low&backend=gl',1280,720],
                                        ['touch','&quality=low',393,852]]){
    if(process.env.ONLY&&process.env.ONLY!==tag)continue
    const touch=tag==='touch'
    const page=await browser.newPage({hasTouch:touch,viewport:{width,height}})
    page.setDefaultTimeout(6500)
    const errors=[],list=[]
    page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
    page.on('console',e=>{if(e.type()==='error'){console.error(e.text());errors.push(e.text())}})
    const step=(ms=0)=>page.evaluate(async ms=>{
      await window.advanceTime(ms)
      return JSON.parse(window.render_game_to_text())
    },ms)
    async function snap(name){
      const f=await step()
      const a=f.state.access
      await page.screenshot({path:dir+'/'+tag+'-'+name+'.png'})
      const check=await page.evaluate(()=>{
        const boxes=['cabin','procedure'].map(k=>document.getElementById(k).getBoundingClientRect())
        const [a,b]=boxes
        return {scroll:document.body.scrollWidth>innerWidth,
          overlap:a.width*b.width>0&&a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top}
      })
      assert(!check.scroll&&!check.overlap,JSON.stringify({name,tag,check}))
      for(const key of ['inner','outer']){
        const [x,y,z]=a[key],v=f.cabin[key]
        assert(Math.hypot(x-v[0],z-v[1],-y-v[2])<1e-5)
      }
      if(f.cabin.active)assert(Math.abs(f.cabin.painted-Number(f.state.tick))<=1)
      list.push({name,...f})
      return f
    }
    async function input(key,id){
      if(touch&&id)await page.tap('#'+id)
      else await page.keyboard.press(key)
      return step()
    }
    async function go(ms){
      if(touch){
        const rect=await page.locator('#forward').boundingBox()
        await page.mouse.move(rect.x+12,rect.y+12)
        await page.mouse.down()
      }else await page.keyboard.down('w')
      await step(ms)
      if(touch)await page.mouse.up()
      else await page.keyboard.up('w')
      await step()
    }
    await page.goto(base+'/flight.html?manual=1&walk=1&probe=1'+query)
    await page.click('#begin',{timeout:18000})
    await page.waitForSelector('#forward')
    const deck=await snap('deck')
    assert.equal(deck.mode,'walk')
    assert.equal(deck.state.access.feet[2],0)
    await go(6100)
    await input('t','turnaround')
    await input('f','primary')
    await step(24000)
    const landing=await snap('lift')
    assert.equal(landing.state.access.feet[2],37.53)
    await go(5350)
    const arm=await snap('arm')
    assert.equal(arm.state.tick,'709')
    assert.equal(arm.state.access.zone,'arm')
    assert.ok(arm.lighting.indirect&&!arm.lighting.bloom)
    await go(2450)
    const sill=await snap('hatch')
    assert.equal(sill.state.access.zone,'hatch')
    await input('o','openCover')
    await step(1600)
    await snap('outer')
    await step(2400)
    assert.equal((await snap('open')).state.access.travel,1)
    await input('f','primary')
    const seat=await snap('seated')
    assert.equal(seat.mode,'seat')
    assert(!seat.state.access.sealed&&seat.state.access.manual)
    await input('b','primary')
    assert.equal((await snap('belt')).state.access.restraints,1)
    await input('o','primary')
    await step(3100)
    await snap('closing')
    await step(900)
    assert.equal((await snap('ready')).state.access.restraints,7)
    await input('q','changeSeat')
    assert.equal((await step()).state.crew,2)
    await input('Enter','primary')
    await input('Enter','primary')
    await step(12000)
    await input('h','primary')
    const before=await snap('held')
    assert(before.state.hold&&before.state.checked)
    await input('q','changeSeat')
    await step(30000)
    const after=await snap('vehicle')
    assert.equal(after.state.met,before.state.met)
    assert.equal(after.state.crew,3)
    await input('h','primary')
    await step(61000)
    assert.equal((await snap('ascent')).state.phase,'ascent')
    await step(201000)
    if(touch)await page.selectOption('#camera','right')
    else await input('z')
    const view=await snap('right')
    assert.equal(view.mode,'right')
    assert(!(view.state.attached&64))
    await input('z')
    assert.equal((await snap('left')).mode,'left')
    await input('x')
    await input('q','changeSeat')
    await step(8700000)
    const orbit=await snap('orbit')
    assert.equal(orbit.mode,'seat')
    assert.equal(orbit.state.phase,'orbit')
    await writeFile(dir+'/'+tag+'.json',JSON.stringify(list))
    assert.deepEqual(errors,[])
    console.log(tag,orbit.driver,orbit.backend,list.length,'captures, both doors, three belts, held, launched, orbit')
    await page.close()
  }
} finally {await browser.close()}
