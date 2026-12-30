// Change the clock on a live orbit through the player's map controls.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {checkLayout} from './pilot-layout.mjs'
import {openBrowser} from './browser.mjs'
const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/verify/coast'
const cases={gl:[1280,720],gpu:[1440,900],mid:[820,580],phone:[393,852],small:[320,568],side:[667,375],short:[568,320]}
const browser=await openBrowser()
try{
  await mkdir(out,{recursive:true})
  for(const tag of process.env.ONLY?.split(',')??Object.keys(cases)){
    const [width,height]=cases[tag],touch=width<900
    const page=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch})
    const errors=[]
    const node=id=>page.locator('#'+id)
    const read=(ms=0)=>page.evaluate(async n=>{
      await window.advanceTime(n)
      return JSON.parse(window.render_game_to_text())
    },ms)
    const tap=async id=>{await node(id)[touch?'tap':'click']();return read()}
    const key=async k=>{await page.keyboard.press(k);return read()}
    const act=(id,k)=>touch?tap(id):key(k)
    const shot=async name=>{
      const r=await read()
      await page.screenshot({path:out+'/'+tag+'-'+name+'.png'})
      await checkLayout(page,tag+' '+name)
      const hidden=await page.evaluate(()=>[...document.querySelectorAll('#coastPane button,#coastPane small,#mapCoast,#mapPlan')]
        .filter(b=>b.clientWidth&&(b.scrollWidth>b.clientWidth+1||b.scrollHeight>b.clientHeight+1||
          !b.contains(document.elementFromPoint(b.getBoundingClientRect().x+b.clientWidth/2,b.getBoundingClientRect().y+b.clientHeight/2))))
        .map(b=>b.id||b.textContent))
      assert.deepEqual(hidden,[])
      assert.deepEqual(errors,[])
      return r
    }
    page.setDefaultTimeout(10000)
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
    try{
      await page.goto(base+'/flight.html?practice=orbit&manual&probe&mute'+(tag==='gpu'?'':'&backend=gl&quality=low'))
      await node('phaseFly').waitFor()
      await node('phaseFly')[touch?'tap':'click']()
      await page.waitForFunction(()=>!document.querySelector('#phasePicker').open&&document.querySelector('#loading').hidden)
      await read()
      if(touch)await page.selectOption('#camera','map')
      else await key('4')
      const map=await shot('map')
      assert.equal(map.mode,'map')
      assert.ok(await node('mapCoast').isVisible(),'No coast control on the orbital globe')
      await act('mapCoast','j')
      const now=await shot('choose')
      assert.ok(await node('coastPane').isVisible())
      assert.equal(now.state.requested,1)
      assert.deepEqual(now.map.plan.marks.map(m=>m.kind),['north','low','south','high'])
      assert.equal(await node('coastNorth').getAttribute('aria-pressed'),'true')
      await act('coastLow','d')
      assert.equal(await node('coastLow').getAttribute('aria-pressed'),'true')
      await act('coastAt','s')
      const planned=await shot('low')
      assert.equal(await node('coastAt').getAttribute('aria-pressed'),'true')
      assert.deepEqual(now.state,planned.state)
      const stop=Number(planned.state.tick)+Math.floor(planned.map.plan.marks[1].offset*20)
      const warp=await act('coastExecute','Enter')
      assert.equal(warp.state.coastEnd,String(stop))
      assert.equal(warp.state.rate,1000)
      const part=await read(10000)
      assert.ok(Number(part.state.tick)>Number(warp.state.tick)&&Number(part.state.tick)<stop)
      await shot('running')
      await act('coastBack','j')
      const closed=await shot('closed')
      assert.equal(await node('coastPane').isVisible(),false)
      assert.equal(closed.state.coastEnd,String(stop))
      for(const field of ['cx','cy','radius'])
        assert.equal(closed.map[field],map.map[field],tag+' restore globe '+field)
      const seconds=Math.round((stop-Number(closed.state.tick))/20)
      assert.equal((await node('mapCoast').innerText()).split('\n').at(-1),
        '1× in '+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0'))
      await act('mapCoast','j')
      const stopped=await act('coastExecute','Enter')
      assert.equal(stopped.state.coastEnd,undefined)
      assert.equal(stopped.state.rate,1)
      if(!touch){
        await key('a')
        assert.equal(await node('coastHigh').getAttribute('aria-pressed'),'true','Back from no selection starts at the last point')
      }
      await act('coastNorth','d')
      await act('coastEarly','w')
      const again=await read()
      const north=again.map.plan.marks.find(m=>m.kind==='north')
      const end=Number(again.state.tick)+Math.floor(north.offset*20)-4800
      const on=await act('coastExecute','Enter')
      assert.equal(on.state.coastEnd,String(end))
      await read((end-Number(on.state.tick))*50)
      const reached=await shot('reached')
      assert.equal(reached.state.tick,String(end))
      assert.equal(reached.state.rate,1)
      assert.equal(reached.state.coastEnd,undefined)
      assert.ok(Math.abs(reached.map.plan.marks[0].offset-240)<.051)
      assert.equal(await node('coastNorth').locator('b').innerText(),'+4:00')
      assert.match(await node('coastHint').innerText(),/^4:00/)
      assert.ok(await node('coastBurn').isVisible())
      await act('coastBurn','v')
      assert.equal(await node('coastPane').isVisible(),false)
      await act('arcTilt','q')
      const intent=await read()
      assert.ok(intent.map.manoeuvre.plane.tilt>0)
      assert.equal(intent.state.tick,String(end))
      await act('arcBack','Escape')
      await act('mapCoast','j')
      if(tag==='gl'||tag==='gpu'){
        const target=tag==='gl'?'south':'high'
        await tap(target==='south'?'coastSouth':'coastHigh')
        const selection=await tap('coastAt')
        const exact=selection.map.plan.marks.find(m=>m.kind===target)
        const ticks=Math.floor(exact.offset*20)
        await key('Enter')
        const close=await read((ticks-1)*50)
        assert.equal(close.state.coastEnd,String(end+ticks))
        const done=await read(50)
        assert.equal(await node('coastStatus').innerText(),'At point')
        assert.equal(done.state.tick,String(end+ticks))
        assert.equal(done.state.rate,1)
        assert.ok(Math.hypot(...done.state.r.map((x,i)=>x-exact.r[i]))<400)
        await shot('at-'+target)
      }
      await act('coastBack','Escape')
      assert.equal(await node('coastPane').isVisible(),false)
      assert.deepEqual(errors,[])
      await writeFile(out+'/'+tag+'.json',JSON.stringify({plan:planned.map.plan.marks,stop,end,events:reached.events}))
      console.log(tag,now.backend,'cancel',part.state.tick,'arrival',end,'remaining',reached.map.plan.marks[0].offset)
    }catch(e){
      await page.screenshot({path:out+'/'+tag+'-failure.png'})
      console.log(tag,errors)
      throw e
    }finally{await page.close()}
  }
}finally{await browser.close()}
