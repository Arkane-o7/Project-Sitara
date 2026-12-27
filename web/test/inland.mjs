// Exercise the ordinary countdown and the terminal inland branch. No
// injected state or drill winds. Keep the original available throughout.
import {chromium} from 'playwright'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import check from 'node:assert/strict'
const base=process.env.BASE??'http://127.0.0.1:4173'
const art=process.env.ART??'../artifacts/inland/web'
const ref=JSON.parse(await readFile(process.env.REF??'../artifacts/rail/escape/native/flight.json','utf8')).inland
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']})
try{
  await mkdir(art,{recursive:true})
  for(const [tag,width,height,query] of [
    ['gpu',1280,720,''],['gl',1024,576,'&backend=gl&quality=low'],
    ['touch',393,852,'&quality=low'],['small',320,568,'&quality=low&backend=gl']]){
    if(process.env.ONLY&&!process.env.ONLY.split(',').includes(tag))continue
    const touch=width<700
    const p=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch})
    p.setDefaultTimeout(16000)
    const errors=[]
    p.on('pageerror',e=>errors.push(e.message))
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    const advance=async(ticks=0)=>p.evaluate(async t=>{
      await window.advanceTime(t*50)
      return JSON.parse(window.render_game_to_text())
    },ticks)
    const click=async locator=>{
      await (typeof locator==='string'?p.locator(locator):locator)[touch?'tap':'click']()
      return advance()
    }
    const press=async(key,selector)=>{
      if(touch)return click(selector)
      await p.keyboard.press(key)
      return advance()
    }
    const button=name=>click(p.getByRole('button',{name,exact:true}))
    const shot=async name=>{
      const bad=await p.evaluate(()=>{
        const bad=[]
        if(scrollX||document.documentElement.scrollWidth>innerWidth+1)bad.push('overflow')
        const d=document.querySelector('dialog[open]')
        if(d){
          if(!d.contains(document.activeElement))bad.push('focus')
          if(d.scrollWidth>d.clientWidth+1)bad.push('dialog')
          for(const n of d.querySelectorAll('button,h2,p')){
            const b=n.getBoundingClientRect()
            if(b.width&&(b.left<-.5||b.right>innerWidth+.5||n.scrollWidth>n.clientWidth+1))bad.push(n.textContent)
          }
        }
        return bad
      })
      check.deepEqual(bad,[],name+' '+JSON.stringify(bad))
      await p.screenshot({path:art+'/'+tag+'-'+name+'.png'})
    }
    try{
      await p.goto(base+'/flight.html?manual&probe&mute'+query)
      await p.waitForFunction(()=>window.render_game_to_text&&document.querySelector('#loading').hidden)
      await click('#begin')
      for(let i=0;i<3;i++)await click('#primary')
      check.equal((await advance(1060)).state.met,-7)
      const hold=await press('h','#primary')
      check.equal(hold.state.hold,true)
      check.equal(hold.state.windSetting,3)
      await press('n','#returnOpen')
      const choice='#returnChoices button:first-child'
      await press('Enter',choice)
      check.deepEqual((await advance()).state,hold.state)
      const fire=await press('Enter',choice)
      check.equal(fire.state.phase,'escape')
      await press('n','#returnBack')
      await advance(Number(ref.tick)-1060-5)
      await shot('approach')
      const ended=await advance(6)
      check.deepEqual(ended.state,ref)
      check.equal(ended.state.terrain.surface,'land')
      check.equal(ended.state.cause,'land-impact')
      check.ok(!ended.events.find(e=>e.kind==='splashdown'))
      check.equal(ended.state.recovery.first,null)
      check.deepEqual((await advance(20)).state,ended.state)
      const readings=await p.locator('#channels').innerText()
      check.doesNotMatch(readings,/perigee|stack mass/i)
      check.match(readings,/terrain/i)
      check.ok(readings.includes(ref.terrain.height.toFixed(2)))
      check.ok(readings.includes(Math.abs(ref.vertical).toFixed(2)))
      await shot('impact')
      await click('#log')
      check.match(await p.locator('#body').innerText(),/capsule reached land/i)
      await shot('report')
      await button('Return to the escape decision')
      await shot('confirm')
      check.deepEqual((await button('Cancel')).state,ref)
      await button('Return to the escape decision')
      const fork=await button('Save flight and return to hold')
      check.deepEqual(fork.state,{...hold.state,branch:2})
      check.deepEqual(fork.events,hold.events)
      await shot('held')
      await press('h','#primary')
      const ascent=await advance(140)
      check.equal(ascent.state.phase,'ascent')
      check.equal(ascent.state.firing,3)
      check.equal(ascent.state.branch,2)
      await shot('launch')
      await click('#log')
      const original=await button('Return to original branch')
      check.deepEqual(original.state,ref)
      check.deepEqual(original.events,ended.events)
      await shot('original')
      await writeFile(art+'/'+tag+'.json',JSON.stringify({ended,hold,fork,ascent}))
      check.deepEqual(errors,[])
      console.log(tag,ended.backend,ended.state.tick,ended.state.events,'events, cancel, retry, ignition and restored original')
    }catch(e){
      console.error(tag,errors)
      await p.screenshot({path:art+'/'+tag+'-failure.png'})
      throw e
    }finally{await p.close()}
  }
}finally{await browser.close()}
