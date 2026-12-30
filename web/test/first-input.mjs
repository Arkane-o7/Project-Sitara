// Live player clock and first actionable views on a new page. No simulated
// inputs inside the browser and no manual advancement or benchmark renderer.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'
import {tracePipelines} from './pipeline-cost.mjs'

const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/verify/first-input'
const profiles={gl:[1280,720,'&backend=gl&quality=low'],gpu:[1920,1080,'&quality=high']}
const only=process.env.ONLY?.split(',')??Object.keys(profiles)
const runs=Number(process.env.RUNS??2)
assert.ok(Number.isInteger(runs)&&runs>0&&only.every(tag=>Object.hasOwn(profiles,tag)))
await mkdir(out,{recursive:true})
const browser=await openBrowser()
try{
  for(const tag of only){
    const [width,height,query]=profiles[tag]
    const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,reducedMotion:'reduce'})
    await context.addInitScript(()=>{
      const tasks=[],frames=[]
      if(PerformanceObserver.supportedEntryTypes.includes('longtask')){
        new PerformanceObserver(list=>{
          for(const t of list.getEntries())tasks.push([t.startTime,t.duration])
        }).observe({type:'longtask'})
      }
      addEventListener('keydown',e=>performance.mark('key.'+e.key),true)
      addEventListener('click',e=>performance.mark('click.'+(e.target.closest('button')??e.target).id),true)
      function frame(){
        frames.push(performance.now())
        requestAnimationFrame(frame)
      }
      requestAnimationFrame(frame)
      window.timing=()=>{
        const marks=performance.getEntriesByType('mark').filter(m=>/^(sitara|key|click|test)\./.test(m.name))
          .map(m=>[m.name,m.startTime])
        const loads=performance.getEntriesByType('resource').filter(m=>/\.(glb|wasm|strm|bin)$/.test(m.name))
          .map(m=>[new URL(m.name).pathname,m.startTime,m.responseEnd,m.encodedBodySize])
        const canvas=document.querySelector('body>canvas,#feed>canvas')
        return {marks,loads,tasks,frames,costs:window.takeCosts(),buffer:[canvas.width,canvas.height]}
      }
    })
    for(let n=1;n<=runs;n++){
      const page=await context.newPage()
      await tracePipelines(page)
      const errors=[]
      page.on('pageerror',e=>errors.push(e.message))
      page.on('console',e=>{if(e.type()==='error'||/validation error|Launch preparation deferred/i.test(e.text()))errors.push(e.text())})
      page.setDefaultTimeout(60000)
      const url=base+'/flight.html?mute&startup'+query
      const visible=()=>page.waitForFunction(()=>window.render_game_to_text&&document.querySelector('#loading').hidden)
      const sample=key=>page.evaluate(key=>{
        const {backend,driver,state:s,mode}=JSON.parse(window.render_game_to_text())
        const at=performance.mark('test.'+key).startTime
        return {backend,driver,at,mode,met:s.met,tick:s.tick,phase:s.phase,authority:s.authority,
          stick:s.pilot?.stick,rate:s.rate,paused:s.paused,role:s.role}
      },key)
      const accept=async key=>{
        await page.waitForFunction(key=>{
          const game=JSON.parse(window.render_game_to_text())
          if(!document.querySelector('#loading').hidden)return false
          if(key==='crew')return game.state.role===1&&game.mode!=='remote'&&!document.querySelector('#hud').hidden
          if(key==='restore')return game.state.paused&&document.querySelector('#deskPause').getClientRects().length
          if(key==='pitch')return game.state.pilot.stick[0]>0
          if(key==='neutral')return game.state.pilot.stick[0]===0
          return game.mode===key&&performance.getEntriesByName('sitara.view.'+key).length>0
        },key)
        return sample(key)
      }
      const save=async(name,views)=>{
        const measured=await page.evaluate(()=>window.timing())
        const marks=Object.fromEntries(measured.marks)
        const from=marks[({fly:'key.f',desk:'click.resume',crew:'click.toCrew'})[name]]
        const last=views.at(-1).at
        const frames=measured.frames.filter(t=>t>=from&&t<=last)
        const gaps=frames.map((t,i)=>t-(frames[i-1]??from))
        const opening=views[1].at-from
        assert(Number.isFinite(opening)&&opening>0,'missing start input')
        const summary={tag,name,n,title:Math.round(views[0].at),opening:Math.round(opening),maxCallbackGap:Math.round(Math.max(...gaps)),
          pipelines:measured.costs.pipelines,queued:measured.costs.queued,views:views.map(v=>[v.mode,v.met,v.tick]),errors}
        if(name==='fly'){
          summary.seat=Math.round(marks['sitara.view.seat']-marks['key.x'])
          summary.pitch=Math.round(views[3].at-marks['key.w'])
          assert.ok(summary.seat>=0,'missing submitted cockpit frame')
        }
        const path=out+'/'+tag+'-'+name+'-'+n
        await writeFile(path+'.json',JSON.stringify({summary,views,version:browser.version(),width,height,...measured},null,1))
        console.log(JSON.stringify(summary))
        assert.deepEqual(errors,[])
        if(process.env.SHOTS==='1'&&n===1)await page.screenshot({path:path+'.jpg',quality:92})
        return marks
      }
      await page.goto(url,{waitUntil:'domcontentloaded'})
      await visible()
      const title=await sample('title')
      const dwell=Number(process.env.DWELL??0)
      if(dwell){
        const before=await page.evaluate(()=>JSON.parse(window.render_game_to_text()).state)
        if(process.env.TITLE==='1'){
          const first=await page.screenshot({animations:'disabled'})
          await page.waitForFunction(()=>performance.getEntriesByName('sitara.title.ready').length>0)
          const later=await page.screenshot({animations:'disabled'})
          const label=out+'/'+tag+'-title-'+n
          await writeFile(label+'-first.png',first)
          await writeFile(label+'-after.png',later)
          assert.ok(first.equals(later),'reduced motion title changed during preparation')
        }
        await page.waitForFunction(at=>performance.now()>=at,title.at+dwell)
        const after=await page.evaluate(()=>JSON.parse(window.render_game_to_text()).state)
        assert.deepEqual(after,before,'the title must not move the mission')
        assert.equal(after.tick,'0')
      }
      await page.keyboard.press('f')
      const flight=await accept('chase')
      await page.keyboard.press('x')
      const seat=await accept('seat')
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.met>=.5)
      await page.keyboard.down('w')
      const pitch=await accept('pitch')
      await page.keyboard.up('w')
      const neutral=await accept('neutral')
      const timings=await save('fly',[title,flight,seat,pitch,neutral])
      if(process.env.PREPARE==='1'){
        assert.ok(timings['sitara.title.ready']<timings['key.f'],'launch view finished before F')
        assert.ok(timings['sitara.draw.seat']-timings['sitara.prepare.chase']<150,'avoid rebuilding the launch view')
      }
      assert.equal(flight.backend,tag==='gl'?'WebGL 2':'WebGPU')
      assert.equal(flight.driver,'WebAssembly')
      assert.equal(flight.phase,'countdown')
      assert.equal(flight.authority,1)
      assert.equal(seat.rate,1)
      assert.ok(flight.met<=-4.8&&seat.met<=-4,'player must get the countdown')
      assert.equal(pitch.phase,'ascent')
      assert.equal(neutral.mode,'seat')
      if(n===1&&process.env.DESK!=='0'){
        await page.goto(url,{waitUntil:'domcontentloaded'})
        await visible()
        const click=id=>page.locator('#'+id).click()
        const wait=key=>page.waitForFunction(key=>JSON.parse(window.render_game_to_text()).state[key],key)
        await click('begin')
        await page.locator('#home').waitFor({state:'hidden'})
        await visible()
        await click('primary');await wait('boarded')
        await click('primary');await wait('checked')
        await click('missionControl')
        await click('poll')
        await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.range.answered===3)
        await click('deskPause');await wait('paused')
        const state=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()).state)
        const before=await state()
        await click('deskMenu')
        await page.getByRole('button',{name:'Save on this device'}).click()
        await page.locator('#drawer').waitFor({state:'hidden'})
        await page.reload({waitUntil:'domcontentloaded'})
        await visible()
        const home=await sample('title')
        await click('resume')
        const restored=await accept('restore')
        const marks=await save('desk',[home,restored])
        assert.deepEqual(await state(),before)
        await page.keyboard.press('k')
        await page.getByText('Resume before changing station.',{exact:true}).waitFor()
        await click('deskPause')
        await page.waitForFunction(()=>!JSON.parse(window.render_game_to_text()).state.paused)
        assert.ok(await page.getByText('Resume before changing station.',{exact:true}).isHidden(),'stale pause notice')
        await click('toCrew')
        const crew=await accept('crew')
        await save('crew',[restored,crew])
        async function cut(key,mode){
          await page.keyboard.press(key)
          const frame=await accept(mode)
          const next=await page.evaluate(async()=>{
            await new Promise(requestAnimationFrame)
            await new Promise(requestAnimationFrame)
            return window.timing()
          })
          const marks=Object.fromEntries(next.marks)
          const at=marks['key.'+(key==='x'?'x':'X')]??marks['key.x']
          const submitted=Math.round(marks['sitara.view.'+mode]-at)
          const later=Math.round(next.frames.at(-1)-at)
          console.log(tag,mode,'submit',submitted,'two frames',later,'new pipelines',next.costs.pipelines)
          assert.ok(submitted>=0&&later>=submitted)
          await writeFile(out+'/'+tag+'-cut-'+mode+'.json',JSON.stringify({frame,submitted,later,...next}))
          if(process.env.SHOTS==='1')await page.screenshot({path:out+'/'+tag+'-cut-'+mode+'.jpg',quality:92})
          assert.equal(next.costs.pipelines,0,'camera cut must not build new pipelines during play')
          return frame
        }
        const back=await cut('x','seat')
        await cut('Shift+x','cabin')
        assert.equal(back.role,1)
        assert.equal(back.phase,'pad')
        assert.equal(crew.paused,false)
        assert.deepEqual(errors,[])
        assert.equal(restored.role,2)
        assert.equal(restored.mode,'remote')
        assert.ok(Object.hasOwn(marks,'sitara.prepare.remote'),'restore warms the actual receiver')
        assert.ok(!Object.hasOwn(marks,'sitara.prepare.chase'),'desk is waiting for a chase camera')
      }
      await page.close()
    }
    await context.close()
  }
}finally{await browser.close()}
