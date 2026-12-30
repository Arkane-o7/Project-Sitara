// Take the lift from the deck. Track how many real materials link again
// when the access arm lights switch on above 34 m.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'
import {tracePipelines,traceOpening} from './pipeline-cost.mjs'
const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/verify/lift-cost'
const modes=process.env.ONLY?.split(',')??['touch','gpu','gl']
assert(modes.every(k=>['touch','gpu','gl'].includes(k)))
await mkdir(out,{recursive:true})
const browser=await openBrowser()
const poses=new Map()
try{
  for(const tag of modes){
    const touch=tag==='touch'
    const viewport=touch?{width:393,height:852}:{width:1280,height:720}
    const page=await browser.newPage({viewport,hasTouch:touch})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error'||/validation error|shader error/i.test(m.text()))errors.push(m.text())})
    await tracePipelines(page)
    await traceOpening(page,'#begin')
    const rows=[]
    const step=async(label='',ms=0)=>{
      const row=await page.evaluate(async ms=>{
        const start=performance.now()
        await window.advanceTime(ms,true)
        const cost=window.takeCosts()
        const {state:f,mode,backend,eye,lighting}=JSON.parse(window.render_game_to_text())
        return {tick:f.tick,pose:f.access,mode,backend,eye,lighting,cost,time:performance.now()-start}
      },ms)
      if(label){
        console.log(tag,label,row.tick,row.pose.feet[2].toFixed(2),'programs',row.cost.pipelines,
          'step',Math.round(row.time),'wait',Math.round(row.cost.wait))
        rows.push({label,...row})
        const physical=[row.tick,row.pose,row.eye]
        if(poses.has(label))assert.deepEqual(physical,poses.get(label))
        else poses.set(label,physical)
      }
      return row
    }
    const key=async(k,id)=>{if(touch)await page.tap('#'+id);else await page.keyboard.press(k)}
    const walk=async(label,ms)=>{
      if(touch){
        const box=await page.locator('#forward').boundingBox()
        await page.mouse.move(box.x+12,box.y+12)
        await page.mouse.down()
      }else await page.keyboard.down('w')
      const row=await step(label,ms)
      if(touch)await page.mouse.up()
      else await page.keyboard.up('w')
      await step()
      return row
    }
    try{
      const options=tag==='gpu'?'high':tag==='gl'?'low&backend=gl':'low'
      await page.goto(base+'/flight.html?manual&walk=1&probe&mute&quality='+options)
      await page.locator('#begin').click()
      await page.waitForFunction(()=>document.getElementById('loading').hidden&&JSON.parse(window.render_game_to_text()).mode==='walk')
      await page.waitForFunction(()=>window.opened)
      const start=await step('deck')
      start.opening=await page.evaluate(()=>window.opened)
      start.cost=start.opening.cost
      assert.equal(start.opening.tick,'0')
      console.log(tag,'opened',Math.round(start.opening.opened),'gap',Math.round(start.opening.worst),
        'pipelines',start.cost.pipelines)
      assert.equal(start.backend,tag==='gl'?'WebGL 2':'WebGPU')
      assert.ok(start.cost.pipelines>0)
      await page.screenshot({path:out+'/'+tag+'-deck.jpg',quality:90})
      await walk('walk',6100)
      await key('t','turnaround')
      await step()
      await key('f','primary')
      await step('enter')
      const landing=await step('landing',24000)
      assert.equal(landing.pose.feet[2],37.53)
      await page.screenshot({path:out+'/'+tag+'-landing.jpg',quality:90})
      const arm=await walk('arm',5350)
      assert.equal(arm.tick,'709')
      assert.equal(arm.pose.zone,'arm')
      await page.screenshot({path:out+'/'+tag+'-arm.jpg',quality:90})
      assert.deepEqual(errors,[])
      assert.ok(landing.cost.pipelines<start.cost.pipelines/2,'Upper landing relinked most of the deck')
      assert.ok(landing.cost.pipelines<=10,'Landing rebuilt more than half the original 21 deck programs')
    }finally{
      await writeFile(out+'/'+tag+'.json',JSON.stringify(rows,null,1))
      await page.close()
    }
  }
}finally{await browser.close()}
