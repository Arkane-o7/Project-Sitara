// Verify reception and hold through the operator controls and room monitors.
import {openBrowser} from './browser.mjs'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'

const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/verify/weather-station'
const browser=await openBrowser()
await mkdir(out,{recursive:true})
try {
  for(const [tag,w,h,touch] of [['gpu',1280,720,false],['gl',1024,576,false],['phone',393,852,true],
      ['side',844,390,true],['small',320,640,true],['short',568,320,true]]){
    if(process.env.ONLY&&!process.env.ONLY.split(',').includes(tag))continue
    const page=await browser.newPage({viewport:{width:w,height:h},hasTouch:touch,isMobile:touch})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    page.setDefaultTimeout(7000)
    const frame=async(ticks=0)=>page.evaluate(async ms=>{
      await window.advanceTime(ms)
      return JSON.parse(window.render_game_to_text())
    },ticks*50)
    const key=async(k,id)=>{
      if(touch&&id)await page.locator('#'+id).tap()
      else await page.keyboard.press(k)
      return frame()
    }
    const duty=async()=>{
      if(!touch)return key('w')
      await page.locator('#job').selectOption('9')
      return frame()
    }
    const shot=async name=>{
      const clipped=await page.evaluate(()=>{
        const root=document.querySelector('#desk')
        return Array.from(root.querySelectorAll('button,select,#instruction,#inbound>div,#votes>div')).filter(e=>{
          if(!e.offsetWidth)return false
          const q=e.getBoundingClientRect()
          return e.scrollWidth>e.clientWidth+2||q.x<-.5||q.right>innerWidth+.5
        }).map(e=>e.id||e.innerText)
      })
      assert.deepEqual(clipped,[],tag+' '+name)
      await page.screenshot({path:out+'/'+tag+'-'+name+'.png'})
    }
    await page.goto(base+'/flight.html?manual&probe'+(tag==='gpu'?'':'&quality=low&backend=gl'))
    await page.locator('#begin').click()
    await frame(9)
    await key('Enter','primary')
    await key('Enter','primary')
    await frame(21)
    await key('k','missionControl')
    assert.equal(await page.locator('select#job option[value="9"]').count(),1,'weather selector')
    const {state:f}=await duty()
    assert.equal(f.role,9)
    assert.equal(f.storm,null)
    assert.equal(f.range.packet.cellRange,null)
    assert.match(await page.locator('#channel').textContent(),/East/)
    await shot('dry')
    await key('d','toOther')
    await key('p','poll')
    assert.ok((await frame(53)).state.range.cleared)
    await key('Enter','authorize')
    await frame(510)
    const {state:baseState}=await duty()
    const {state:on}=await key('i','squall')
    assert.ok(on.hold&&on.range.weatherVeto&&!on.range.canReviewWeather)
    assert.deepEqual(on.range.packet,baseState.range.packet)
    assert.ok(await page.locator('#review').isDisabled())
    const {state:gust}=await frame(3000)
    const p=gust.range.packet
    assert.equal(~~(p.checks&8),0)
    assert.ok(p.eastWind<-12&&p.flashes>0)
    assert.equal(await page.locator('#inbound dd b').first().textContent(),p.wind.toFixed(2))
    assert.match(await page.locator('#instruction').textContent(),/flash/)
    assert.equal(gust.met,on.met)
    await shot('gust')
    await key('b','openRoom')
    await page.locator('#controlHall:not([hidden])').waitFor()
    await page.locator('#roomPlace').selectOption('weather')
    const {state,room}=await frame(3000)
    assert.equal(room.view,'weather')
    assert.equal(room.weatherVeto,true)
    assert.equal(room.flashes,state.range.packet.flashes)
    assert.ok(room.flashes>p.flashes)
    assert.equal(room.wind,state.range.packet.wind)
    await shot('seat')
    await key('b','openRoom')
    if(!touch){
      for(let i=0;i<5;i++)await key('z')
      assert.match(await page.locator('#channel').textContent(),/Cloud/)
      await key('f')
      const frozen=await page.locator('#graphValue').textContent()
      await frame(125)
      assert.equal(await page.locator('#graphValue').textContent(),frozen)
      await shot('trace')
      await key('f')
    }
    const clear=await frame(11000)
    assert.ok(clear.state.range.canReviewWeather)
    assert.ok(await page.locator('#review').isEnabled())
    assert.equal(clear.state.arm,on.arm)
    assert.equal(clear.state.met,on.met)
    await shot('clear')
    await key('r','review')
    await key('d','toOther')
    assert.ok(await page.locator('#deskHold').isDisabled())
    await key('p','poll')
    assert.ok((await frame(51)).state.range.cleared)
    await key('h','deskHold')
    assert.equal((await frame(800)).state.phase,'ascent')
    await duty()
    assert.ok(await page.locator('#squall').isHidden())
    assert.deepEqual(errors,[])
    console.log(tag,'weather, held arms, delayed profiles, lightning clock, review and resumed ascent passed')
    await page.close()
  }
} finally {await browser.close()}
