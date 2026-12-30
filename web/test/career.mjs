// Live controls, no injected flight states or progress. Automatic motion
// advances through the same pilot as play. Keep audio output muted.
import {openBrowser} from './browser.mjs'
import {tracePipelines,traceOpening} from './pipeline-cost.mjs'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'

const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/verify/career'
await mkdir(out,{recursive:true})
const reference=process.env.FULL==='1'?JSON.parse(execFileSync('python3',[
  '../tests/career_rehearsal.py','--native',process.env.PILOT??'../build/native/pilot'
],{encoding:'utf8',stdio:['ignore','pipe','inherit']})):null
const browser=await openBrowser()
try{
  for(const [tag,w,h] of [['gl',1024,640],['gpu',1280,720],['touch',393,852],['small',320,568],['side',667,375]]){
    if(process.env.ONLY&&!process.env.ONLY.split(',').includes(tag))continue
    const touch=w<800
    const p=await browser.newPage({viewport:{width:w,height:h},hasTouch:touch,isMobile:touch,reducedMotion:'reduce'})
    p.setDefaultTimeout(6000)
    const errors=[],traces=[]
    p.on('pageerror',e=>errors.push(e.message))
    p.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
    const show=async id=>p.locator('#'+id).isVisible()
    const frame=async(ms=0)=>{
      const started=performance.now()
      const result=await p.evaluate(async n=>{
        await window.advanceTime(n,true)
        return JSON.parse(window.render_game_to_text())
      },ms)
      const elapsed=Math.round(performance.now()-started)
      if(elapsed>500)console.log(tag,'step and render ms',elapsed,result.mode,result.state.tick,result.state.phase)
      return result
    }
    const key=async k=>{await p.keyboard.press(k);return frame()}
    const click=async sel=>{await p.locator(sel)[touch?'tap':'click']();return frame()}
    const act=async(k,id)=>touch?click('#'+id):key(k)
    const shot=async name=>{
      const r=await frame(),s=r.state
      assert.deepEqual(errors,[])
      const before=performance.now()
      await p.screenshot({path:out+'/'+tag+'-'+name+'.png'})
      const captureMs=Math.round(performance.now()-before)
      if(captureMs>500)console.log(tag,name,'screenshot ms',captureMs)
      traces.push({name,captureMs,tick:s.tick,met:s.met,phase:s.phase,camera:r.mode,model:s.model,career:r.career})
      await writeFile(out+'/'+tag+'.json',JSON.stringify(traces,null,2))
      return r
    }
    const ready=()=>p.waitForFunction(()=>window.advanceTime&&document.querySelector('#loading').hidden,null,{timeout:30000})
    const open=async()=>{await act('c','careerOpen');await p.locator('#careerPanel').waitFor()}
    async function book(id){
      assert(await show('careerPanel'),tag+' missing logbook')
      assert.equal(await p.locator('#careerList [aria-pressed=true]').getAttribute('data-course'),String(id))
      const rects=await p.evaluate(()=>[...document.querySelectorAll('#careerPanel button')]
        .map(el=>el.getBoundingClientRect().toJSON()).filter(r=>r.width>0))
      for(const [i,r] of rects.entries()){
        assert(r.height>=43.95&&r.width>=43.95&&r.x>=0&&r.right<=w+.1,tag+' button '+JSON.stringify(r))
        for(const q of rects.slice(i+1))assert(q.left>=r.right-.1||q.right<=r.left+.1||q.top>=r.bottom-.1||q.bottom<=r.top+.1,tag+' overlap')
      }
    }
    const next=async()=>{
      const before=performance.now()
      const r=await click('#courseStart')
      const elapsed=Math.round(performance.now()-before)
      if(elapsed>100)console.log(tag,'exercise',r.career.course,'open ms',elapsed)
      return r
    }
    const finish=async (n,name)=>{
      await p.locator('#careerPanel').waitFor()
      await book(n)
      const r=await shot(name)
      assert.equal(r.career.status,'passed')
      assert.equal(r.career.qualified,n)
      assert.equal((await frame(4000)).state.tick,r.state.tick,'debrief suspends advancing the clock')
      console.log(tag,name,r.career,r.state.tick)
      return r
    }
    try{
      await p.goto(base+'/flight.html?manual&mute&probe'+(tag==='gpu'?'':'&quality=low&backend=gl'))
      await ready()
      if(await show('homeTools'))await click('#homeTools')
      assert.equal(await show('careerOpen'),true,'opening needs an astronaut career')
      if(await show('homeTools'))await p.keyboard.press('Escape')
      await shot('title')
      await open()
      await book(1)
      await shot('brief')
      await click('#careerList [data-course="4"]')
      assert(await p.locator('#courseStart').isDisabled())
      await click('#careerList [data-course="1"]')
      await next()
      for(const step of ['boarded','checked','countdown'])await act('Enter','primary')
      assert.equal((await frame(1000)).state.phase,'countdown')
      await act('h','primary')
      const almost=await frame(2950)
      assert.equal(almost.state.hold,true)
      assert.equal(almost.career.holdTicks,59)
      assert.match(await p.locator('#hint').textContent(),/2\.95/)
      const released=await act('h','primary')
      assert.equal(released.career.reason,'short-hold')
      assert.equal(released.career.qualified,0)
      await act('h','primary')
      const held=await shot('hold')
      assert.equal(held.state.hold,true)
      const resumeCheck=process.env.HOLD_ONLY==='1'
      if(resumeCheck){
        await tracePipelines(p)
        await traceOpening(p,'#courseStart')
      }
      await p.reload()
      await ready()
      await open()
      await book(1)
      assert.match(await p.locator('#courseStart').textContent(),/Resume/)
      const back=await next()
      assert.deepEqual(back.state,held.state)
      if(resumeCheck){
        await p.waitForFunction(()=>window.opened)
        const row=await p.evaluate(()=>window.opened)
        await writeFile(out+'/'+tag+'-resume.json',JSON.stringify(row))
        console.log(tag,'resume',row.tick,'open',Math.round(row.opened),'gap',Math.round(row.worst),
          'queued',row.queued,'of',row.cost.pipelines,'wait',Math.round(row.cost.wait))
        assert.equal(row.tick,held.state.tick)
        if(row.backend==='WebGPU'||row.parallel)
          assert.ok(row.queued>0,'Saved count is rebuilding the cockpit on the first live draw')
      }
      await frame(3000)
      await shot('release')
      await act('h','primary')
      const passed=await finish(1,'count')
      assert.equal(passed.career.holdTicks,60)
      if(resumeCheck){assert.deepEqual(errors,[]);continue}
      await next()
      await book(2)
      await next()
      const arm=await shot('arm')
      assert.equal(arm.mode,'walk')
      if(touch){
        const r=await p.locator('#forward').boundingBox()
        await p.mouse.move(r.x+r.width/2,r.y+r.height/2)
        await p.mouse.down();await frame(3000);await p.mouse.up()
      }else{
        await p.keyboard.down('w');await frame(3000);await p.keyboard.up('w')
      }
      const gate=await shot('hatch')
      assert.equal(gate.state.access.zone,'hatch')
      assert.match(await p.locator('#primary').innerText(),/Open covers/)
      await act('o','primary')
      assert.equal((await frame(4000)).state.access.travel,1)
      await act('f','primary')
      await frame(2000)
      const seat=await shot('seat')
      assert.equal(seat.state.access.manual,true)
      await act('b','primary')
      await act('o','primary')
      assert((await frame(4200)).state.access.sealed)
      await act('Enter','primary')
      await finish(2,'cabin')
      await next();await book(3);await next()
      assert.equal((await frame()).state.tick,'1060')
      // The pad-escape panel offers escape only. Exercise the alternative
      // keyboard launch order even on a device with a touch screen.
      await key('h')
      await frame(7000)
      if(await show('returnPanel'))await key('Escape')
      await p.locator('#careerPanel').waitFor()
      const missed=await shot('mistake')
      assert.equal(missed.career.status,'failed')
      assert.equal(missed.career.qualified,2)
      await next()
      assert.equal((await frame()).state.hold,true)
      await act('n','returnOpen')
      await click('#returnChoices button:first-child')
      const fired=await click('#returnChoices button:first-child')
      assert.equal(fired.state.phase,'escape')
      await act('Escape','returnBack')
      await frame(1800)
      await shot('escape')
      await frame(347000)
      const water=await finish(3,'water')
      assert.equal(water.state.phase,'afloat')
      await next();await book(4);await next()
      let orbit=await frame()
      const to=async tick=>{
        const r=await frame()
        return frame((tick-Number(r.state.tick))*50)
      }
      assert.equal(orbit.state.tick,'60357')
      await to(61257)
      assert.equal((await act('Enter','burnFire')).state.phase,'circularizing')
      await to(65793)
      await shot('cut')
      assert.equal((await act('Enter','burnFire')).state.phase,'qualifying')
      await to(178142)
      orbit=await finish(4,'orbit')
      assert.equal(orbit.state.phase,'orbit')
      await next();await book(5);await next()
      const flight=await shot('capstone')
      assert.equal(flight.state.met,-5)
      assert.equal(flight.career.course,5)
      assert.equal(await p.evaluate(()=>localStorage.getItem('sitara.rehearsal.1')),null)
      if(reference){
        // Fly the final exercise from its own countdown. Approve day three,
        // reload the page, reopen the training flight, then recover the crew.
        const consent=i=>click('#returnChoices button:nth-child('+(i+1)+')')
        await to(reference.approval)
        assert.equal((await shot('verified')).state.phase,'orbit')
        await act('n','returnOpen')
        await consent(0);await consent(0)
        const approved=await consent(0)
        assert(approved.state.home.window.consent)
        await shot('booking')
        await act('Escape','returnBack')
        await click('#menu')
        await p.getByRole('button',{name:'Astronaut career',exact:true}).click()
        await frame()
        await book(5)
        await p.reload()
        await ready()
        await open()
        await book(5)
        const restored=await next()
        assert.deepEqual(restored.state,approved.state)
        await to(reference.entry)
        const entry=await shot('entry')
        assert.equal(entry.state.phase,'entry')
        assert.equal(entry.career.done,3)
        await to(reference.contact+2)
        assert.equal((await frame()).career.done,4)
        await act('n','returnOpen')
        assert.equal((await consent(4)).state.role,7)
        for(const [t,action,value] of reference.orders){
          const before=(await to(t)).state
          const i=before.returnDesk.options.findIndex(o=>o.action===action&&o.value===value)
          assert(i>=0&&before.returnDesk.options[i].enabled,'order '+t+' '+action+' '+value)
          if(action===41&&value===5)await shot('swimmer')
          assert.equal((await consent(i)).state.sequence,before.sequence+1)
        }
        const end=await to(reference.end)
        assert.deepEqual(end.events.map(e=>[e.kind,e.tick]),reference.events)
        for(const key of ['r','v'])
          assert(Math.hypot(...end.state[key].map((v,i)=>v-reference[key][i]))<(key==='r'?.001:.00001))
        assert.equal(end.state.phase,'recovered')
        assert.equal(end.state.recovery.egress.received,7)
        assert.equal(end.state.habitat.occupants,0)
        assert.deepEqual(end.events.filter(x=>x.kind==='crew-received').map(x=>x.value),[2,1,3])
        assert(!await show('careerPanel'),'keep the recovery log visible')
        await shot('recovered')
        await act('Escape','returnBack')
        await finish(5,'wings')
        const detail=await p.locator('#courseSummary').innerText()
        const metres=m=>(m/1000).toFixed(3)+' km'
        assert(detail.includes(metres(reference.landing.target)+' from the zone centre'),detail)
        assert(detail.includes(metres(reference.landing.error)+' from the burn forecast'),detail)
        await p.reload()
        await ready()
        await open()
        await book(5)
        assert.equal((await shot('graduated')).career.qualified,5)
        assert.equal(await p.locator('#courseSummary').innerText(),detail)
        await click('#courseBack')
        const sandbox=await act('f','fly')
        assert.equal(sandbox.state.met,-5)
        assert.equal(sandbox.career.course,0)
        assert.equal(sandbox.career.qualified,5)
      }
      assert.deepEqual(errors,[])
    }catch(e){
      await p.screenshot({path:out+'/'+tag+'-failure.png'}).catch(()=>{})
      console.error(tag,errors,traces.at(-1),await p.locator('#notice').textContent().catch(()=>''))
      throw e
    }finally{await p.close()}
  }
}finally{await browser.close()}
