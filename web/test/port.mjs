// Align the world time and vehicle with the Unreal window capture.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'

const base=process.env.BASE??'http://127.0.0.1:4173'
const dir=process.env.ART??'../artifacts/ingress/port'
await mkdir(dir,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
  for(const [name,query] of [['high',''],['low','&quality=low&backend=gl']]){
    const page=await browser.newPage({viewport:{width:1280,height:720}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    await page.goto(base+'/flight.html?manual=1&probe=1'+query)
    await page.locator('#begin').click({timeout:15000})
    await page.locator('#primary').waitFor()
    const step=ms=>page.evaluate(async n=>{
      await window.advanceTime(n)
      return JSON.parse(window.render_game_to_text())
    },ms)
    await step(58350)
    for(let i=0;i<3;i++){
      await page.keyboard.press('Enter')
      await step(0)
    }
    await page.keyboard.press('u')
    for(const [mode,ms] of [['right',288200],['left',800]]){
      await page.keyboard.press('z')
      const data=await step(ms)
      assert.equal(data.mode,mode)
      await page.screenshot({path:dir+'/'+name+'-'+mode+'.png'})
      await writeFile(dir+'/'+name+'-'+mode+'.json',JSON.stringify(data))
      console.log(name,mode,data.backend,data.state.world,data.state.met)
    }
    assert.deepEqual(errors,[])
    await page.close()
  }
}finally{await browser.close()}
