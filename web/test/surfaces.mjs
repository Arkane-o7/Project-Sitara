// Fixed controls and ticks for matched WebGPU / WebGL 2 material reviews.
// Timings are warm, fixed-state RAF intervals, not live mission throughput.
import {openBrowser} from './browser.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

const out=process.env.ART??'../artifacts/surfaces'
const base=process.env.BASE??'http://127.0.0.1:4173'
await mkdir(out,{recursive:true})
const browser=await openBrowser()
try{
 for(const [tag,query] of [['gpu','&quality=high'],['gl','&quality=low&backend=gl']]){
  if(process.env.ONLY&&process.env.ONLY!==tag)continue
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[],frames={}
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error'||/shader error|validation error|missing vertex attribute/i.test(m.text()))errors.push(m.text())})
  const frame=(ms=0)=>page.evaluate(async ms=>{
    await window.advanceTime(ms)
    return JSON.parse(window.render_game_to_text())
  },ms)
  const key=async(k,n=1)=>{for(let i=0;i<n;i++)await page.keyboard.press(k);return frame()}
  const go=async ms=>{await page.keyboard.down('w');await frame(ms);await page.keyboard.up('w');await frame()}
  async function open(start=0){
    await page.goto(base+'/flight.html?manual&probe&mute'+query+(start===0?'&walk=1':''))
    await page.waitForFunction(()=>window.render_game_to_text&&document.querySelector('#loading').hidden)
    if(!start)await page.click('#begin')
    else {
      await key('p')
      await page.locator('#phaseList button:nth-child('+start+')').click()
      await key('Enter')
    }
    await page.evaluate(()=>document.activeElement.blur())
    assert.equal((await frame()).backend,tag==='gpu'?'WebGPU':'WebGL 2')
  }
  async function shot(name,measure=false){
    const f=await frame()
    const timing=measure?await page.evaluate(async count=>{
      const t=[]
      for(let i=0;i<=count+10;i++){
        const stamp=await new Promise(r=>requestAnimationFrame(r))
        if(i>=10)t.push(stamp)
        await window.advanceTime(0)
      }
      const d=t.slice(1).map((x,i)=>x-t[i]).sort((a,b)=>a-b)
      return {count,median:d[Math.floor(.5*count)],p95:d[Math.ceil(.95*count)-1],max:d.at(-1)}
    },Number(process.env.SAMPLES??45)):null
    const after=await frame()
    assert.equal(after.lighting.bloom,false)
    if(name==='arm'){
      assert.equal(after.lighting.exposure,1)
      assert.ok(after.lighting.indirect)
      assert.equal(after.lighting.bytes,tag==='gpu'?15400:2880)
    }
    assert.equal(after.state.tick,f.state.tick)
    const size=await page.evaluate(()=>Array.from(document.querySelectorAll('canvas'),c=>[c.width,c.height]))
    await page.screenshot({path:out+'/'+tag+'-'+name+'.png'})
    assert.deepEqual(errors,[])
    frames[name]={mode:f.mode,tick:f.state.tick,phase:f.state.phase,backend:f.backend,memory:after.memory,size,timing,surfaces:f.surfaces}
    console.log(tag,name,f.state.tick,f.mode,timing?.median,timing?.p95)
    await writeFile(out+'/'+tag+'.json',JSON.stringify(frames,null,2))
  }
  await open()
  await page.waitForSelector('#forward')
  await go(6100);await key('t');await key('f');await frame(24000)
  await go(5350);await shot('arm')
  await go(2450);assert.equal((await frame()).state.access.zone,'hatch')
  await shot('hatch',true)
  await key('o');await frame(4000);await shot('open')
  await key('f');await shot('seat')
  await open(8);await key('u');await shot('pad',true)
  await open(7);await key('u');await key('=',5);await shot('crew',true)
  await open(1);await key('u');await key('=',8);await key('ArrowLeft',18);await key('ArrowUp',5)
  await shot('orbit',true)
  await key('u');await key('k');await key('b')
  await page.locator('#controlHall').waitFor()
  await page.selectOption('#roomPlace','director');await frame();await key('u')
  await key('ArrowDown',4);await shot('desk',true)
  await page.close()
 }
}finally{await browser.close()}
