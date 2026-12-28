// Exercise the actual cockpit, tablet and operator displays on delayed packets.
import {openBrowser} from './browser.mjs'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'

const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/verify/crew-station'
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
      if(!touch)return key('c')
      await page.locator('#job').selectOption('8')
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
    assert.equal(await page.locator('select#job option[value="8"]').count(),1,'crew systems station selector missing')
    const {state:f}=await duty()
    assert.equal(f.role,8)
    const p=f.range.packet
    assert.equal(p.belts,7)
    assert.equal((await page.locator('#inbound dd b').first().textContent()),(p.airPa/1000).toFixed(3))
    assert.match(await page.locator('#channel').textContent(),/Cabin pressure/)
    await shot('live')
    await key('b','openRoom')
    await page.locator('#controlHall:not([hidden])').waitFor()
    await page.locator('#roomPlace').selectOption('cabin')
    const {room,state}=await frame(11)
    assert.equal(room.view,'cabin')
    assert.equal(room.airPa,state.range.packet.airPa)
    assert.equal(room.alarms,state.range.packet.alarms)
    await shot('seat')
    const {state:hold,room:monitor}=await key('n','veto')
    assert.ok(hold.range.crewVeto&&monitor.crewVeto&&!monitor.veto&&!hold.range.veto)
    assert.ok(await page.locator('#review').isDisabled())
    await shot('no')
    await key('k','toCrew')
    assert.match(await page.locator('#primary').textContent(),/Send check/)
    const check=await key('Enter','primary')
    assert.ok(!check.state.range.needsReply)
    await key('k','missionControl')
    await duty()
    assert.ok(await page.locator('#review').isDisabled())
    await frame(22)
    assert.ok(await page.locator('#review').isEnabled())
    await shot('reply')
    await key('r','review')
    await key('d','toOther')
    await key('p','poll')
    assert.ok((await frame(53)).state.range.cleared)
    await key('Enter','authorize')
    await frame(400)
    await duty()
    assert.ok((await key('n','veto')).state.hold)
    await key('k','toCrew')
    await key('Enter','primary')
    await key('k','missionControl')
    await frame(22)
    await duty()
    await key('r','review')
    await key('d','toOther')
    await key('p','poll')
    await frame(54)
    await key('h','deskHold')
    const launched=(await frame(1100)).state
    assert.equal(launched.phase,'ascent')
    await duty()
    if(!touch){
      for(let i=0;i<6;i++)await key('z')
      await key('f')
      const frozen=await page.locator('#graphValue').textContent()
      await frame(60)
      assert.equal(await page.locator('#graphValue').textContent(),frozen)
      await key('f')
      await key('b')
      await page.locator('#controlHall:not([hidden])').waitFor()
      const second=await frame(22)
      assert.equal(second.room.view,'gallery')
      await key('e')
      await key('c')
      assert.equal((await frame(3)).room.view,'cabin')
      await shot('launch')
      const outOfView=await frame(24500)
      assert.ok(outOfView.room.stale)
      const held=outOfView.room.airPa
      assert.equal((await frame(500)).room.airPa,held)
      await shot('stale')
    }
    assert.deepEqual(errors,[])
    console.log(tag,'cabin check, two vetoes, packet delay, review, poll and ascent passed')
    await page.close()
  }
} finally {await browser.close()}
