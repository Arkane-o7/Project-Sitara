// Drive the visible exercise through save and reload. Reference comes
// from uninterrupted commands in the current native pilot.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdir,writeFile} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'
import {checkLayout} from './pilot-layout.mjs'
const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/verify/upper'
const commands=['cmd 0 1 1 1 1 0','cmd 0 2 1 1 2 0','cmd 0 3 1 3 3 0','cmd 0 4 1 1 12 1',
  'advance 16000 0','cmd 16000 5 1 2 64 1','advance 17109 0','advance 17489 0','save',
  'advance 17509 0','cmd 17509 6 1 2 64 2','advance 178142 0']
const reference=execFileSync(process.env.NATIVE_PILOT??'../build/native/pilot',[],
  {input:commands.join('\n')+'\n',encoding:'utf8'}).trim().split('\n').map(s=>JSON.parse(s))
assert.equal(reference.length,commands.length)
for(const r of reference)assert.equal(r.result,0)
const sizes={gl:[1280,720],gpu:[1920,1080],mid:[1024,576],tablet:[768,1024],
  phone:[393,852],small:[320,568],side:[667,375],short:[568,320]}
const cases=process.env.ONLY?.split(',')??Object.keys(sizes)
assert.ok(cases.length&&cases.every(t=>Object.hasOwn(sizes,t)))
await mkdir(out,{recursive:true})
const browser=await openBrowser()
try{
  for(const tag of cases){
    const [w,h]=sizes[tag]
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
      await open(linked?'&practice=upper':'')
      if(!linked)await (touch?tap('chooseStart'):key('p'))
      const panel=page.locator('#phasePicker')
      await panel.waitFor()
      const items=panel.locator('#phaseList button')
      assert.equal(await items.count(),10)
      if(!linked)await (touch?items.nth(9).tap():key('0'))
      assert.match(await panel.locator('#phaseName').innerText(),/Practice cutoff/i)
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
      assert.deepEqual(f.state,reference[6].state)
      assert.deepEqual(f.events,reference.slice(0,7).flatMap(s=>s.events))
      assert.ok(await page.locator('#burnFire').isVisible())
      await shot('start')
      const fit=async name=>{
        await checkLayout(page,tag+' '+name)
        const gaps=await page.evaluate(()=>{
          const box=document.querySelector('#procedure')
          if(box.hidden)return []
          const rect=box.getBoundingClientRect()
          return [...box.querySelectorAll('button')].flatMap(el=>{
            const r=el.getBoundingClientRect()
            if(!r.height)return []
            return r.x>=rect.x&&r.y>=rect.y&&r.bottom<=rect.bottom&&r.right<=rect.right?[]:
              [[el.id||el.dataset.axis,Math.round(rect.bottom-r.bottom)]]
          })
        })
        assert.deepEqual(gaps,[],name+' clipped action')
      }
      await fit('start')
      assert.match(await page.locator('#burnTitle').innerText(),/C32-G/i)
      const active=await frame(17489)
      assert.deepEqual(active.state,reference[7].state)
      assert.equal(active.state.rate,.25)
      await shot('near')
      await fit('near')
      if(touch){
        await tap('menu')
        await page.getByRole('button',{name:'Save on this device',exact:true}).tap()
      }else await key('F5')
      await frame()
      assert.equal(await page.evaluate(()=>localStorage.getItem('sitara.rehearsal.1')),reference[8].save)
      await open('')
      await tap('resume')
      const back=await frame()
      assert.equal(back.mode,'chase')
      assert.deepEqual(back.state,active.state)
      if(tag==='gl'||tag==='gpu'){
        await key('F2')
        assert.ok((await frame()).capture.photo)
        assert.deepEqual((await frame(17509)).state,active.state)
        await key('Escape')
        assert.deepEqual((await frame()).state,active.state)
        const offset=tag==='gl'?-20:20
        await frame(17509+offset)
        await fire()
        const missed=await frame(185000)
        assert.equal(missed.state.cause,'insertion-outside-band')
        assert.match(await page.locator('#reviewTurn').innerText(),/cutoff/i)
        await shot('miss')
        await tap('reviewTurn')
        const review=await frame()
        assert.ok(review.replay&&review.state.upper.manual)
        assert.equal(Number(review.state.tick),17109+Math.min(0,offset))
        assert.equal(await page.locator('#serviceBurn').isVisible(),false)
        await tap('fork')
        await page.getByRole('button',{name:'Fly from here',exact:true}).click()
        const retry=await frame()
        assert.equal(retry.mode,'chase')
        assert.ok(retry.state.branch===2&&retry.state.upper.manual)
        await shot('retry')
      }
      const map=async()=>{
        await page.locator('#camera').selectOption((await frame()).mode==='map'?'chase':'map')
        return frame()
      }
      assert.equal((await map()).mode,'map')
      await shot('map')
      await checkLayout(page,tag+' map')
      const stay=['gpu','phone','side','small'].includes(tag)
      if(!stay)assert.equal((await map()).mode,'chase')
      const edge=await frame(17509)
      await shot('cue')
      await fit('cue')
      assert.equal(edge.state.upper.deltaV,reference[9].state.upper.deltaV)
      assert.equal(edge.state.thrust,215746.3)
      assert.equal(edge.state.rate,.25)
      assert.ok(await page.locator('#serviceBurn.onCue #burnFire:enabled').isVisible())
      assert.ok(Math.abs(Number((await page.locator('#burnSpeed').innerText()).replace('−','-'))-edge.state.upper.deltaV)<.006)
      await fire()
      const cut=await frame()
      assert.equal(cut.state.thrust,0)
      assert.equal(cut.state.tick,'17509')
      assert.equal(cut.state.mass,edge.state.mass)
      assert.equal(cut.state.upper,undefined)
      assert.deepEqual(cut.events.slice(-2).map(e=>e.kind),['pilot-cutoff','upper-cutoff'])
      await shot('stopped')
      if(stay)await map()
      const coast=await frame(17569)
      assert.equal(coast.state.phase,'transfer')
      assert.ok(!coast.state.insertion.manual)
      await checkLayout(page,tag+' transfer')
      const done=await frame(178142)
      assert.equal(done.state.phase,'orbit')
      for(const k of ['r','v','mass','q','turns','apogee','perigee'])assert.deepEqual(done.state[k],reference.at(-1).state[k])
      await shot('orbit')
      await writeFile(out+'/'+tag+'.json',JSON.stringify([f,active,edge,cut,coast,done].map(({mode,state:s})=>
        ({tick:s.tick,phase:s.phase,branch:s.branch,mode,rate:s.rate,upper:s.upper,thrust:s.thrust,perigee:s.perigee,apogee:s.apogee}))))
      assert.deepEqual(errors,[])
      console.log(tag,f.backend,linked?'link':'picker',stay?'map':'chase','branch',done.state.branch,'cutoff, save, resume and orbit match native flight')
    }catch(e){await shot('failure');console.error(tag,errors);throw e}
    finally{await page.close()}
  }
}finally{await browser.close()}
