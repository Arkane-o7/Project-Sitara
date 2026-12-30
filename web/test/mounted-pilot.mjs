// Pilot from the virtual mounts. The stick, control transfer and manual
// decoupling must leave all four readings visible on a touch screen.
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'
import {checkLayout} from './pilot-layout.mjs'
const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/verify/mounted-pilot'
const sizes={small:[320,568],phone:[393,852],wide:[600,800],short:[568,320],side:[667,375],tablet:[768,1024],gpu:[1440,900]}
const cases=process.env.ONLY?.split(',')??Object.keys(sizes)
assert.ok(cases.length&&cases.every(k=>Object.hasOwn(sizes,k)))
await mkdir(out,{recursive:true})
const browser=await openBrowser()
const failed=[]
try{
  for(const tag of cases){
    const [width,height]=sizes[tag]
    const page=await browser.newPage({viewport:{width,height},hasTouch:true,reducedMotion:'reduce'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
    const move=async tick=>page.evaluate(async target=>{
      const read=()=>JSON.parse(window.render_game_to_text())
      const now=Number(read().state.tick)
      await window.advanceTime(target===undefined?0:50*(target-now))
      return read()
    },tick)
    const tap=async id=>{
      await page.locator('#'+id).tap({timeout:3500})
      return move()
    }
    const shot=id=>page.screenshot({path:out+'/'+tag+'-'+id+'.png'})
    const verify=async(id,detached=false)=>{
      const f=await move()
      const panel=page.locator('#instruments.flightLens')
      assert.ok(await panel.isVisible(),tag+' '+id+' panel')
      const fields=panel.locator('#channels dd')
      assert.equal(await fields.count(),4)
      assert.ok((await fields.allTextContents()).every(t=>/\d/.test(t)))
      assert.equal(!!f.reading,detached)
      const fits=await panel.evaluate(box=>{
        const p=box.getBoundingClientRect()
        return box.querySelector('#launchReadings').hidden&&
          [...box.querySelectorAll('#channels dt,#channels dd')].every(el=>{
          const r=el.getBoundingClientRect()
          return r.width>0&&r.height>0&&r.left>=p.left-.5&&r.right<=p.right+.5&&r.y>=p.y-.5&&r.bottom<=p.bottom+.5&&
            el.scrollWidth<=el.clientWidth+1
        })
      })
      assert(fits,tag+' '+id+' clipped readings')
      await checkLayout(page,tag+' '+id)
      const room=await page.locator('#camera').evaluate(select=>{
        const ctx=document.createElement('canvas').getContext('2d')
        const style=getComputedStyle(select)
        ctx.font=[style.fontWeight,style.fontSize,style.fontFamily].join(' ')
        const text=ctx.measureText(select.selectedOptions[0].label).width
        return select.clientWidth-text-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight)
      })
      assert.ok(room>=16,tag+' '+id+' clipped mount name, arrow space '+room)
      if(['ready','spent'].includes(id))await shot(id)
      return f.state
    }
    try{
      await page.goto(base+'/flight.html?manual&mute&probe'+(tag==='gpu'?'':'&quality=low&backend=gl'))
      await page.waitForFunction(()=>window.advanceTime&&document.querySelector('#loading').hidden)
      const start=await tap('fly')
      assert.equal(start.state.met,-5)
      const risen=await move(Number(start.state.tick)+120)
      assert.equal(risen.state.met,1)
      const epoch=Number(risen.state.releaseTick)
      await page.selectOption('#camera','booster')
      assert.equal((await verify('steer')).authority,1)
      assert.equal((await tap('authority')).state.authority,2)
      assert.equal((await tap('authority')).state.authority,0)
      await verify('auto')
      await tap('authority')
      assert.ok((await tap('stageMode')).state.pilot.manualStages)
      await move(epoch+2720)
      assert.equal((await verify('ready')).pilot.ready,'boosters')
      assert.equal((await tap('stageNow')).state.attached&3,0)
      await move(epoch+2760)
      await verify('spent',true)
      await page.selectOption('#camera','west')
      await verify('west')
      assert.deepEqual(errors,[])
      console.log(tag,'control, staging tap, detached readings, crown pass')
    }catch(e){
      await shot('failure')
      console.error(tag,String(e).slice(0,300))
      failed.push(tag)
    }finally{await page.close()}
  }
}finally{await browser.close()}
assert.deepEqual(failed,[])
