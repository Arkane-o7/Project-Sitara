// Verify range tracking and flag readback through the operator controls and room monitors.
import {openBrowser} from './browser.mjs'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'

const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/verify/dynamics-station'
const browser=await openBrowser()
await mkdir(out,{recursive:true})
try {
  for(const [tag,w,h,touch] of [['gpu',1280,720,false],['gl',1024,576,false],['phone',393,852,true],
      ['side',844,390,true],['small',320,640,true],['short',568,320,true],['compact',320,568,true]]){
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
      if(!touch)return key('g')
      await page.locator('#job').selectOption('10')
      return frame()
    }
    const shot=async name=>{
      const clipped=await page.evaluate(()=>{
        const root=document.querySelector('#desk')
        return Array.from(root.querySelectorAll('button,select,#instruction,#inbound>div,#votes>div,#scopeInfo,#mapStatus')).filter(e=>{
          if(!e.offsetWidth)return false
          const q=e.getBoundingClientRect()
          const action=['flagPath','bias','readPath','trackPage'].includes(e.id)
          return e.scrollWidth>e.clientWidth+2||e.scrollHeight>e.clientHeight+3||q.x<-.5||q.right>innerWidth+.5||
            (action&&(q.y<-.5||q.bottom>innerHeight+.5))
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
    assert.equal(await page.locator('select#job option[value="10"]').count(),1,'tracking role')
    const {state:f}=await duty()
    assert.equal(f.role,10)
    assert.equal(f.range.tracking.sample,null)
    assert.ok(await page.locator('#trackField').isDisabled())
    await shot('standby')
    await key('i','bias')
    assert.ok(await page.locator('#bias').isHidden())
    assert.ok(Math.abs((await frame()).state.pitchFaultDeg-2)<1e-12)
    await key('d','toOther')
    await key('p','poll')
    assert.ok((await frame(53)).state.range.cleared)
    await key('Enter','authorize')
    await duty()
    const {state:after}=await frame(3400)
    const q=after.range.tracking
    assert.ok(q.fresh&&q.canFlag&&q.sample.offset.distance>q.limit)
    assert.equal(q.sample.tick,after.range.packet.tick)
    assert.match(await page.locator('#scopeInfo').textContent(),/Thrust/)
    assert.match(await page.locator('#channel').textContent(),/Radial/)
    assert.equal(await page.locator('#inbound dd b').first().textContent(),(q.sample.altitude/1000).toFixed(3))
    assert.ok(await page.locator('#flagPath').isEnabled())
    assert.equal(await page.locator('#groundScope').getAttribute('data-fix'),q.sample.tick)
    await shot('bias')
    const extent=await page.locator('#groundScope').boundingBox()
    const info=await page.locator('#scopeInfo').boundingBox()
    assert.ok(extent.height>=88&&extent.height>3*info.height,tag+' map only '+extent.height+' px high')
    if(!touch) {
      await key('f')
      const v=await page.locator('#graphValue').textContent()
      await frame(27)
      assert.equal(await page.locator('#graphValue').textContent(),v)
      await key('z')
      assert.match(await page.locator('#channel').textContent(),/Transverse/)
      await key('f')
    }
    const {state:flagged}=await key('n','flagPath')
    assert.equal(flagged.range.tracking.flag.tick,flagged.range.tracking.sample.tick)
    await key('d','toOther')
    assert.ok(await page.locator('#readPath').isEnabled())
    await shot('report')
    // Returning to optics must present the current view on the first draw.
    // A callback which resizes after that draw can discard the canvas.
    const crop=await page.locator('#feed').boundingBox()
    const optic=async name=>page.screenshot({clip:crop,path:out+'/'+tag+'-camera-'+name+'.png'})
    const before=await optic('direct')
    await frame()
    const steady=await optic('steady')
    assert.ok(before.equals(steady),tag+' first camera view differs from the next identical tick')
    assert.ok((await key('r','readPath')).state.range.tracking.flag.ack)
    await duty()
    await frame(700)
    await page.locator('#trackField').selectOption('1')
    const {state:switched}=await frame()
    assert.equal(switched.range.tracking.body,1)
    assert.equal(switched.range.tracking.plot.length,1)
    const {state:stage}=await frame(300)
    const a=stage.range.tracking
    assert.equal(a.forecast,'coast')
    assert.equal(Number(a.projection.tick)-Number(a.sample.tick),600)
    assert.match(await page.locator('#scopeInfo').textContent(),/30 s/)
    await shot('stage')
    await key('v','trackPage')
    assert.match(await page.locator('#inbound dt').first().textContent(),/Perigee/)
    await shot('conic')
    await key('b','openRoom')
    await page.locator('#controlHall:not([hidden])').waitFor()
    await page.locator('#roomPlace').selectOption('dynamics')
    const {state,room}=await frame(125)
    assert.equal(room.view,'dynamics')
    assert.equal(room.trackTick,state.range.tracking.sample.tick)
    assert.equal(room.distance,state.range.tracking.sample.offset.distance)
    assert.equal(room.body,1)
    await shot('seat')
    await key('b','openRoom')
    if(!touch){
      assert.equal((await key('q')).state.range.tracking.body,2)
      assert.equal((await key('a')).state.range.tracking.body,0)
    }else{
      await page.locator('#trackField').selectOption('0')
      await frame()
    }
    const {state:lost}=await frame(12300)
    assert.ok(!lost.range.tracking.fresh)
    assert.equal(lost.range.tracking.sample.tick,lost.range.packet.tick)
    assert.equal(lost.range.tracking.projection,null)
    assert.ok(await page.locator('#flagPath').isDisabled())
    assert.match(await page.locator('#quality').textContent(),/Stale/)
    await shot('loss')
    assert.deepEqual(errors,[])
    console.log(tag,'tracking, bias, director readback, delayed HS.1, forecast, orbit, room and loss passed')
    await page.close()
  }
} finally {await browser.close()}
