// Simulate a standard controller port, never the pilot or its instruments.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'
import {keyboardDefaults,assign} from '../src/keyboard.ts'

const seated=process.env.SEAT==='1'
const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/verify/entry-input'+(seated?'-seat':'')
await mkdir(out,{recursive:true})
const browser=await openBrowser()
const rebinding=assign(keyboardDefaults(),'seat','b')
try{
  for(const tag of ['pad','rebind','off']){
    if(process.env.ONLY&&!process.env.ONLY.split(',').includes(tag))continue
    const page=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    page.setDefaultTimeout(60000)
    await page.addInitScript(({profile})=>{
      if(profile)localStorage.setItem('sitara.keyboard.1',JSON.stringify(profile))
      let port=null
      Object.defineProperty(navigator,'getGamepads',{value:()=>[port]})
      window.plug=(x,down)=>{
        port={mapping:'standard',index:0,id:'Standard test input',connected:true,axes:[x,0,0,0],
          buttons:Array.from({length:17},(_,i)=>({pressed:down===i,value:+(down===i)}))}
      }
    },{profile:tag==='pad'?null:{...rebinding,letters:tag==='rebind'}})
    const frame=(ms=0,x=null,down=-1)=>page.evaluate(async p=>{
      if(p.x!==null)window.plug(p.x,p.down)
      await window.advanceTime(p.ms)
      return JSON.parse(window.render_game_to_text()).state
    },{ms,x,down})
    const forecast=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()).landing)
    const key=async k=>{await page.keyboard.press(k);return frame()}
    const button=async selector=>{await page.locator(selector).click();return frame()}
    const option=async name=>{await page.getByRole('button',{name,exact:true}).click();return frame()}
    const angle=async (f,deg)=>assert.ok(Math.abs(f.entry.bankDemandDeg-deg)<1e-8,
      tag+' '+f.tick+' angle '+f.entry.bankDemandDeg+' expected '+deg)
    await page.goto(base+'/flight.html?manual&probe&mute&practice=entry&backend=gl&quality=low')
    await page.locator('#phasePicker').waitFor()
    assert.match(await page.locator('#phaseName').innerText(),/Atmospheric entry/)
    if(tag==='off')assert.doesNotMatch(await page.locator('#phaseHint').innerText(),/\b[QER]\b/)
    if(tag==='rebind')assert.match(await page.locator('#phaseHint').innerText(),/\bB\b/)
    await page.keyboard.press('Enter')
    await page.waitForFunction(()=>!document.querySelector('#phasePicker').open&&document.querySelector('#loading').hidden)
    const control=id=>seated?'#bezel button[data-order="'+id+'"]:visible':'#'+id
    const mode=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()).mode)
    if(seated){
      await page.locator('#camera').selectOption('seat')
      await frame()
      assert.equal(await mode(),'seat')
      const shortcut=await page.locator(control('bankLeft')).getAttribute('aria-keyshortcuts')
      assert.equal(shortcut,tag==='rebind'?'B A':tag==='off'?null:'Q A')
    }
    const initial=await frame()
    assert.equal(initial.phase,'entry')
    await angle(initial,0)
    if(tag==='pad'){
      await frame(0,0,0)
      await frame(0,0)
      await angle(await frame(0,-.99),15)
      await angle(await frame(50,-.99),15)
      await frame(0,0)
      await angle(await frame(0,-.99),30)
      await frame(0,0)
      await angle(await frame(0,.99),15)
      await frame(0,0)
      await angle(await frame(0,0,0),0)
      await frame(0,0)
    }else if(tag==='off'){
      assert.equal(await page.locator(control('bankLeft')).innerText(),seated?'LEFT':'Left')
      for(const k of ['q','b','e','d','a'])assert.deepEqual(await key(k),initial)
      await angle(await button(control('bankLeft')),15)
      await angle(await key('r'),15)
      await angle(await button(control('bankLevel')),0)
    }else{
      assert.equal(await page.locator(control('bankLeft')).innerText(),seated?'LEFT · B':'Left · B')
      for(let i=0;i<8;i++)await page.keyboard.press('b')
      await angle(await frame(),90)
      assert.ok(await page.locator(control('bankLeft')).isDisabled())
      await angle(await key('r'),0)
      for(let i=0;i<7;i++)await page.keyboard.press('d')
      await angle(await frame(),-90)
      assert.ok(await page.locator(control('bankRight')).isDisabled())
      await angle(await key('r'),0)
      await angle(await key('a'),15)
      await angle(await key('b'),30)
      await angle(await key('b'),45)
      const ack=await forecast()
      assert.ok(Math.abs(ack.goalDeg-45)<1e-8)
      const sample=await frame(950),next=await forecast()
      assert.ok(Number(sample.tick)-Number(next.tick)<40)
      if(ack.events===sample.events)assert.deepEqual(ack,next)
      const update=await frame(1100)
      assert.equal((await forecast()).tick,update.tick)
      const banked=await frame(147950)
      const estimate=await forecast()
      assert.equal(estimate.tick,banked.tick)
      assert.ok(estimate.hold.miss>banked.home.window.radius&&estimate.level.miss<banked.home.window.radius)
      assert.ok(banked.entry.blackout)
      await key('F5')
      await page.locator('#notice[data-saved="true"]').waitFor()
      const splash=await frame(850000)
      assert.equal(splash.phase,'afloat')
      assert.equal(await forecast(),undefined)
      if(seated&&await mode()!=='seat'){
        await page.locator('#camera').selectOption('seat')
        await frame()
      }
      await key('F8')
      await page.fill('#playhead',banked.tick)
      assert.deepEqual(await frame(),banked)
      assert.equal(await forecast(),undefined)
      assert.ok(!await page.locator('#bankLeft').isVisible())
      assert.ok(!await page.locator('#bezel').isVisible())
      assert.ok(!await page.locator('#flightPage').isVisible())
      await button('#fork')
      const child=await option('Fly from here')
      assert.notEqual(child.branch,banked.branch)
      assert.deepEqual(child.q,banked.q)
      await angle(child,45)
      assert.equal((await forecast()).branch,child.branch)
      if(seated){
        assert.equal(await mode(),'seat')
        const level=page.locator(control('bankLevel'))
        await level.focus()
        await angle(await key('Enter'),0)
      }else await angle(await key('r'),0)
      assert.deepEqual((await forecast()).hold,estimate.level)
      const revised=await frame(850000)
      assert.equal(revised.phase,'afloat')
      assert.notDeepEqual(revised.sea.strike,splash.sea.strike)
      assert.ok(revised.entry.maxG<splash.entry.maxG)
      assert.ok(splash.sea.strike.miss>splash.home.window.radius&&revised.sea.strike.miss<revised.home.window.radius)
      console.log('Miss at contact',splash.sea.strike.miss,revised.sea.strike.miss,'loads',splash.entry.maxG,revised.entry.maxG)
      await writeFile(out+'/branches.json',JSON.stringify({initial,banked,splash,child,revised}))
      await button('#log')
      assert.deepEqual(await option('Return to original branch'),splash)
      await button('#menu')
      assert.deepEqual(await option('Load saved flight'),banked)
      assert.deepEqual(await forecast(),estimate)
      await page.screenshot({path:out+'/restored.png'})
    }
    assert.deepEqual(errors,[])
    console.log(tag,'entry control verified')
    await page.close()
  }
}finally{await browser.close()}
