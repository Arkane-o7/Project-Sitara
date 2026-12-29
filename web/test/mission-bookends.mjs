// Film working hardware and the crew from ordinary rehearsal starts.
// Match both cameras and simulation time to a prior extraction when supplied.
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'
import {checkQuiet,recorder} from './motion-capture.mjs'

const base=process.env.BASE??'http://127.0.0.1:4356'
const out=process.env.ART??'../artifacts/mission-bookends'
const prior=process.env.MATCH?JSON.parse(await readFile(process.env.MATCH,'utf8')):null
await mkdir(out,{recursive:true})
const browser=await openBrowser()
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[],samples=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error'||/shader error|validation error/i.test(m.text()))errors.push(m.text())})
  const open=async()=>{
    await page.goto(base+'/flight.html?manual&probe&mute&quality=high')
    await page.waitForFunction(()=>window.render_game_to_text&&document.querySelector('#loading').hidden)
  }
  const step=(ticks=0)=>page.evaluate(async n=>{
    await window.advanceTime(50*n)
    const {backend,state,mode,eye,resolution}=JSON.parse(window.render_game_to_text())
    return {tick:+state.tick,mode,eye,backend,resolution,position:state.r,
      progress:state.yard?.fraction,received:state.recovery?.egress?.received,suit:state.prep?.crew[0]?.step}
  },ticks)
  const key=async k=>{await page.keyboard.press(k);return step()}
  const movie=recorder(page,out+'/Crew')
  async function record(name,count){
    assert.equal(await page.locator('#hud').isVisible(),false)
    const first=await step()
    console.log(name,first.tick,first.mode,first.progress,first.suit,first.received)
    for(let i=0;i<count;i++){
      if(i%20===0)checkQuiet()
      const pose=i?await step(1):first
      assert.equal(pose.backend,'WebGPU')
      assert.deepEqual(pose.resolution,[1280,720])
      assert.equal(pose.tick,first.tick+i)
      assert.deepEqual(errors,[])
      const sample=JSON.parse(JSON.stringify({name,...pose}))
      if(prior)assert.deepEqual(sample,prior[samples.length])
      samples.push(sample)
      if(i===count/2)await page.screenshot({path:out+'/'+name+'.jpg',quality:95})
      await movie.frame()
    }
  }
  try{
    await open()
    await key('a')
    await page.locator('#phasePicker').waitFor({state:'visible'})
    await key('1');await key('Enter')
    await key('Enter');await key('Enter')
    await key('u')
    const moving=await step(2640)
    assert.ok(moving.progress>0&&moving.progress<1,JSON.stringify(moving))
    await record('assembly',60)
    await open()
    await page.click('#begin')
    await page.waitForSelector('#suitUp')
    await key('a');await key('d');await key('u')
    await step(378)
    await record('gloves',60)
    await open()
    for(const id of ['#chooseStart','#phaseList button:nth-child(7)','#phaseFly'])await page.click(id)
    const done=await step()
    assert.equal(done.received,7)
    if(await page.locator('#returnPanel').isVisible())await key('n')
    // The completed flight is terminal. Rewind the last three seconds
    // of the actual recorded handover using the player's timeline.
    await key('F8')
    await page.locator('#timeline').waitFor()
    const start=done.tick-59
    await page.fill('#playhead',String(start))
    const cue=await step()
    assert.equal(cue.tick,start,JSON.stringify(cue))
    await page.selectOption('#replayRate','1')
    await page.click('#pause')
    await step()
    await page.focus('body > canvas')
    await key('u')
    await page.evaluate(()=>window.sitaraSurvey(14))
    await record('recovery',60)
    assert.equal(samples.at(-1).received,7)
  }finally{await movie.close()}
  assert.equal(samples.length,180)
  if(prior)assert.equal(samples.length,prior.length)
  await movie.publish(samples.length)
  await writeFile(out+'/samples.json',JSON.stringify(samples))
}finally{await browser.close()}
