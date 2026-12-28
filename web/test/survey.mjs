// The same thirty-one fixed views and times as the Mac surface and horizon checks.
import {openBrowser} from './browser.mjs'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'

const base=process.env.BASE??'http://127.0.0.1:4173'
const out=process.env.ART??'../artifacts/limb/web'
const browser=await openBrowser()
try{
 const profiles=[['gpu',''],['gl','&quality=low&backend=gl']]
 for(const [tag,query] of profiles){
   const folder=out+'/'+tag
   await mkdir(folder,{recursive:true})
   const page=await browser.newPage({viewport:{width:1280,height:720}})
   const errors=[]
   page.on('pageerror',e=>{errors.push(e.message);console.log(e.message.slice(0,500))})
   page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(0,520))}})
   await page.goto(base+'/flight.html?manual&probe&mute'+query)
   await page.waitForFunction(()=>typeof window.sitaraSurvey==='function',undefined,{timeout:15000})
   const step=async(ms=0)=>page.evaluate(dt=>window.advanceTime(dt),ms)
   for(const sel of ['#begin','#primary','#primary','#primary']){
     await page.click(sel)
     await step()
   }
   await page.keyboard.press('u')
   await page.locator('canvas').evaluate(el=>el.blur())
   for(const i of [0,1,2,3,4,5,9,10,11,28,30,6,7,8,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,29]){
     if(i===6)await step(177000*50)
     const g=await page.evaluate(idx=>{
       window.sitaraSurvey(idx)
       return JSON.parse(window.render_game_to_text())
     },i<9?i:i>=15?i+4:16+(i-9)%3)
     assert.equal(Number(g.state.tick),i<6||i>=9&&i<=11||i===28||i===30?0:177000)
     assert.deepEqual(g.resolution,[1280,720])
     assert(!errors.length)
     await page.screenshot({path:folder+'/survey-'+String(i).padStart(2,'0')+'.png'})
   }
   console.log(tag,'thirty-one comparisons')
   await page.close()
 }
 execFileSync('python3',['../tests/survey.py',...profiles.map(([tag])=>out+'/'+tag)],{stdio:'inherit'})
}finally{await browser.close()}
