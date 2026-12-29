// A pilot's first flight. Drive the real worker with ordinary UI gestures.
import {openBrowser} from './browser.mjs'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'

const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/verify/fly'
await mkdir(out,{recursive:true})
const browser=await openBrowser()
try{
  for(const [tag,w,h] of [['gl',1280,720],['gpu',1440,900],['phone',393,852],['small',320,568],['side',667,375]]){
    if(process.env.ONLY&&!process.env.ONLY.split(',').includes(tag))continue
    const compact=w<820
    const page=await browser.newPage({viewport:{width:w,height:h},hasTouch:compact,reducedMotion:'reduce'})
    const errors=[],samples=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
    const url=base+'/flight.html?manual&mute&probe'+(tag==='gpu'?'':'&backend=gl&quality=low')
    const frame=async(ms=0)=>page.evaluate(async ms=>{
      await window.advanceTime(ms)
      return JSON.parse(window.render_game_to_text())
    },ms)
    const ready=()=>page.waitForFunction(()=>window.advanceTime&&document.querySelector('#loading').hidden)
    const shot=async id=>{
      const {backend,mode,state}=await frame()
      const {tick,met,r,phase,authority,pilot,thrust}=state
      samples.push({id,backend,mode,tick,met,r,phase,authority,pilot,thrust})
      await page.screenshot({path:out+'/'+tag+'-'+id+'.png'})
      return state
    }
    const press=async(key)=>{await page.keyboard.press(key);return (await frame()).state}
    const click=async s=>{await page.locator('#'+s)[compact?'tap':'click']({timeout:3500});return (await frame()).state}
    await page.goto(url)
    await ready()
    await shot('title')
    assert.equal(await page.locator('#fly').count(),1,'Fly from title')
    const start=await click('fly')
    assert.equal(start.met,-5)
    assert.equal(start.authority,1)
    assert.equal(start.phase,'countdown')
    await shot('count')
    assert((await press('h')).hold)
    assert.equal((await frame(1000)).state.met,-5)
    assert(!(await press('h')).hold)
    await frame(6500)
    const lit=await shot('lit')
    assert(lit.thrust>0&&lit.firing===3)
    await frame(18500)
    const {state:before}=await frame()
    assert.equal(before.met,20)
    await page.keyboard.down('w')
    await page.keyboard.down('a')
    await page.keyboard.down('e')
    const held=(await frame(3000)).state
    assert.deepEqual(held.pilot.stick,[1,-1,1])
    assert(held.pilot.actualYaw<-.5&&held.omega[2]>.01)
    await shot('steer')
    for(const key of ['w','a','e'])await page.keyboard.up(key)
    assert.deepEqual((await frame()).state.pilot.stick,[0,0,0])
    const direct=await press('r')
    assert.equal(direct.authority,2)
    await page.keyboard.down('s')
    await frame(1000)
    await page.evaluate(()=>window.dispatchEvent(new Event('blur')))
    await page.keyboard.up('s')
    const released=(await frame()).state
    assert.deepEqual(released.pilot.stick,[0,0,0])
    assert(Math.abs(released.pilot.pitch-direct.pilot.pitch-3)<.001)
    assert.equal((await press('r')).authority,0)
    assert.equal((await press('r')).authority,1)
    await frame(16000)
    const path=await shot('rise')
    assert.equal(path.met,40)
    await press('4')
    assert.equal((await frame()).mode,'map')
    await shot('map')
    await press('4')
    assert((await click('stageMode')).pilot.manualStages)
    await frame(96000)
    assert.equal((await shot('stage')).pilot.ready,'boosters')
    assert.equal((await click('stageNow')).attached&3,0)
    await frame(2000)
    await shot('split')
    assert(!(await press('v')).pilot.manualStages)
    await page.goto(url+'&fly=1')
    await ready()
    assert.equal((await frame()).state.met,-5)
    const second=(await frame(45000)).state
    const split=Math.hypot(...path.r.map((x,i)=>x-second.r[i]))
    assert(split>10)
    assert.deepEqual(errors,[])
    await writeFile(out+'/'+tag+'.json',JSON.stringify(samples))
    console.log(tag,samples[1].backend,'pilot input, hold, steering, blur, staging, map and fresh start. Split at T+40',split)
    await page.close()
  }
}finally{await browser.close()}
