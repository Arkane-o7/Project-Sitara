// Measure the real first walk and supervised launch outside the quick start.
// No state injection, manual clock or driver cache changes.
import {openBrowser} from './browser.mjs'
import {tracePipelines,traceOpening} from './pipeline-cost.mjs'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'

const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/verify/pad-ready'
const all=['gpu-arm','gpu-pad','gl-arm','gl-pad','serial-arm','serial-pad']
const cases=process.env.ONLY?.split(',')??all
assert(cases.length&&cases.every(tag=>all.includes(tag)))
await mkdir(out,{recursive:true})
const browser=await openBrowser()
try{
  const compare=new Map()
  for(const tag of cases){
    const [device,path]=tag.split('-')
    const gpu=device==='gpu',arm=path==='arm'
    const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error'||/validation error|shader error/i.test(m.text()))errors.push(m.text())})
    await tracePipelines(page,{serial:device==='serial'})
    await traceOpening(page,'#begin')
    const query=(gpu?'quality=high':'quality=low&backend=gl')+(arm?'&arm=1':'')
    await page.goto(base+'/flight.html?mute&probe&'+query)
    await page.locator('#begin').click({timeout:60000})
    await page.waitForFunction(()=>window.opened,undefined,{timeout:60000})
    const row=await page.evaluate(()=>window.opened)
    await writeFile(out+'/'+tag+'.json',JSON.stringify(row,null,1))
    await page.screenshot({path:out+'/'+tag+'.jpg',quality:90})
    console.log(tag,'first',row.tick,row.mode,'open',Math.round(row.opened),'gap',Math.round(row.worst),
      'queued',row.queued,'of',row.cost.pipelines,'wait',Math.round(row.cost.wait))
    assert.equal(row.backend,gpu?'WebGPU':'WebGL 2')
    assert.equal(row.mode,arm?'walk':'director')
    assert.equal(row.phase,'pad')
    assert.equal(row.tick,arm?'709':'0')
    assert.equal(row.rate,1)
    const physical=[row.tick,row.r,row.v,row.access,row.model,row.eye]
    if(compare.has(path))assert.deepEqual(physical,compare.get(path))
    compare.set(path,physical)
    if(arm){
      assert.equal(row.access.zone,'arm')
      await page.keyboard.down('w')
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.access.zone==='hatch')
      await page.keyboard.up('w')
    }else{
      assert.equal(row.access.restraints,0)
      await page.locator('#primary').click()
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.boarded)
    }
    assert.deepEqual(errors,[])
    if(device==='serial')assert.equal(row.parallel,false)
    assert(row.cost.pipelines>0)
    if(gpu||row.parallel){
      assert.ok(row.queued>0,'First pad view waits for synchronous pipeline creation')
      assert.ok(row.messages.some(m=>m.text.includes(arm?'access arm':'launch pad')))
    }else assert.equal(row.queued,0)
    await page.close()
  }
}finally{await browser.close()}
