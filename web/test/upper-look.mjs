// Compare the same engine from the player's seat in the interface.
// All camera changes and the cutoff are normal player inputs.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'

const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/verify/upper-look'
const rigs={gl:[1280,720],gpu:[1920,1080]}
const cases=process.env.ONLY?.split(',')??Object.keys(rigs)
assert.ok(cases.length&&cases.every(v=>Object.hasOwn(rigs,v)))
await mkdir(out,{recursive:true})
const browser=await openBrowser()
const traces=[]
try{
  for(const tag of cases){
    const [width,height]=rigs[tag]
    const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'})
    const errors=[],files=[],frames=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
    page.on('request',r=>{if(r.url().includes('vehicle')&&r.url().endsWith('.glb'))files.push(r.url())})
    const key=k=>page.keyboard.press(k)
    const step=(n=0)=>page.evaluate(async n=>{
      await window.advanceTime(50*n)
      return JSON.parse(window.render_game_to_text())
    },n)
    const snap=async name=>{
      const f=await step()
      await page.screenshot({path:out+'/'+tag+'-'+name+'.png'})
      frames.push([name,f.state])
      console.log(tag,name,f.state.tick,f.state.firing,f.state.thrust,f.state.attached)
      return f.state
    }
    const photo=async (name,dx,dy)=>{
      const {state}=await step()
      await key('F2')
      await page.locator('#photoMode').waitFor()
      await page.mouse.move(width/2,height/2)
      await page.mouse.down()
      await page.mouse.move(width/2+dx,height/2+dy,{steps:5})
      await page.mouse.up()
      for(let i=0;i<4;i++)await key('=')
      assert.equal((await step()).capture.photo,true)
      const downloading=page.waitForEvent('download')
      await page.locator('#takePhoto').click()
      const picture=await downloading
      await picture.saveAs(out+'/'+tag+'-'+name+'.png')
      await picture.delete()
      await key('Escape')
      const now=await step()
      assert.equal(now.mode,'chase')
      assert.deepEqual(now.state,state)
    }
    try{
      await page.goto(base+'/flight.html?manual&mute&probe&practice=upper'+
        (tag==='gl'?'&backend=gl&quality=low':'&quality=high'))
      await page.locator('#phaseFly').waitFor()
      await key('Enter')
      await page.waitForFunction(()=>!document.querySelector('#phasePicker').open&&document.querySelector('#loading').hidden)
      const powered=await snap('chase')
      assert.equal(+powered.tick,17109)
      assert.ok(powered.upper.canCut&&powered.upper.manual&&powered.thrust>0)
      assert.ok(files.some(f=>f.endsWith(tag==='gl'?'/vehicle-low.glb':'/vehicle.glb')),files.join(' '))
      if(process.env.CUTOFF_LIGHT==='1'){
        const {cutoffLight}=await import('./upper-light.mjs')
        await step(400)
        await cutoffLight({out,tag,key,photo,step,width,height})
        assert.deepEqual(errors,[])
        continue
      }
      await photo('burn',0,0)
      await photo('along',-176,55)
      await photo('other',248,48)
      const end=await step(400)
      assert.equal(+end.state.tick,17509)
      assert.ok(end.state.upper.canCut&&Math.abs(end.state.upper.deltaV)<1)
      await key('Enter')
      await step(1)
      const off=await snap('coast')
      assert.equal(off.thrust,0)
      assert.equal(off.firing,0)
      await photo('idle',0,0)
      await photo('facet',-176,55)
      await photo('aft',248,48)
      await step(80)
      const free=await snap('apart')
      assert.ok(!(free.attached&8))
      assert.ok(free.parts.find(p=>p.id==='CY').released)
      assert.deepEqual(errors,[])
      await writeFile(out+'/'+tag+'.json',JSON.stringify(frames))
      traces.push(frames)
    }finally{await page.close()}
  }
}finally{await browser.close()}
for(const frames of traces.slice(1))assert.deepEqual(frames,traces[0])
