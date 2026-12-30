// Matched gameplay inserts at 20 Hz. These use the public phase picker,
// live seat cameras and work controls. No synthetic camera paths.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'
import {checkQuiet,recorder} from './motion-capture.mjs'

const out=process.env.ART??'../artifacts/mission-inserts'
const base=process.env.BASE??'http://127.0.0.1:4380'
await mkdir(out,{recursive:true})
const browser=await openBrowser()
const references=new Map()
try{
  for(const [tier,quality] of [['gpu','high'],['gl','low&backend=gl']]){
    if(process.env.ONLY&&process.env.ONLY!==tier)continue
    const page=await browser.newPage({viewport:{width:1280,height:720}})
    const failures=[],log=[]
    page.on('pageerror',e=>failures.push(e.message))
    page.on('console',m=>{if(m.type()==='error'||/shader error|validation error/i.test(m.text()))failures.push(m.text())})
    page.setDefaultTimeout(60000)
    const film=recorder(page,out+'/'+tier)
    const key=k=>page.keyboard.press(k)
    const advance=n=>page.evaluate(async n=>{
      await window.advanceTime(n*50)
      const {state:f,mode,eye,backend,resolution,optics}=JSON.parse(window.render_game_to_text())
      return {tick:Number(f.tick),phase:f.phase,r:f.r,q:f.q,mode,eye,backend,resolution,optics}
    },n)
    const open=async shot=>{
      await page.goto(base+'/flight.html?manual&probe&mute&isolated&quality='+quality+(shot?'&shot='+shot:''))
      if(shot)await page.click('#phaseFly')
      await page.waitForFunction(()=>window.advanceTime&&document.querySelector('#loading').hidden)
      if(shot)await advance(0)
    }
    const take=async(name,count)=>{
      const start=await advance(0)
      await page.locator('#notice').waitFor({state:'hidden',timeout:7000})
      assert.equal(await page.locator('#hud').isVisible(),false)
      for(let i=0;i<count;i++){
        if(i%20===0)checkQuiet()
        const shot=await advance(1)
        assert.equal(shot.tick,start.tick+i+1,name+' stalled')
        assert.equal(shot.backend,tier==='gpu'?'WebGPU':'WebGL 2')
        assert.deepEqual(shot.resolution,[1280,720])
        const pose=[shot.tick,shot.phase,shot.r,shot.q,shot.mode,shot.eye,shot.optics]
        const id=name+'-'+i
        if(references.has(id))assert.deepEqual(pose,references.get(id))
        else references.set(id,pose)
        log.push({name,...shot})
        if(i===Math.floor(count/2))await page.screenshot({path:out+'/'+tier+'-'+name+'.png'})
        await film.frame()
        assert.deepEqual(failures,[])
      }
      console.log(tier,name,start.tick+1,log.at(-1).tick)
    }
    try{
      await open()
      await key('a')
      await page.locator('#phasePicker').waitFor({state:'visible'})
      await key('1')
      await key('Enter')
      await advance(0)
      await key('u')
      await key('Enter')
      await key('Enter')
      await take('assembly',60)
      await open()
      await page.click('#fly')
      await advance(0)
      await key('v')
      await key('u')
      await advance(2826)
      await key('Enter')
      await advance(42)
      await key('Shift+x')
      await key('Shift+x')
      assert.equal((await advance(0)).mode,'centreCrew')
      await take('portrait',60)
      await open('orbit')
      await take('orbit',60)
      // The recovery bookmark is a completed mission. Enter via the tow
      // and fly the winch, stern gate and pressure sequence before filming.
      await open()
      await key('p')
      await page.locator('#phasePicker').waitFor({state:'visible'})
      await key('4')
      await key('Enter')
      await page.locator('#returnPanel').waitFor()
      for(const [tick,label] of [[5136220,'Transfer to ship'],[5136435,'Haul in'],
        [5139417,'Latch fixture'],[5139417,'Close stern gate'],[5139777,'Drain well'],
        [5144522,'Equalize pressure'],[5144618,'Open hatch'],[5144658,'Assist right seat']]){
        const before=await advance(0)
        assert.equal((await advance(tick-before.tick)).tick,tick)
        const selected=page.locator('#returnChoices button.chosen')
        for(let i=0;i<5&&!(await selected.innerText()).includes(label);i++){
          await key('ArrowDown')
          await advance(0)
        }
        assert.ok((await selected.innerText()).includes(label),label)
        assert.equal(await selected.getAttribute('aria-disabled'),'false')
        const sequence=await page.evaluate(()=>JSON.parse(window.render_game_to_text()).state.sequence)
        await key('Enter')
        await advance(0)
        assert.equal(await page.evaluate(()=>JSON.parse(window.render_game_to_text()).state.sequence),sequence+1,label)
      }
      await key('n')
      await key('u')
      await advance(287)
      assert.equal(await page.evaluate(()=>JSON.parse(window.render_game_to_text()).state.recovery.view.shot.subject),'egress')
      await take('handover',60)
    }finally{await film.close()}
    await film.publish(240)
    await writeFile(out+'/'+tier+'.json',JSON.stringify(log))
    await page.close()
  }
}finally{await browser.close()}
