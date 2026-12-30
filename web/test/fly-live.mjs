import {openBrowser} from './browser.mjs'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'

const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/verify/pilot-live'
await mkdir(out,{recursive:true})
const only=process.env.ONLY?.split(',')
if(only)assert.ok(only.every(x=>['gl','gpu'].includes(x)),'ONLY supports gl,gpu')
if(process.env.SEGMENT)assert.ok(['launch','orbit','insertion'].includes(process.env.SEGMENT),'SEGMENT supports launch, insertion or orbit')
const browser=await openBrowser()
try{
  for(const phase of ['launch','insertion','orbit'])for(const tag of ['gl','gpu']){
    const orbit=phase==='orbit',service=phase==='insertion'
    if(process.env.SEGMENT&&process.env.SEGMENT!==phase)continue
    if(only&&!only.includes(tag))continue
    const page=await browser.newPage({viewport:{width:1280,height:800},hasTouch:true})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
    await page.addInitScript(()=>{
      let pad=null
      Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]})
      window.gamepad=(args)=>{
        pad=!args?null:{connected:true,mapping:'standard',index:0,id:'Test pad',
          axes:[...args.axes,0,0],buttons:Array.from({length:17},(_,i)=>({pressed:i===args.key,value:+(i===args.key)}))}
      }
    })
    const url=base+'/flight.html?mute&probe'+(tag==='gl'?'&quality=low&backend=gl':'')
    const state=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()).state)
    const ready=()=>page.waitForFunction(()=>window.render_game_to_text&&document.querySelector('#loading').hidden)
    const stick=want=>page.waitForFunction(({axes,orbit})=>{
      const s=JSON.parse(window.render_game_to_text()).state
      return (orbit?s.steering:s.pilot)?.stick?.every((x,i)=>Math.sign(x)===axes[i])
    },{axes:want,orbit},{timeout:6000})
    const neutral=()=>stick([0,0,0])
    const gamepad=async(key=-1,axes=[0,0])=>page.evaluate(args=>window.gamepad(args),{key,axes})
    const touch=await page.context().newCDPSession(page)
    const point=(type,touchPoints=[])=>touch.send('Input.dispatchTouchEvent',{type,touchPoints})
    await page.goto(url)
    await ready()
    if(service){
      await page.keyboard.press('p')
      await page.locator('#phasePicker').waitFor()
      await page.keyboard.press('9')
      await page.locator('#phaseFly').click()
      await page.locator('#authority').waitFor()
      await page.keyboard.press('r')
      await page.locator('#guidance').waitFor()
      const s=await state()
      assert.equal(s.phase,'transfer')
      assert.ok(s.insertion.jetControl&&s.insertion.manual)
      assert.equal(s.authority,1)
    }else if(orbit){
      await page.keyboard.press('p')
      await page.locator('#phaseFly').click()
      await page.locator('#authority').waitFor()
      await page.keyboard.press('r')
      await page.locator('#slewReadings').waitFor()
      assert.equal((await state()).requested,1)
      assert.equal((await state()).steering.mode,'hold')
    }else{
      await page.keyboard.press('f')
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.met>=1)
      assert.equal((await state()).authority,1)
    }
    const button=page.locator('[data-axis="d"]')
    const {x,y,width,height}=await button.boundingBox()
    await point('touchStart',[{x:x+width/2,y:y+height/2,id:1}])
    await stick([0,1,0])
    await point('touchEnd')
    await neutral()
    await page.keyboard.down('w')
    await stick([1,0,0])
    await page.keyboard.press('F5')
    await page.locator('#notice[data-saved="true"]').waitFor({state:'visible'})
    const saved=await state()
    await page.keyboard.up('w')
    await neutral()
    await page.reload()
    await ready()
    await page.locator('#resume').click()
    await neutral()
    const loaded=await state()
    if(orbit){
      assert.equal(loaded.steering.mode,'hold')
      assert.equal(loaded.requested,1)
      assert.ok(loaded.steering.spentKg>0)
    }else{
      assert.equal(loaded.authority,1)
      if(service){
        assert.ok(loaded.insertion.jetControl&&loaded.insertion.manual)
        assert.equal(loaded.phase,'transfer')
      }
    }
    assert.equal(await page.evaluate(()=>JSON.parse(window.render_game_to_text()).mode),'chase')
    assert(loaded.met>0&&Math.abs(loaded.met-saved.met)<2)
    await gamepad(0)
    await page.waitForFunction(()=>document.querySelector('#notice').textContent.includes('Release the buttons'))
    await gamepad()
    await page.waitForFunction(()=>document.querySelector('#notice').textContent.includes('Controller ready'))
    await gamepad(-1,[-.4,-.7])
    await stick([1,-1,0])
    const pad=(await state())[orbit?'steering':'pilot'].stick
    assert(Math.abs(pad[0])>Math.abs(pad[1])&&Math.abs(pad[0])<1)
    await page.evaluate(()=>window.gamepad(null))
    await neutral()
    await page.keyboard.down('q')
    await stick([0,0,-1])
    await page.keyboard.press('Space')
    await page.keyboard.up('q')
    await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.paused)
    await neutral()
    const frozen=await state()
    await page.screenshot({path:out+'/'+tag+(phase==='launch'?'':'-'+phase)+'-paused.png'})
    assert.deepEqual(await state(),frozen)
    await page.keyboard.press('Space')
    await page.waitForFunction(t=>JSON.parse(window.render_game_to_text()).state.met>t,frozen.met)
    await page.keyboard.press('F8')
    await page.waitForFunction(()=>!!JSON.parse(window.render_game_to_text()).replay)
    await page.keyboard.press('F8')
    await page.waitForFunction(()=>!JSON.parse(window.render_game_to_text()).replay)
    await neutral()
    assert.deepEqual(errors,[])
    console.log(tag,phase,'real clock, touch, handheld input save, neutral resume, simulated pad',pad,'disconnect, pause, resume and review')
    await page.close()
  }
}finally{await browser.close()}
