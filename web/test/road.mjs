import assert from 'node:assert/strict'
import {openBrowser} from './browser.mjs'
import {mkdir,writeFile} from 'node:fs/promises'

const dir=process.env.ART??'../artifacts/road'
const base=process.env.BASE??'http://127.0.0.1:4173'
await mkdir(dir,{recursive:true})
const browser=await openBrowser()
try{
  for(const [tag,options] of [['gpu',''],['gl','&backend=gl&quality=low']]){
    if(process.env.ONLY&&process.env.ONLY!==tag)continue
    const page=await browser.newPage({viewport:{width:1408,height:994}})
    const errors=[],shots=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
    async function step(ms=0){
      return page.evaluate(async n=>{
        await window.advanceTime(n)
        return JSON.parse(window.render_game_to_text())
      },ms)
    }
    async function tap(key){
      await page.keyboard.press(key)
      return step()
    }
    async function shot(name){
      const f=await step()
      const t=f.state.prep.trip
      if(name==='opening-left'||name==='opening-right'){
        const left=name==='opening-left'
        const expected=360/Math.PI*Math.atan((left?497:469)/9200)
        const shift=(352-(left?373.2:337.01))/704
        assert(Math.abs(f.optics.vertical-expected)<1e-6,JSON.stringify(f.optics))
        assert(Math.abs(f.optics.shift[0]-shift)<1e-6)
      }
      assert(f.transport?.parts.length,'Missing road view')
      assert.equal(f.transport.parts.length,f.state.prep.rig.length)
      if(t.stage==='ride')assert.equal(f.transport.parts.length,42)
      assert.equal(f.transport.lamps.braking,t.brake)
      assert.equal(f.transport.lamps.night,!f.state.sunlit)
      assert.equal(f.transport.lamps.beams,f.state.sunlit?0:tag==='gpu'?2:1)
      for(const {id,r,q} of f.state.prep.rig){
        const obj=f.transport.parts.find(e=>e.id===id)
        assert.deepEqual(obj.r,[r[0],r[2],-r[1]||0])
        const a=[q[1],q[3],-q[2],q[0]]
        assert(Math.hypot(...obj.q.map((v,k)=>v-a[k]))<1e-6,id)
      }
      shots.push({name,eye:f.eye,optics:f.optics,transport:f.transport,tick:f.state.tick,t})
      await page.screenshot({path:dir+'/'+tag+'-'+name+'.png'})
      return f
    }
    await page.goto(base+'/flight.html?manual=1&probe=1'+options)
    await page.click('#begin',{timeout:18000})
    await step()
    await tap('a')
    await tap('d')
    const before=await step(124000)
    assert(before.state.prep.ready)
    await tap('Enter')
    const opening=await shot('departure')
    assert.equal(opening.state.prep.trip.stage,'ride')
    await page.selectOption('#crewView',{index:4})
    await tap('u')
    await shot('opening-left')
    await page.setViewportSize({width:1408,height:938})
    await tap('c')
    await shot('opening-right')
    await tap('c')
    await tap('u')
    await page.setViewportSize({width:1408,height:994})
    await step(6250)
    const bend=await shot('approach')
    for(const name of ['windscreen','seats','follow']){
      await tap('c')
      const f=await shot(name)
      assert.deepEqual(f.state,bend.state)
    }
    await tap('u')
    await tap('c')
    await shot('left')
    await page.setViewportSize({width:1408,height:938})
    await tap('c')
    await shot('right')
    await tap('c')
    await tap('u')
    await step(8500)
    await shot('straight')
    await page.selectOption('#crewView',{index:3})
    await step(6500)
    const braking=await shot('brake')
    assert(braking.state.prep.trip.brake&&braking.state.prep.trip.speed>0)
    await page.selectOption('#crewView',{index:0})
    await step(2500)
    for(let k=0;k<37;++k){
      const f=await step(100)
      if(f.state.prep.trip.door>=.5)break
    }
    const moving=await shot('opening')
    assert(moving.state.prep.trip.door>=.5&&moving.state.prep.trip.door<.7)
    await step(2500)
    const stopped=await shot('parked')
    assert.equal(stopped.state.prep.trip.door,1)
    await tap('c')
    await shot('deck-ahead')
    await tap('c')
    await shot('disembark')
    await tap('Enter')
    const walking=await shot('exit')
    assert.equal(walking.state.prep.trip.stage,'walk')
    assert.equal(walking.transport.parts.length,6)
    assert.deepEqual(errors,[])
    await writeFile(dir+'/'+tag+'.json',JSON.stringify(shots))
    console.log(tag,shots.length,'approach views and 42 mounted actors until disembarkation')
    await page.close()
  }
}finally{await browser.close()}
