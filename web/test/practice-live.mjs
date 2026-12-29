// No manual clock or injected flight data. The synthetic standard pad
// supplies only neutral stick positions and two buttons.
import {openBrowser} from './browser.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const root=process.env.ART??'../artifacts/verify/practice-live'
const base=process.env.BASE??'http://127.0.0.1:4185'
await mkdir(root,{recursive:true})
const browser=await openBrowser()
try{
  for(const tag of ['gl','gpu']){
    if(process.env.ONLY&&process.env.ONLY!==tag)continue
    const page=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'})
    const errors=[],samples=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
    const press=k=>page.keyboard.press(k)
    const shot=name=>page.screenshot({path:root+'/'+tag+'-'+name+'.png'})
    const sample=async name=>{
      const row=await page.evaluate(name=>{
        const {state:f,mode,driver,backend,events}=JSON.parse(window.render_game_to_text())
        const {tick,rate,requested,phase,insertion,perigee,apogee,thrust,turns,cause,mass}=f
        return {name,wall:performance.now(),driver,backend,mode,tick,rate,requested,phase,insertion,
          perigee,apogee,thrust,mass,turns,cause,events:events.filter(e=>e.kind.startsWith('service-'))}
      },name)
      console.log(tag,name,row.mode,row.phase,row.tick,row.rate,row.thrust,row.insertion?.igniteIn??row.insertion?.deltaV??row.turns)
      samples.push(row)
      await writeFile(root+'/'+tag+'.json',JSON.stringify(samples,null,2))
      return row
    }
    const wait=(k,t)=>page.waitForFunction(([k,t])=>{
      const {state:f}=JSON.parse(window.render_game_to_text())
      if(k==='igniteIn'||k==='deltaV')return f.insertion?.[k]<=t&&f.rate===1
      if(k==='manual')return f.insertion?.manual===t
      return f[k]===t
    },[k,t],{timeout:60000,polling:45})
    await page.addInitScript(()=>{
      let active=null
      Object.defineProperty(navigator,'getGamepads',{value:()=>[active]})
      window.testButtons=key=>{
        active={connected:true,index:0,mapping:'standard',id:'Practice test',axes:[0,0,0,0],
          buttons:Array.from({length:17},(_,i)=>({pressed:i===key,value:Number(i===key)}))}
      }
    })
    const pad=key=>page.evaluate(button=>window.testButtons(button),key)
    const release=async()=>{
      await pad(-1)
      await page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok()))))
    }
    const input=async()=>tag==='gl'?pad(0):press('Enter')
    try{
      await page.goto(base+'/flight.html?practice=burn&mute&probe'+(tag==='gl'?'&backend=gl&quality=low':''))
      await page.locator('#phaseFly').click()
      await page.waitForFunction(()=>window.render_game_to_text&&document.querySelector('#loading').hidden&&
        document.querySelector('#burnFire').getBoundingClientRect().height>0)
      const start=await sample('handoff')
      assert.ok(start.insertion.manual&&start.rate===1&&start.insertion.igniteIn>35)
      await press('4')
      if(tag==='gl'){
        await pad(2)
        await page.waitForFunction(()=>document.querySelector('#notice').textContent.includes('Release the buttons'))
        await release()
        await page.waitForFunction(()=>document.querySelector('#notice').textContent.includes('Controller ready'))
        await pad(2);await wait('manual',false);await release()
        await pad(2);await wait('manual',true);await release()
      }
      await press('3')
      await wait('rate',5)
      const fast=await sample('warp')
      assert.equal(fast.requested,1000)
      assert.equal(fast.mode,'map')
      await wait('igniteIn',11.95)
      const cue=await sample('slowed')
      await shot('cue')
      await wait('igniteIn',.15)
      await input()
      await wait('phase','circularizing')
      const fired=await sample('ignition')
      if(tag==='gl')await release()
      assert.ok(fired.thrust===2200&&fired.insertion.manual)
      assert.ok((fired.wall-cue.wall)>9000)
      await press('4')
      await wait('rate',10)
      await shot('thrust')
      await wait('deltaV',2.98)
      const near=await sample('final')
      await shot('approach')
      await wait('deltaV',.04)
      await input()
      await wait('phase','qualifying')
      const cut=await sample('cutoff')
      if(tag==='gl')await release()
      assert.ok(cut.thrust===0&&cut.mass<fired.mass&&cut.perigee>fired.perigee)
      assert.ok((cut.wall-near.wall)>9000)
      assert.ok(cut.events.some(e=>e.kind==='service-start'&&Math.abs(Number(e.tick)-61257)<20))
      assert.ok(cut.events.some(e=>e.kind==='service-cutoff'&&Math.abs(Number(e.tick)-65793)<20))
      await wait('phase','orbit')
      const done=await sample('complete')
      assert.ok(done.turns>=1&&done.cause==='none')
      await shot('orbit')
      assert.deepEqual(errors,[])
    }catch(e){console.log(errors);await sample('failure');await shot('failure');throw e}
    finally{await page.close()}
  }
}finally{await browser.close()}
