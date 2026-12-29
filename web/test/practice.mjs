// Drive the visible exercise through save and reload. Reference comes
// from uninterrupted commands in the current native pilot.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdir,writeFile} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'
import {checkLayout} from './pilot-layout.mjs'
const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/verify/practice'
const commands=['cmd 0 1 1 1 1 0','cmd 0 2 1 1 2 0','cmd 0 3 1 3 3 0',
  'advance 20000 0','cmd 20000 4 1 5 61 1','advance 60357 0','advance 61257 0',
  'cmd 61257 5 1 5 61 2','advance 62000 0','save','advance 65793 0','cmd 65793 6 1 5 61 3','advance 178142 0']
const reference=execFileSync(process.env.NATIVE_PILOT??'../build/native/pilot',[],
  {input:commands.join('\n')+'\n',encoding:'utf8'}).trim().split('\n').map(s=>JSON.parse(s))
assert.equal(reference.length,commands.length)
for(const r of reference)assert.equal(r.result,0)
await mkdir(out,{recursive:true})
const browser=await openBrowser()
try{
  for(const [tag,w,h] of [['gl',1280,720],['gpu',1440,900],['compact',1024,576],['phone',393,852],
    ['small',320,568],['side',667,375],['short',568,320]]){
    if(process.env.ONLY&&!process.env.ONLY.split(',').includes(tag))continue
    const touch=w<800,errors=[]
    const page=await browser.newPage({viewport:{width:w,height:h},hasTouch:touch,isMobile:touch,reducedMotion:'reduce'})
    page.setDefaultTimeout(16000)
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
    const shot=name=>page.screenshot({path:out+'/'+tag+'-'+name+'.png'})
    const key=letter=>page.keyboard.press(letter)
    const tap=id=>page.locator('#'+id)[touch?'tap':'click']()
    const frame=(tick=0)=>page.evaluate(async tick=>{
      const read=()=>JSON.parse(window.render_game_to_text())
      await window.advanceTime(0)
      const n=tick?tick-Number(read().state.tick):0
      if(n<0)throw Error('Missed requested flight tick')
      if(n)await window.advanceTime(n*50)
      return read()
    },tick)
    const url=base+'/flight.html?manual&mute&probe'+(tag==='gpu'?'':'&backend=gl&quality=low')
    const open=async suffix=>{
      await page.goto(url+suffix)
      await page.waitForFunction(()=>window.render_game_to_text&&document.querySelector('#loading').hidden)
    }
    const fire=()=>touch?tap('burnFire'):key('Enter')
    try{
      const linked=['gpu','phone','short'].includes(tag)
      await open(linked?'&practice=burn':'')
      if(!linked)await (touch?tap('chooseStart'):key('p'))
      const panel=page.locator('#phasePicker')
      await panel.waitFor()
      const items=panel.locator('#phaseList button')
      assert.equal(await items.count(),10)
      if(!linked)await (touch?items.nth(8).tap():key('9'))
      assert.match(await panel.locator('#phaseName').innerText(),/Practice insertion/i)
      assert.match(await panel.locator('#phaseTrack').innerText(),/Pilot exercise/i)
      await shot('card')
      const bounds=await panel.evaluate(e=>[e.contains(document.activeElement),e.scrollWidth<=e.clientWidth,
        ...[...e.querySelectorAll('button')].map(b=>b.getBoundingClientRect().height>=43.99&&b.scrollWidth<=b.clientWidth+1)])
      assert.ok(bounds.every(Boolean),tag+' '+JSON.stringify(bounds))
      const hit=await page.locator('#phaseFly').evaluate(button=>{
        const r=button.getBoundingClientRect()
        return {x:r.x,y:r.y,bottom:r.bottom,hit:button.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}
      })
      assert.ok(hit.hit&&hit.bottom<=h+.25,tag+' Start here obscured '+JSON.stringify(hit))
      await (touch?tap('phaseFly'):key('Enter'))
      await page.waitForFunction(()=>document.querySelector('#phasePicker').open===false&&document.querySelector('#loading').hidden)
      const f=await frame()
      assert.equal(f.mode,'chase')
      assert.deepEqual(f.state,reference[5].state)
      assert.deepEqual(f.events,reference.slice(0,6).flatMap(s=>s.events))
      assert.ok(await page.locator('#burnFire').isVisible())
      await shot('start')
      await checkLayout(page,tag+' start')
      await frame(61257)
      await fire()
      const active=await frame(62000)
      assert.deepEqual(active.state,reference[8].state)
      if(touch){
        await tap('menu')
        await page.getByRole('button',{name:'Save on this device',exact:true}).tap()
      }else await key('F5')
      await frame()
      assert.equal(await page.evaluate(()=>localStorage.getItem('sitara.rehearsal.1')),reference[9].save)
      await open('')
      await tap('resume')
      const back=await frame()
      assert.equal(back.mode,'chase')
      assert.deepEqual(back.state,active.state)
      await shot('resume')
      await checkLayout(page,tag+' resumed')
      await frame(65793)
      await fire()
      const done=await frame(178142)
      assert.deepEqual(done.state,reference.at(-1).state)
      assert.equal(done.state.phase,'orbit')
      await writeFile(out+'/'+tag+'.json',JSON.stringify([f,active,done].map(({mode,state:s})=>
        ({tick:s.tick,phase:s.phase,mode,rate:s.rate,burn:s.insertion,perigee:s.perigee,apogee:s.apogee}))))
      assert.deepEqual(errors,[])
      console.log(tag,f.backend,linked?'link':'picker','pilot practice, mid-burn save, resume and orbit match full flight')
    }catch(e){await shot('failure');console.error(tag,errors);throw e}
    finally{await page.close()}
  }
}finally{await browser.close()}
