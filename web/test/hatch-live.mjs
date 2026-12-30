// Hold up the first cockpit submission after the real boarding command.
// A slow shader must not consume the player's turn into the seat.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'
import {tracePipelines} from './pipeline-cost.mjs'
const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/verify/hatch-live'
const cases=process.env.ONLY?.split(',')??['gl','gpu']
assert(cases.every(tag=>['gl','gpu'].includes(tag)))
await mkdir(out,{recursive:true})
const browser=await openBrowser()
try{
  for(const tag of cases){
    const page=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'no-preference'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error'||/validation error|shader error/i.test(m.text()))errors.push(m.text())})
    const see=fn=>page.waitForFunction(fn,undefined,{timeout:60000})
    await tracePipelines(page)
    await page.addInitScript(gpu=>{
      const driver=gpu?window.GPUQueue.prototype:WebGL2RenderingContext.prototype
      const name=gpu?'submit':'drawElements',send=driver[name]
      if(!gpu){
        const wait=driver.clientWaitSync
        window.fences=0
        driver.clientWaitSync=function(...args){
          if(window.cost)window.fences++
          return wait.apply(this,args)
        }
      }
      driver[name]=function(...args){
        if(window.delaySeat&&(document.getElementById('camera').value==='seat'||!document.getElementById('loading').hidden)){
          window.delaySeat=false
          driver[name]=send
          const start=performance.now()
          while(performance.now()-start<650){}
          window.cost=performance.now()-start
        }
        return send.apply(this,args)
      }
    },tag==='gpu')
    await page.goto(base+'/flight.html?arm=1&probe&mute&'+(tag==='gpu'?'quality=high':'quality=low&backend=gl'))
    await page.locator('#begin').click({timeout:60000})
    await see(()=>document.getElementById('loading').hidden&&JSON.parse(window.render_game_to_text()).mode==='walk')
    await page.keyboard.down('w')
    await see(()=>JSON.parse(window.render_game_to_text()).state.access.zone==='hatch')
    await page.keyboard.up('w')
    await see(()=>JSON.parse(window.render_game_to_text()).state.access.heading===-1)
    await page.keyboard.press('o')
    await see(()=>{
      const a=JSON.parse(window.render_game_to_text()).state.access
      return !a.door&&!a.sealed&&a.travel===1
    })
    await page.evaluate(()=>{
      window.delaySeat=true
      const rows=[]
      const sample=()=>{
        const {state:s,eye,events,mode,backend}=JSON.parse(window.render_game_to_text())
        if(s.boarded&&mode==='seat'&&document.getElementById('loading').hidden){
          const event=events.find(e=>e.kind==='crew-seated')
          rows.push({tick:Number(s.tick),at:performance.now(),seated:Number(event.tick),eye,rate:s.rate,
            pipelines:window.takeCosts().pipelines})
          if(rows.at(-1).tick>=rows[0].seated+42){
            window.passage={backend,rows,delay:window.cost,fences:window.fences}
            return
          }
        }
        requestAnimationFrame(sample)
      }
      requestAnimationFrame(sample)
    })
    await page.keyboard.press('f')
    await see(()=>window.passage)
    const result=await page.evaluate(()=>window.passage)
    const {backend,rows,delay}=result
    await writeFile(out+'/'+tag+'.json',JSON.stringify(result))
    const ticks=new Set(rows.map(r=>r.tick-r.seated))
    const first=rows[0],last=rows.at(-1)
    const jump=Math.max(...rows.slice(1).map((r,i)=>r.tick-rows[i].tick))
    console.log(tag,'delay',delay,'first',first.tick,'seated',first.seated,'unique',ticks.size,'jump',jump,
      'span',Math.round(last.at-first.at))
    console.log(tag,'new programs by transition tick',rows.slice(1).filter(r=>r.pipelines).map(r=>[r.tick-r.seated,r.pipelines]))
    assert.equal(backend,tag==='gl'?'WebGL 2':'WebGPU')
    assert(delay>=650,'No controlled delay')
    if(tag==='gl')assert(result.fences>0,'WebGL must finish the prepared view before the crossing')
    assert.equal(first.tick,first.seated)
    assert(rows.every(r=>r.rate===1))
    assert(jump<=3,'A first cockpit wait skipped part of the crossing')
    assert(Math.abs(last.tick-first.tick-(last.at-first.at)/50)<3)
    assert(Math.hypot(...last.eye.map((v,i)=>v-first.eye[i]))>1)
    await page.keyboard.press('b')
    await see(()=>JSON.parse(window.render_game_to_text()).state.access.restraints===7)
    await page.keyboard.press('o')
    await see(()=>JSON.parse(window.render_game_to_text()).state.access.sealed)
    await page.screenshot({path:out+'/'+tag+'-sealed.jpg',quality:90})
    assert.deepEqual(errors,[])
    await page.close()
  }
}finally{await browser.close()}
