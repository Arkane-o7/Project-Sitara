// Check new sessions, a live movement recording and a saved lift ride in
// isolated browser profiles. Input tapes come from the real native pilot.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdir} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'

const out=process.env.ART??'../artifacts/verify/walking'
const base=process.env.BASE??'http://127.0.0.1:4179'
const pilot=process.env.PILOT??'../build/native/pilot'
await mkdir(out,{recursive:true})
function record(lines,first='cmd 0 1 1 5 14 0'){
  const data=execFileSync(pilot,{input:[first,...lines,'save',''].join('\n'),encoding:'utf8'})
  return data.trim().split('\n').map(line=>{
    const reply=JSON.parse(line)
    assert.equal(reply.result,0,reply.message)
    return reply
  }).at(-1)
}
const deck=record(['advance 50 0'])
const arm=record(['advance 121 0','cmd 121 2 1 5 15 0','advance 601 0'])
assert.equal(arm.state.access.feet[2],37.53)
const field=record(['cmd 0 2 3 5 15 0','cmd 0 3 3 5 14 180','advance 26 0'],'cmd 0 1 1 5 50 4')
const browser=await openBrowser()
try {
  for(const [label,source,query] of [['deck',deck,''],['arm',arm,'&backend=gl&quality=low'],['field',field,'&backend=gl&quality=low']]){
    const page=await browser.newPage({viewport:label==='arm'?{width:393,height:852}:{width:1280,height:720},hasTouch:true})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.addInitScript(save=>localStorage.setItem('sitara.rehearsal.1',save),source.save)
    await page.goto(base+'/flight.html?manual=1&mute'+query)
    await page.click('#resume',{timeout:15000})
    await page.locator('#steps').waitFor({state:'visible'})
    const step=ms=>page.evaluate(async ms=>{
      await window.advanceTime(ms)
      return JSON.parse(window.render_game_to_text())
    },ms)
    const loaded=await step(0)
    assert.equal(loaded.mode,'walk')
    assert.equal(loaded.state.access.heading,-1)
    assert.equal(loaded.state.sequence,source.state.sequence+(label==='arm'?0:1))
    assert.deepEqual((await step(1000)).state.access.feet,source.state.access.feet)
    assert.equal(await page.evaluate(()=>localStorage.getItem('sitara.rehearsal.1')),source.save)
    await page.screenshot({path:out+'/'+label+'.png'})
    if(label==='field'){
      assert.equal(loaded.state.field.logged,8)
      assert.equal(loaded.state.field.heading,-1)
      assert.equal(loaded.state.role,3)
      assert.deepEqual((await step(1000)).state.field.feet,source.state.field.feet)
      await page.keyboard.press('c')
      assert.equal((await step(0)).state.role,1)
      await page.click('#primary')
      assert.ok((await step(0)).state.boarded)
    }else if(label==='arm'){
      await page.keyboard.down('w')
      const gate=await step(7700)
      await page.keyboard.up('w')
      assert.equal(gate.state.access.zone,'hatch')
      await page.tap('#primary')
      assert.ok((await step(0)).state.boarded)
    }else{
      await page.keyboard.down('w')
      await step(250)
      await page.keyboard.press('Escape')
      const menu=await step(0)
      assert.equal(menu.state.access.heading,-1)
      await page.keyboard.up('w')
      assert.deepEqual((await step(1000)).state.access.feet,menu.state.access.feet)
      await page.click('#close')
    }
    assert.deepEqual(errors,[])
    console.log(label,loaded.backend,'restored',loaded.state.tick,'with neutral input and original bytes')
    await page.close()
  }
} finally {await browser.close()}
