// Drive a saved night return using the ordinary phase picker. Inspect the
// composited frame, including actual tone mapping and depth occlusion.
import {openBrowser} from './browser.mjs'
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'

const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/verify/entry-light'
const samples={interface:5088110,loss:5090047,peak:5093139,fall:5094850,slow:5096700,cool:5099270}
await mkdir(out,{recursive:true})
const browser=await openBrowser()
const runs=[]
try{
  for(const [id,width,height,params] of [
    ['gpu',1280,720,''],['gl',1024,576,'&backend=gl&quality=low']
  ]){
    const page=await browser.newPage({viewport:{width,height}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    const advance=ticks=>page.evaluate(async n=>{
      await window.advanceTime(50*n)
      return JSON.parse(window.render_game_to_text())
    },ticks)
    await page.goto(base+'/flight.html?manual&mute&probe'+params)
    for(const target of ['#chooseStart','#phaseList button:nth-child(2)','#phaseFly'])await page.locator(target).click()
    let view=await advance(0)
    assert.equal(view.state.tick,String(samples.interface))
    assert.equal(view.backend,id==='gl'?'WebGL 2':'WebGPU')
    if(await page.locator('#returnPanel').isVisible())await page.keyboard.press('n')
    await page.keyboard.press('u')
    await advance(0)
    assert.equal(await page.locator('#hud').isVisible(),false)
    const rows={}
    const outline=()=>page.evaluate(()=>getComputedStyle(document.querySelector('body>canvas')).outlineStyle)
    assert.equal(await outline(),'none','clean flight frame has a border')
    for(const [name,tick] of Object.entries(samples)){
      view=await advance(tick-Number(view.state.tick))
      const {state,mode,optics}=view
      assert.equal(Number(state.tick),tick)
      const {entry,altitude,mach}=state
      const file=out+'/'+id+'-'+name
      const image=await page.screenshot({path:file+'.png'})
      const warm=await page.evaluate(async png=>{
        const pic=new Image()
        pic.src='data:image/png;base64,'+png
        await pic.decode()
        const ctx=document.createElement('canvas').getContext('2d')
        ctx.canvas.width=320
        ctx.canvas.height=180
        ctx.drawImage(pic,0,0,320,180)
        const data=ctx.getImageData(48,20,224,140).data
        let n=0
        for(let i=0;i<data.length;i+=4){
          const [r,g,b]=[data[i],data[i+1],data[i+2]]
          if(r>104&&r>g*1.12&&r>b*1.45)n++
        }
        return n
      },image.toString('base64'))
      console.log(id,name,mode,...[altitude,mach,entry.heatWm2,entry.skinK,entry.incidenceDeg,warm].map(Math.round))
      const {gas,skin,vertices}=view.entryLight
      rows[name]={entry,warm,gas,skin,vertices}
      if(name==='peak'){
        await page.keyboard.press('Space')
        const paused=await advance(4)
        assert.equal(paused.state.tick,state.tick)
        assert.equal(paused.state.paused,true)
        assert.deepEqual(paused.entryLight,view.entryLight)
        const held=await page.screenshot({path:file+'-paused.png'})
        assert.ok(image.equals(held),id+' entry changed while paused')
        await page.keyboard.press('Space')
        await advance(0)
      }
      await writeFile(file+'.json',JSON.stringify({state,mode,optics,warm,light:view.entryLight}))
    }
    await page.keyboard.press('u')
    await advance(0)
    assert.notEqual(await outline(),'none','keyboard flight focus was lost')
    await page.keyboard.press('F8')
    let replay=await advance(0)
    assert.equal(replay.replay?.end,samples.cool)
    await page.fill('#playhead',String(samples.peak))
    replay=await advance(0)
    assert.equal(Number(replay.state.tick),samples.peak)
    assert.deepEqual(replay.state.entry,rows.peak.entry)
    assert.equal(replay.entryLight.gas,rows.peak.gas)
    // The native slider owns its keystrokes. Tab to the next mark button
    // before using flight shortcuts, the same route as the replay suite.
    await page.keyboard.press('Tab')
    assert.equal(await page.evaluate(()=>document.activeElement.id),'nextMark')
    await page.keyboard.press('u')
    const proof=await advance(0)
    assert.equal(await page.locator('#hud').isVisible(),false)
    const expected=JSON.parse(await readFile(out+'/'+id+'-peak.json','utf8'))
    const {state,mode,optics,entryLight:light}=proof
    await writeFile(out+'/'+id+'-seek.json',JSON.stringify({state,mode,optics,light}))
    for(const field of ['tick','world','relative','com','q','sun','r','v','entry'])
      assert.deepEqual(state[field],expected.state[field],field+' after replay')
    assert.equal(mode,expected.mode)
    assert.deepEqual(optics,expected.optics)
    assert.deepEqual(light,expected.light)
    const restored=await page.screenshot({path:out+'/'+id+'-seek.png'})
    assert.ok(restored.equals(await readFile(out+'/'+id+'-peak.png')),id+' replay frame differs')
    await page.keyboard.press('u')
    await advance(0)
    await page.locator('#endReview').click()
    const live=await advance(0)
    assert.equal(Number(live.state.tick),samples.cool)
    assert.deepEqual(live.state.entry,rows.cool.entry)
    assert.deepEqual(errors,[])
    runs.push(rows)
    await page.close()
  }
}finally{await browser.close()}
for(const name of Object.keys(samples)){
  const [a,b]=runs.map(r=>r[name])
  assert.deepEqual(a.entry,b.entry)
  assert.ok(Math.abs(a.gas-b.gas)<1e-8&&Math.abs(a.skin-b.skin)<1e-8)
}
for(const r of runs){
  assert.equal(r.interface.vertices,0)
  assert.ok(r.peak.gas>r.loss.gas&&r.loss.gas>0)
  assert.ok(r.peak.gas>r.fall.gas&&r.fall.gas>r.slow.gas)
  assert.ok(r.fall.skin>r.peak.skin&&r.peak.skin>r.loss.skin)
  assert.ok(r.cool.skin>0&&r.cool.gas===0)
  assert.ok(r.cool.vertices<r.peak.vertices)
  assert.equal(r.peak.entry.peakHeat,String(samples.peak))
  assert.ok(r.peak.warm>r.interface.warm+240,'missing windward light at peak heating')
  assert.ok(r.peak.warm>r.cool.warm+240,'hot gas must clear before parachute flight')
}
