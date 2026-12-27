import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'

const out=process.env.ART??'../artifacts/control/fit'
const base=process.env.BASE??'http://127.0.0.1:4173'
const browser=await chromium.launch({channel:'chrome'})
const issues=[]
try{
  const page=await browser.newPage({viewport:{width:1280,height:720},hasTouch:true})
  page.on('pageerror',e=>issues.push(e.message))
  page.setDefaultTimeout(8500)
  await mkdir(out,{recursive:true})
  await page.goto(base+'/flight.html?manual&probe&quality=low&backend=gl')
  await page.locator('#begin').click()
  const step=t=>page.evaluate(async ms=>{await window.advanceTime(ms)},t)
  const press=async(key,t=0)=>{await page.keyboard.press(key);await step(t)}
  for(const key of ['Enter','Enter','x','k'])await press(key)
  await press('p',2700)
  await press('Enter',23000)
  await press('h',1000)
  await press('f')
  await press('z');await press('z');await press('z');await press('z')
  for(const [width,height] of [[320,640],[375,812],[390,844],[667,375],[844,390],[768,1024],[861,641],[960,720],[1024,768],[1280,720],[2560,1080]]){
    await page.setViewportSize({width,height})
    const tabs=await page.locator('#deskTabs').isVisible()
    for(const pane of tabs?['trend','readiness','telemetry','record']:['all']){
      if(tabs)await page.locator('[data-pane="'+pane+'"]').tap()
      await page.evaluate(()=>new Promise(res=>requestAnimationFrame(()=>requestAnimationFrame(res))))
      await step(0)
      const check=await page.evaluate(()=>{
        const r=document.querySelector('#desk')
        const items=[...r.querySelectorAll('button, select, h2, li, #instruction, #votes > div, #inbound > div, #chart, #graphValue, .deskActions, #record, #trend, #readiness, #telemetry, #workstation')]
        const shown=items.filter(x=>x.offsetWidth)
        const clipped=shown.filter(x=>x.scrollWidth>x.clientWidth+2||x.scrollHeight>x.clientHeight+2)
        const buttons=shown.filter(x=>x.matches('button,select'))
        const hidden=buttons.filter(x=>{const p=x.getBoundingClientRect()
          return p.width<44||p.height<44||p.left<0||p.right>innerWidth+1||p.top<0||p.bottom>innerHeight+1})
        return {off:r.scrollHeight>innerHeight+1||r.scrollWidth>innerWidth||document.body.scrollWidth>innerWidth,
          clipped:clipped.map(x=>x.id||x.outerHTML.slice(0,22)),small:hidden.map(x=>x.id||x.textContent)}
      })
      if(check.off||check.clipped.length||check.small.length)issues.push([width,pane,check])
      if(['all','trend','telemetry'].includes(pane))await page.screenshot({path:out+'/'+width+'-'+pane+'.png'})
    }
  }
  await page.setViewportSize({width:390,height:844})
  await press('k')
  await step(0)
  const seat=await page.evaluate(()=>JSON.parse(window.render_game_to_text()))
  assert.equal(seat.mode,'seat')
  assert.equal(seat.state.met,-37)
  assert.equal(seat.state.hold,true)
  await page.screenshot({path:out+'/cockpit.png'})
}finally{await browser.close()}
if(issues.length)console.log(JSON.stringify(issues))
assert.equal(issues.length,0)
console.log('All 11 sizes passed. Checked controls, panes, instrument fit and return to crew.')
