import { chromium } from 'playwright'
import { strict as check } from 'node:assert'
import { mkdir } from 'node:fs/promises'

const base=process.env.BASE || 'http://127.0.0.1:5173'
const out=process.env.ART || '../artifacts/m0/browser'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true})
try {
 for(const [tag,query,w,h] of [['gpu','',1440,900],['gl','?backend=gl&quality=low',1280,720],
   ['mobile','?quality=low',393,852]]) {
  const errors=[]
  const page=await browser.newPage({viewport:{width:w,height:h},hasTouch:tag==='mobile'})
  page.on('pageerror', e=>{errors.push(String(e));console.error(e)})
  page.on('console', msg=>{if(msg.type()==='error'){errors.push(msg.text());console.error(msg.text())}})
  await page.goto(base+'/'+query)
  await page.waitForFunction(()=>window.render_game_to_text && document.querySelector('#loading').hidden,null,{timeout:20000})
  const state=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
  const capture=async(id)=>{
   await page.evaluate(()=>window.advanceTime(0))
   await page.screenshot({path:out+'/'+tag+'-'+id+'.png'})
  }
  let s=await state()
  console.log(tag,s.backend,s.internal)
  if(tag==='gl')check.equal(s.backend,'WebGL 2')
  check.equal(s.mode,'assembly')
  check.ok(Math.abs(s.measured.height-53)<1e-5)
  const cm=s.measured.capsule
  check.ok(Math.abs(cm.diameter-3.5)<1e-5&&Math.abs(cm.base-36.7)<1e-5&&Math.abs(cm.top-39.7)<1e-5)
  for(const motor of Object.values(s.measured.motors)){
    // Match the binary32 glTF endpoints, not rounded decimal subtraction.
    const exportedHeight=+(Math.fround(22.55)-Math.fround(2.55)).toFixed(6)
    check.deepEqual(motor.size,[3.2,exportedHeight,3.2])
    check.ok(Math.abs(motor.size[1]-20)<1e-5)
    check.ok(Math.abs(Math.abs(motor.center)-3.92)<1e-5)
    check.ok(Math.abs(Math.abs(motor.tip)-3.27)<1e-5)
  }
  await capture('pad')
  await page.mouse.click(w*.5,h*.50)
  check.notEqual((await state()).selected,'stack')
  await page.click('#home')
  await page.click('[data-part="CY"]')
  check.equal((await state()).selected,'CY')
  await page.selectOption('#view','section')
  await capture('section')
  await page.click('#flip')
  await page.selectOption('#axis','y')
  check.equal((await state()).plane.axis,'y')
  await page.selectOption('#view','isolation')
  check.deepEqual((await state()).visible,['CY'])
  await capture('isolate')
  await page.selectOption('#view','xray')
  await capture('xray')
  await page.click('#home')
  await page.selectOption('#view','exploded')
  check.ok((await state()).spread>0)
  await capture('spread')
  await page.click('#home')
  check.equal((await state()).spread,0)
  check.equal((await state()).visible.length,7)
  await page.click('[data-mode="scale"]')
  check.deepEqual((await state()).socket,[1,3,-2])
  await page.locator('#turn').fill('90')
  check.deepEqual((await state()).socket,[-2,3,-1])
  await capture('scale')
  await page.click('#guide')
  check.equal(await page.locator('dialog').isVisible(),true)
  await page.keyboard.press('Escape')
  check.equal(await page.locator('dialog').isVisible(),false)
  await page.click('[data-mode="orbit"]')
  await page.click('#quarter')
  s=await state()
  check.ok(Math.abs(s.position[0])<5 && Math.abs(s.position[1]-6778136.6)<5)
  check.ok(Math.abs(s.time-1388.405955871390)<.00001)
  await capture('earth')
  await page.click('#play')
  await page.evaluate(()=>window.advanceTime(1000))
  check.ok((await state()).time>s.time)
  await page.click('[data-mode="assembly"]')
  await page.focus('canvas')
  const start=(await state()).eye
  await page.keyboard.press('ArrowLeft')
  check.notDeepEqual((await state()).eye,start)
  await page.keyboard.press('Home')
  check.deepEqual((await state()).eye,start)
  check.deepEqual(errors,[])
  await page.close()
 }
} finally {await browser.close()}
