// The portrait P cut previously merged both jets into a single white column.
// Check the rendered pixels, the underlying pilot and the independent manual lens.
import {openBrowser} from './browser.mjs'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'

const base=process.env.BASE??'http://127.0.0.1:4173'
const out=process.env.ART??'../artifacts/launch-look'
await mkdir(out,{recursive:true})
const browser=await openBrowser()
const flight=new Map()
try{
  for(const [tag,quality] of [['gpu','high'],['gl','low&backend=gl']]){
    const page=await browser.newPage({viewport:{width:540,height:960}})
    const errors=[]
    page.on('console',m=>{if(m.type()==='error'||/shader error|validation error/i.test(m.text()))errors.push(m.text())})
    page.on('pageerror',e=>errors.push(e.message))
    await page.goto(base+'/flight.html?manual&mute&probe&quality='+quality)
    const step=(ticks=0)=>page.evaluate(async t=>{
      await window.advanceTime(50*t)
      return JSON.parse(window.render_game_to_text())
    },ticks)
    for(const id of ['begin','primary','primary','primary']){
      await page.click('#'+id)
      await step()
    }
    await page.keyboard.press('p')
    await page.keyboard.press('u')
    await page.evaluate(()=>document.activeElement.blur())
    for(const t of [1189,1239,1288,1358,1360,2185]){
      // Submit a paused draw and the seek back-to-back, as in replay.
      const r=await page.evaluate(async tick=>{
        const read=()=>JSON.parse(window.render_game_to_text())
        await new Promise(requestAnimationFrame)
        await window.advanceTime(0)
        await window.advanceTime((tick-Number(read().state.tick))*50)
        return read()
      },t)
      assert.equal(r.backend,tag==='gpu'?'WebGPU':'WebGL 2')
      assert.equal(r.mode,t<1360?'remote':'chase')
      assert.equal(r.state.tick,String(t))
      assert.ok(r.directed)
      if(flight.has(t))assert.deepEqual(r.state,flight.get(t))
      else flight.set(t,r.state)
      const path=out+'/'+tag+'-'+t+'.png'
      await page.screenshot({path})
      assert.equal(r.lighting.exposure,1.055)
      assert.equal(r.lighting.bloom,tag==='gpu')
      assert.ok(Math.abs(r.plume.deck+r.plume.ducts[0]+r.plume.ducts[1]-r.plume.lamp)<1e-6)
      if(t===1189||t===1239){
        // Keep the portrait range view legible before the frontal cut.
        // A new southern grove once covered the whole vehicle on High.
        const field=execFileSync('magick',[path,'-crop','100x577+220+165','+repage','-colorspace','Gray','-depth','8','gray:-'])
        assert.equal(field.length,57700)
        const lit=field.reduce((n,value)=>n+Number(value>92),0)/field.length
        console.log(tag,t,'lit fraction of the vehicle strip',lit)
        assert.ok(lit>.35&&lit<.90,'The range camera lost its view of the stack')
      }
      if(t===1239)assert.ok(r.plume.ducts.every(n=>n>0))
      if(t===1288||t===2185)assert.deepEqual(r.plume.ducts,[0,0])
      if(t===2185){
        // The chase cut moves both jets left. Reusing the last glow
        // rendered at tick 1360 used to leave a luminous third streak.
        const a=execFileSync('magick',[path,'-crop','12x100+294+731','+repage','-depth','8','rgb:-'])
        assert.equal(a.length,12*100*3)
        let red=0
        for(let i=0;i<a.length;i+=3)red+=a[i]
        red/=1200
        console.log(tag,'old plume position',red)
        assert.ok(red<46,'Previous shot still glows after a cut')
      }
      if(t===1288){
        // Compare a green-channel strip under each nozzle with the
        // region between them. These exclude the mouths and tower arms.
        const a=execFileSync('magick',[path,'-crop','126x80+207+681','+repage','-depth','8','rgb:-'])
        assert.equal(a.length,126*80*3)
        const mean=x=>{
          let sum=0
          for(let y=0;y<80;y++)for(let j=x;j<x+12;j++)sum+=a[3*(y*126+j)+1]
          return Math.round(sum/(12*80))
        }
        const left=mean(0),gap=mean(57),right=mean(114)
        console.log(tag,{left,gap,right})
        assert.ok(Math.min(left,right)>195&&Math.min(left,right)-gap>36,'Separate both luminous jets')
        await page.keyboard.press('p')
        const manual=await step()
        assert.ok(!manual.directed)
        assert.deepEqual(manual.state,r.state)
        await page.keyboard.press('p')
        const restored=await step()
        assert.deepEqual(restored.optics,r.optics)
        assert.deepEqual(restored.state,r.state)
      }
      assert.deepEqual(errors,[])
    }
    await page.close()
  }
}finally{await browser.close()}
