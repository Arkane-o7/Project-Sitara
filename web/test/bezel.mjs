// Physical soft keys, exercised through the same UI as a flying player.
import assert from 'node:assert/strict'
import {openBrowser} from './browser.mjs'
import {tracePipelines} from './pipeline-cost.mjs'
import {mkdir,writeFile} from 'node:fs/promises'

const base=process.env.BASE??'http://127.0.0.1:4185'
const dir=process.env.ART??'../artifacts/bezel'
await mkdir(dir,{recursive:true})
const browser=await openBrowser()
try{
  for(const [tag,width,height,query] of [['gl',1280,720,'&backend=gl&quality=low'],['gpu',1440,900,''],['touch',393,852,'&quality=low']]){
    if(process.env.ONLY&&!process.env.ONLY.split(',').includes(tag))continue
    const touch=tag==='touch'
    const page=await browser.newPage({viewport:{width,height},hasTouch:touch})
    const errors=[],log=[]
    const trace=!!process.env.TRACE
    page.setDefaultTimeout(trace?45000:8000)
    if(trace)await tracePipelines(page)
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    const step=(ms=0)=>page.evaluate(async ms=>{
      await window.advanceTime(ms)
      return JSON.parse(window.render_game_to_text())
    },ms)
    const key=async k=>{await page.keyboard.press(k);return (await step()).state}
    const press=async selector=>{
      const begin=performance.now()
      if(trace)await page.evaluate(()=>window.takeCosts())
      if(touch)await page.tap(selector)
      else await page.click(selector)
      const hit=performance.now()
      const {state}=await step()
      if(trace){
        const trace=await page.evaluate(async()=>{
          const t=performance.now()
          await new Promise(requestAnimationFrame)
          return {...window.takeCosts(),frame:Math.round(performance.now()-t)}
        })
        console.log(tag,selector,'input',Math.round(hit-begin),'draw',Math.round(performance.now()-hit),JSON.stringify(trace))
      }
      return state
    }
    const target=order=>'#bezel button[data-order="'+order+'"]'
    const enabled=async()=>page.locator('#bezel button:visible').evaluateAll(bs=>bs.map(b=>b.dataset.order))
    const button=async order=>{
      assert.ok((await enabled()).includes(order),'Missing '+order+' at '+JSON.stringify(await enabled()))
      return press(target(order))
    }
    async function shot(name){
      const {state:f,mode,backend}=await step()
      const keys=await page.locator('#bezel button:visible').evaluateAll(bs=>bs.map(b=>{
        const {x,y,width,height}=b.getBoundingClientRect()
        const hit=[4,height/2,height-4].every(v=>[4,width/2,width-4].every(u=>b.contains(document.elementFromPoint(x+u,y+v))))
        return {order:b.dataset.order,label:b.getAttribute('aria-label'),x,y,width,height,hit}
      }))
      await page.screenshot({path:dir+'/'+tag+'-'+name+'.jpg',type:'jpeg',quality:87})
      for(const b of keys){
        assert.ok(b.label&&b.width>=44&&b.height>=44&&b.hit,JSON.stringify({name,tag,b}))
        assert.ok(b.x>=0&&b.y>=0&&b.x+b.width<=width&&b.y+b.height<=height)
      }
      log.push({name,backend,mode,keys,tick:f.tick,met:f.met,seat:f.crew,restraints:f.access.restraints,sealed:f.access.sealed,
        ready:f.checked,hold:f.hold,phase:f.phase,authority:f.authority,staging:f.pilot?.manualStages})
      return f
    }
    await page.goto(base+'/flight.html?manual&arm=1&probe&mute'+query)
    await page.locator('#begin').click({timeout:30000})
    await page.waitForSelector('#forward')
    await page.keyboard.down('w')
    await step(2450)
    await page.keyboard.up('w')
    await key('o')
    await step(4000)
    await key('f')
    assert.deepEqual(await enabled(),[],'no activation during ingress')
    await step(2000)
    const seat=await shot('seated')
    assert.equal(seat.access.restraints,2)
    assert.ok((await enabled()).includes('fasten'),'No active restraint key on model')
    const beltPage=page.locator(target('fasten'))
    const rect=await beltPage.boundingBox()
    await page.mouse.move(rect.x+31,rect.y+22)
    await page.mouse.down()
    await page.mouse.move(rect.x+65,rect.y+22)
    await page.mouse.move(rect.x+31,rect.y+22)
    await page.mouse.up()
    assert.equal((await step()).state.access.restraints,2,'drag returning to a key')
    for(const k of ['t','u','Space']){
      await key(k)
      assert.deepEqual(await enabled(),[],k)
      await key(k)
      assert.ok((await enabled()).includes('fasten'),k)
    }
    await key('F2')
    await page.locator('#photoMode').waitFor()
    assert.deepEqual(await enabled(),[])
    await press('#photoBack')
    if(tag==='gpu'){
      await beltPage.focus()
      assert.equal((await key('Enter')).access.restraints,3)
    }else assert.equal((await button('fasten')).access.restraints,3)
    assert.equal((await button('seal')).access.door,-1)
    await step(4000)
    assert.equal((await shot('ready')).access.restraints,7)
    await press('#changeSeat')
    assert.equal((await button('ready')).checked,true)
    assert.equal((await button('count')).phase,'countdown')
    await step(12000)
    const held=await button('hold')
    assert.ok(held.hold)
    await press('#changeSeat')
    await step(3000)
    const same=await shot('hold')
    assert.equal(same.crew,3)
    assert.equal(same.met,held.met)
    await press('#missionControl')
    assert.equal(await page.locator('#countState').textContent(),'Count held')
    assert.equal((await step()).state.range.packet.belts,7)
    assert.deepEqual(await enabled(),[])
    await press('#toCrew')
    assert.equal((await button('release')).hold,false)
    const duty=async role=>{
      await page.selectOption('#job',String(role))
      assert.equal((await step()).state.role,role)
    }
    await press('#missionControl')
    await duty(8)
    const stop=await press('#veto')
    assert.ok(stop.hold&&stop.range.crewVeto)
    await press('#toCrew')
    await shot('check')
    assert.deepEqual(await enabled(),['checkCabin'])
    assert.equal((await button('checkCabin')).range.needsReply,false)
    assert.deepEqual(await enabled(),[],'release must remain at the desk')
    await press('#missionControl')
    await duty(8)
    assert.ok(await page.locator('#review').isDisabled())
    await step(1100)
    await press('#review')
    await duty(2)
    await press('#poll')
    assert.ok((await step(2700)).state.range.cleared)
    assert.equal((await press('#deskHold')).hold,false)
    await press('#toCrew')
    const flying=(await step(50000)).state
    assert.equal(flying.phase,'ascent')
    assert.equal(flying.authority,0)
    assert.equal((await button('authority')).authority,1)
    assert.equal((await button('authority')).authority,2)
    assert.equal((await button('authority')).authority,0)
    await button('authority')
    assert.ok((await button('stageMode')).pilot.manualStages)
    assert.ok(!(await enabled()).includes('stageNow'))
    const pilot=await shot('pilot')
    await page.keyboard.down('w')
    assert.ok((await step(250)).state.pilot.stick[0]>0)
    await page.keyboard.up('w')
    const neutral=(await step()).state
    assert.deepEqual(neutral.pilot.stick,[0,0,0])
    await step((Number(pilot.releaseTick)+2720-Number(neutral.tick))*50)
    assert.equal((await shot('stage')).pilot.ready,'boosters')
    if(touch){
      for(const [w,h] of [[360,740],[393,852]]){
        await page.setViewportSize({width:w,height:h})
        await step()
        await page.evaluate(()=>new Promise(requestAnimationFrame))
        await shot('flight-'+w)
      }
    }
    assert.equal((await button('stageNow')).attached&3,0)
    assert.ok(!(await enabled()).includes('stageNow'))
    await writeFile(dir+'/'+tag+'.json',JSON.stringify(log,null,2))
    assert.deepEqual(errors,[])
    console.log(tag,log.map(o=>o.name+' '+o.keys.map(k=>k.order).join('/')).join(', '))
    await page.close()
  }
}finally{await browser.close()}
