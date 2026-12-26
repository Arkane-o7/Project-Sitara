import assert from 'node:assert/strict'
import {chromium} from 'playwright'

const app=process.env.BASE||'http://127.0.0.1:4173'
const browser=await chromium.launch({channel:'chrome',headless:true})
try {
  let expected=null
  for(const fps of [30,60,144]){
    const page=await browser.newPage({viewport:{width:800,height:480}})
    await page.goto(app+'/flight.html?walk=1&manual=1&quality=low')
    await page.click('#begin')
    await page.locator('#forward').waitFor()
    await page.keyboard.down('w')
    const f=await page.evaluate(async fps=>{
      for(let i=0;i<fps;i++)await window.advanceTime(1000/fps)
      return JSON.parse(window.render_game_to_text()).state
    },fps)
    await page.keyboard.up('w')
    assert.equal(f.tick,'20')
    assert(Math.abs(f.access.feet[1]-5.65)<1e-6)
    if(expected)assert.deepEqual(f,expected)
    expected=f
    console.log(fps,'Hz',f.tick,'ticks',f.access.feet)
    await page.close()
  }
}finally{await browser.close()}
