// Drive the visible phase chooser. Never inject physical state.
import {openBrowser} from './browser.mjs'
import check from 'node:assert/strict'
import {mkdir,readFile} from 'node:fs/promises'

const base=process.env.BASE??'http://127.0.0.1:4173'
const out=process.env.ART??'../artifacts/starts/web'
const ref=process.env.REF??'../artifacts/starter/native'
const saved=await readFile(process.env.SAVED??'../artifacts/validated-short/native/orbit.sitara','utf8')
const slot='sitara.rehearsal.1'
await mkdir(out,{recursive:true})
const browser=await openBrowser()
try {
  for(const [tag,query,width,height,ids] of [
    ['gpu','',1280,720,[1,2,3,4,5,6,7,8]],
    ['gl','&quality=low&backend=gl',1024,576,[5,7,8]],
    ['touch','&quality=low',393,852,[3,5]],
    ['small','&quality=low&backend=gl',320,568,[6,8]],
    ['side','&quality=low&backend=gl',667,375,[1]]]){
    if(process.env.ONLY&&!process.env.ONLY.split(',').includes(tag))continue
    const touch=width<820,page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch})
    page.setDefaultTimeout(60000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    const shot=async name=>page.screenshot({path:out+'/'+tag+'-'+name+'.png'})
    const click=selector=>page.locator(selector)[touch?'tap':'click']({timeout:5000})
    const key=k=>page.keyboard.press(k)
    const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
    const stored=()=>page.evaluate(k=>localStorage.getItem(k),slot)
    const wait=()=>page.evaluate(()=>window.advanceTime(0))
    const visible=async selector=>page.locator(selector).waitFor({state:'visible'})
    const fit=async selector=>{
      const bad=await page.locator(selector).evaluate(d=>{
        const misses=[]
        if(d.open&&!d.contains(document.activeElement))misses.push('focus')
        if(document.documentElement.scrollWidth>visualViewport.width+.5||d.scrollWidth>d.clientWidth+.5)misses.push('width')
        for(const n of d.querySelectorAll('button,a,progress,h2,h3,p')){
          const r=n.getBoundingClientRect()
          if(!r.width)continue
          if(r.x<-.5||r.right>visualViewport.width+.5||n.scrollWidth>n.clientWidth+1)misses.push([n.id,'clip',r.x,r.right])
          if(n.matches('button,a')&&(r.width<43.9||r.height<43.9))misses.push([n.id,'size'])
        }
        return misses
      })
      check.deepEqual(bad,[],tag+' '+selector+' '+JSON.stringify(bad))
    }
    try{
      for(const id of ids){
        await page.goto(base+'/flight.html?manual&probe&mute'+query)
        await page.waitForFunction(()=>window.render_game_to_text&&document.querySelector('#loading').hidden)
        if(id===ids[0]){
          await page.evaluate(([k,s])=>localStorage.setItem(k,s),[slot,saved])
          await page.reload()
          await page.waitForFunction(()=>window.render_game_to_text&&document.querySelector('#loading').hidden)
          await shot('home')
          await fit('#home')
        }
        const live=await read()
        const want=JSON.parse(await readFile(ref+'/'+id+'.json','utf8'))
        check.equal(want.state.model,live.state.model,
          'Wrong phase reference revision. Set REF to starts/native for this build.')
        check.equal(saved.split(' ',2)[1],live.state.model,
          'Wrong saved rehearsal revision. Set SAVED to early/native/orbit.sitara for this build.')
        check.equal(live.backend,query.includes('backend=gl')?'WebGL 2':'WebGPU')
        check.ok(await page.locator('#chooseStart').isVisible(),'title phase shortcut')
        if(touch)await click('#chooseStart')
        else await key('p')
        await visible('#phasePicker')
        await visible('#phaseList button:first-child')
        check.equal(await page.locator('#phaseList button').count(),10)
        if(id===ids[0]){
          await shot('choose')
          await fit('#phasePicker')
          if(touch)await click('#phaseList button:nth-child(2)')
          else await key('ArrowDown')
          await click('#phaseFly')
          await visible('#loadFlight')
          await page.waitForFunction(()=>document.querySelector('#startMeter').value>0)
          await shot('loading')
          await fit('#loadFlight')
          if(touch)await click('#startCancel')
          else await key('Escape')
          await wait()
          const old=await read()
          check.deepEqual(old.state,live.state)
          check.deepEqual(old.events,live.events)
          check.equal(old.mode,'title')
          check.equal(await stored(),saved)
          check.ok(await page.locator('#phasePicker').isVisible())
        }
        if(touch)await click('#phaseList button:nth-child('+id+')')
        else await key(String(id))
        await fit('#phasePicker')
        await shot('card'+id)
        check.match(await page.locator('#phaseTrack').innerText(),id===5||id===6||id===8?/exercise/i:/nominal/i)
        if(touch)await click('#phaseFly')
        else await key('Enter')
        await wait()
        const result=await read()
        check.notEqual(result.mode,'title')
        check.deepEqual(result.state,want.state)
        check.deepEqual(result.events,want.events)
        check.equal(await stored(),saved)
        await shot('flight'+id)
        check.deepEqual(errors,[])
        console.log(tag,id,result.state.phase,result.state.tick,result.state.events,'events, manual recording preserved')
      }
    }catch(e){await shot('failure');console.log('Failed',tag,errors);throw e}
    finally{await page.close()}
  }
}finally{await browser.close()}
