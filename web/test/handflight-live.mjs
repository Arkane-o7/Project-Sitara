// Real clock. No advanceTime, no manual flag, no injected flight commands.
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'

const base=process.env.BASE??'http://127.0.0.1:4185'
const dir=process.env.ART??'../artifacts/handflight-live'
await mkdir(dir,{recursive:true})
const browser=await openBrowser()
try{
  for(const tag of process.env.ONLY?.split(',')??['gl','gpu']){
    const page=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'})
    const errors=[]
    page.on('pageerror',e=>errors.push(String(e.stack)))
    page.on('console',m=>{if(m.type()==='error'||/shader error|validation error/i.test(m.text()))errors.push(m.text())})
    const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
    const key=k=>page.keyboard.press(k)
    const shot=id=>page.screenshot({path:dir+'/'+tag+'-'+id+'.png'})
    const wait=fn=>page.waitForFunction(fn,null,{timeout:15000})
    try{
      await page.goto(base+'/hangar.html?probe&mute&backend='+(tag==='gl'?'gl&quality=low':'gpu&quality=high'))
      await page.click('#handLaunch')
      await wait(()=>JSON.parse(window.render_game_to_text()).playing)
      assert.ok((await read()).paused)
      await key('Space')
      await wait(()=>JSON.parse(window.render_game_to_text()).state.time>1.5)
      await page.keyboard.down('q')
      await wait(()=>JSON.parse(window.render_game_to_text()).state.roll< -2)
      await shot('roll')
      await page.keyboard.up('q')
      await wait(()=>JSON.parse(window.render_game_to_text()).state.bank===0)
      await key('3')
      await wait(()=>JSON.parse(window.render_game_to_text()).state.time>=50)
      await key('Space')
      await wait(()=>JSON.parse(window.render_game_to_text()).paused)
      await key('1')
      let turns=0,drops=0
      for(let i=0;i<70;i++){
        const s=(await read()).state
        assert.ok(s.phase==='flying'&&!s.assisted&&!s.automatic&&s.lever===100)
        if(s.periapsis>=150000&&s.period>0)break
        if(s.solids&&!s.solidFuel||!s.solids&&!s.fuel[s.active]){
          await key('Enter')
          await page.waitForFunction(m=>JSON.parse(window.render_game_to_text()).state.mass<m,s.mass)
          await shot('stage'+(++drops))
          continue
        }
        const delta=Math.round((s.cue-s.target)/3)
        for(let k=0;k<Math.abs(delta);k++){
          await key(delta<0?'w':'s')
          turns++
        }
        if(delta)await page.waitForFunction(a=>JSON.parse(window.render_game_to_text()).state.target===a,s.target+3*delta)
        await key('c')
        await page.waitForFunction(t=>JSON.parse(window.render_game_to_text()).state.tick>t,s.tick)
        if(i===5)await shot('turn')
      }
      const orbit=await read()
      assert.ok(orbit.paused&&orbit.state.periapsis>=150000&&orbit.state.period>0&&orbit.won)
      assert.equal(drops,2)
      assert.ok(turns>20)
      await key('x')
      await wait(()=>JSON.parse(window.render_game_to_text()).state.lever===0)
      await key('4')
      await shot('orbit')
      await key('Space')
      await page.waitForFunction(t=>JSON.parse(window.render_game_to_text()).state.tick>=t+20,orbit.state.tick)
      await key('Space')
      await wait(()=>JSON.parse(window.render_game_to_text()).paused)
      const end=(await read()).state
      assert.deepEqual(end.fuel,orbit.state.fuel)
      await page.reload()
      await page.click('#blueprints')
      await page.getByRole('button',{name:'Resume',exact:true}).click()
      await wait(()=>JSON.parse(window.render_game_to_text()).playing)
      const resumed=await read()
      assert.ok(resumed.paused)
      assert.deepEqual(resumed.state,end)
      assert.deepEqual(errors,[])
      console.log(tag,turns,'W/S taps, Q rolled, two releases, orbit at',orbit.state.tick,end.periapsis,end.apoapsis,'cut, coast, restore')
    }catch(e){
      console.log(errors)
      await shot('failure')
      throw e
    }finally{await page.close()}
  }
}finally{await browser.close()}
