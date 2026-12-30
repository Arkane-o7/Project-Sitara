// Inspect the actual upper engine from a flying rocket. Its visual
// subassemblies have no invented mass or separate telemetry channels.
import {openBrowser} from './browser.mjs'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'

const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/verify/upper-study'
const sizes={gl:[1280,720],gpu:[1920,1080],phone:[393,852],small:[320,568],short:[568,320]}
const cases=process.env.ONLY?.split(',')??Object.keys(sizes)
assert.ok(cases.length&&cases.every(t=>Object.hasOwn(sizes,t)))
await mkdir(out,{recursive:true})
const browser=await openBrowser()
try{
  for(const tag of cases){
    const [width,height]=sizes[tag]
    const touch=width<800,errors=[]
    const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,reducedMotion:'reduce'})
    page.setDefaultTimeout(7000)
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
    const frame=(n=0)=>page.evaluate(async n=>{
      await window.advanceTime(n*50)
      return JSON.parse(window.render_game_to_text())
    },n)
    const act=async q=>{await page.locator(q)[touch?'tap':'click']();return frame()}
    const shot=async name=>{
      await page.screenshot({path:out+'/'+tag+'-'+name+'.png'})
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false)
    }
    try{
      await page.goto(base+'/flight.html?manual&mute&probe&practice=upper'+
        (tag==='gpu'?'&quality=high':'&backend=gl&quality=low'))
      await page.locator('#phaseFly').waitFor()
      await act('#phaseFly')
      await page.waitForFunction(()=>!document.querySelector('#phasePicker').open&&document.querySelector('#loading').hidden)
      const initial=await frame()
      assert.ok(initial.state.upper.manual)
      await page.keyboard.press('i')
      await page.locator('#studyField').waitFor()
      if(touch)await page.selectOption('#component','CY')
      else await act('[data-study="CY"]')
      await frame()
      await act('[data-visual="2"]')
      await shot('whole')
      const layers=page.locator('#studyLayer')
      assert.equal(await layers.locator('option[value=CE20]').count(),1,'missing CE20 assembly')
      await layers.selectOption('CE20')
      await frame()
      const fits=await layers.evaluate(el=>{
        const ctx=document.createElement('canvas').getContext('2d')
        ctx.font=getComputedStyle(el).font
        return el.clientWidth-ctx.measureText('CE20 Engine').width>=28
      })
      assert.ok(fits,tag+' cropped selector')
      const {study}=await act('#filter')
      assert.ok(study.filter&&study.layer==='CE20'&&study.eye[1]<24.4)
      assert.deepEqual(study.shown,['CY'])
      assert.match(await page.locator('#partEstimate').textContent(),/CE20.*estimate/i)
      assert.equal(study.flow,initial.state.parts.find(p=>p.id==='CY').flow)
      assert.ok(study.flow>0)
      await shot('engine')
      const slice=await act('[data-visual="3"]')
      assert.ok(slice.study.caps>0&&slice.study.area>0)
      await shot('section')
      await page.selectOption('#normal','up')
      await frame()
      await page.locator('#adjust').fill('-900')
      const span=await frame()
      assert.ok(span.study.offset>21.47&&span.study.offset<21.78)
      assert.ok(span.study.area>.04&&span.study.area<.14)
      await shot('around')
      await act('#reverse')
      await act('#undoStudy')
      assert.deepEqual((await frame()).state,initial.state)
      await layers.selectOption('bell')
      await frame()
      assert.ok((await frame()).study.area>0)
      await act('#filter')
      await act('#leaveStudy')
      const back=await frame()
      assert.equal(back.mode,'chase')
      assert.deepEqual(back.state,initial.state)
      assert.deepEqual(back.eye,initial.eye)
      await frame(400)
      await page.keyboard.press('Enter')
      const off=await frame(1)
      assert.equal(off.state.firing,0)
      assert.deepEqual(errors,[])
      console.log(tag,initial.backend,'stage kg/s',study.flow,'distance',study.distance,
        'axial',span.study.offset,'cut m²',span.study.area,'cutoff',off.state.tick)
    }finally{await page.close()}
  }
}finally{await browser.close()}
