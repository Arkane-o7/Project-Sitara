// Drive the real secondary circuit from the return desk after splashdown.
import {openBrowser} from './browser.mjs'
import check from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
const base=process.env.BASE??'http://127.0.0.1:4173'
const out=process.env.ART??'../artifacts/water/web'
await mkdir(out,{recursive:true})
const browser=await openBrowser()
try{
  for(const [tag,query,width,height] of [
    ['gpu','',1280,720],['gl','&quality=low&backend=gl',1024,576],
    ['night','',1280,720],['mobile','&quality=low&backend=gl',393,852]]){
    if(process.env.ONLY&&!process.env.ONLY.split(',').includes(tag))continue
    const touch=width<820
    const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch})
    page.setDefaultTimeout(90000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    const shot=async name=>page.screenshot({path:out+'/'+tag+'-'+name+'.png'})
    const key=k=>page.keyboard.press(k)
    const capture=ms=>page.evaluate(async t=>{
      await window.advanceTime(t)
      return JSON.parse(window.render_game_to_text())
    },ms)
    try{
      await page.goto(base+'/flight.html?manual&probe&mute'+query)
      await page.waitForFunction(()=>window.render_game_to_text&&document.querySelector('#loading').hidden)
      const night=tag==='night'
      await key('p')
      await page.locator('#phaseList button:first-child').waitFor({state:'visible'})
      await key(night?'3':'6')
      await key('Enter')
      const first=await capture(0),start=Number(first.state.tick)
      check.equal(start,night?5106282:245999)
      check.equal(first.state.phase,'afloat')
      check.equal(first.fabric.bags,0)
      check.equal(first.backend,query.includes('backend=gl')?'WebGL 2':'WebGPU')
      const shots=[]
      let last=0
      for(const t of [0,2,6,16,28,45,70,130,200,620,1800]){
        const {state,fabric,sea,eye,optics,memory}=await capture((t-last)*50)
        check.equal(Number(state.tick),start+t)
        if(t===0)check.equal(sea.revision,first.sea.revision)
        if(t>0)check.ok(sea.revision>shots.at(-1).sea.revision)
        check.equal((await capture(0)).sea.revision,sea.revision)
        const wet=state.sea.water
        const live=wet.floats.filter(v=>v.radius>0)
        check.equal(fabric.bags,live.length)
        check.ok(sea.visible&&Math.abs(sea.origin+wet.clearance)<.0003)
        if(t===6&&!night)check.ok(sea.spray>50,'Expected a visible impact fan')
        if(t>=70)check.equal(sea.spray,0,'Spray must fall out, even on a large step')
        if(t===6||t===70)check.deepEqual((await capture(0)).sea,sea,'Paused water changed')
        for(const b of live){
          const litres=4000*Math.PI*b.radius**3/3
          check.ok(Math.abs(litres-b.fill*(b.index<3?720:400))<.00001)
        }
        if(t>=620)check.equal(fabric.bags,6)
        check.deepEqual(errors,[])
        await shot(t)
        shots.push({t,state,fabric,sea,eye,optics,memory})
        if(t===2){
          await key('n')
          await capture(0)
          const button=page.locator('#returnChoices button').filter({hasText:'Backup floats'})
          check.ok(await button.isEnabled())
          if(touch)await button.tap()
          else {await button.focus();await key('Enter')}
          const sent=await capture(0)
          check.equal(sent.state.sequence,state.sequence+1)
          check.ok((await button.isDisabled())||!sent.state.returnDesk.options[1].enabled)
          await key('n')
          await capture(0)
        }
        last=t
      }
      if(!touch&&!night){
        await key('u')
        await page.locator('canvas').first().evaluate(el=>el.blur())
        for(const [index,width,height] of [[9,574,585],[10,1500,1125]]){
          await page.setViewportSize({width,height})
          await capture(0)
          await page.evaluate(i=>window.sitaraSurvey(i),index)
          const survey=await capture(0)
          check.equal(survey.fabric.bags,6)
          check.deepEqual(survey.state,shots.at(-1).state)
          check.deepEqual(errors,[])
          await page.screenshot({path:out+'/'+tag+(index===9?'-G10':'-G85')+'.png',
            clip:index===10?{x:412,y:322,width:930,height:803}:undefined})
        }
      }
      await writeFile(out+'/'+tag+'.json',JSON.stringify(shots))
      console.log(tag,shots.map(x=>x.fabric.bags).join(','),'bags. Final triangles',shots.at(-1).fabric.triangles)
    }catch(e){await shot('failure');console.log('Failed',tag,errors);throw e}
    finally{await page.close()}
  }
}finally{await browser.close()}
