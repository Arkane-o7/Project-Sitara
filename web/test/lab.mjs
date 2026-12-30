import {openBrowser} from './browser.mjs'
import { strict as check } from 'node:assert'
import { mkdir } from 'node:fs/promises'

const base=process.env.BASE || 'http://127.0.0.1:5173'
const out=process.env.ART || '../artifacts/m0/browser'
await mkdir(out,{recursive:true})
const browser=await openBrowser()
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
  const engine=s.measured.upperEngine
  for(const [name,d] of Object.entries({exit:21.47,bore:.69,lip:.728,throat:.069,sideExit:22.815}))
    check.ok(Math.abs(engine[name]-d)<.00001,tag+' '+name+' '+engine[name])
  check.ok(Math.abs((engine.bore/engine.throat)**2-100)<.002)
  const ground=s.measured.ground
  const bases=ground['LPS.foundations'],masts=ground['LPS.masts'],leads=ground['LPS.leads'],lawn=ground['YARD.lawn']
  check.ok(Math.abs(masts[4]-masts[1]-120)<1e-5)
  check.ok(Math.abs(masts[1]-bases[4])<1e-5 && Math.abs(masts[4]-leads[1])<1e-5)
  check.ok(Math.abs(leads[4]-bases[1]-133.5)<1e-5)
  check.ok(Math.abs(lawn[3]-lawn[0]-46)<1e-5 && Math.abs(lawn[5]-lawn[2]-59)<1e-5)
  const span=(key,i)=>ground[key][i+3]-ground[key][i]
  for(const [key,z] of [['SVAB.cladding',96],['VAB.cladding',82],['SVAB.column',65]]){
    check.ok(Math.abs(span(key,1)-z)<.0001,key)
  }
  // R07 §§8.1 and 9.3 specify the working guides by elevations above
  // the hall floor. Test both endpoints as well as the intervening span.
  const floor=ground['SVAB.cladding'][1]
  check.ok(Math.abs(ground['SVAB.column'][1]-floor-9)<.0001,'guide foot')
  check.ok(Math.abs(ground['SVAB.column'][4]-floor-74)<.0001,'guide top')
  check.ok(Math.abs(ground['RAIL.head'][4]+7)<.0001)
  check.ok(Math.abs(ground['SVAB.runway'][4]-ground['SVAB.cladding'][1]-82.17)<.0001)
  check.ok(Math.abs(ground['SVAB.cladding'][1]+8.425)<.0001)
  check.ok(Math.abs((ground['VAB.cladding'][3]+ground['VAB.cladding'][0])/2+946.3)<.0001)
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
  check.match(await page.locator('#note').innerText(),/CE20.*estimates/)
  check.equal(await page.locator('#note a').filter({hasText:'G176'}).count(),1)
  await page.selectOption('#view','section')
  await capture('section')
  const cut=(await state()).section
  check.ok(cut.caps>100 && cut.areas['CY/tank']>0)
  await page.check('#one')
  check.deepEqual((await state()).visible,['CY'])
  await page.selectOption('#axis','custom')
  await page.locator('#elevation').fill('35')
  check.ok(Math.abs((await state()).plane.normal[1]-Math.sin(35*Math.PI/180))<1e-5)
  await capture('angled')
  await page.click('#flip')
  check.ok((await state()).plane.normal[1]<0)
  await page.selectOption('#axis','y')
  check.equal((await state()).plane.axis,'y')
  await page.selectOption('#layer','bell')
  await page.locator('#amount').fill('21.48')
  const area=(await state()).section.areas['CY/bell']
  const n=tag==='gpu'?72:32
  const annulus=.5*n*Math.sin(2*Math.PI/n)*(.728**2-.6885**2)
  check.ok(Math.abs(area-annulus)<.00002,tag+' cut '+area+' expected '+annulus)
  check.match(await page.textContent('#cut-area'),/m²/)
  await capture('mouth')
  await page.locator('#amount').fill('23.31')
  const throat=(await state()).section.areas['CY/bell']
  check.ok(throat>0&&throat<area*.1)
  await capture('throat')
  console.log(tag,'CE20 imported, section m² at lip and near throat',area,throat)
  await page.click('[data-part="HS.1"]')
  await page.locator('#amount').fill('13')
  const shell=(await state()).section.areas['HS.1/shell']
  check.ok(shell>.53 && shell<.55)
  check.match(await page.textContent('#cut-area'),/0\.5\d+ m²/)
  await page.selectOption('#layer','grain')
  check.match(await page.textContent('#cut-area'),/6\.\d+ m²/)
  await capture('booster')
  await page.click('[data-part="CY"]')
  await page.selectOption('#view','isolation')
  check.equal((await state()).section.caps,0)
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
