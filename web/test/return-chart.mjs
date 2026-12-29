// Exercise Earth-fixed return previews only through the flight UI. The
// unapproved and scrubbed previews must leave the running spacecraft alone.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'
const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/verify/return-chart'
const sizes={gl:[1280,720],gpu:[1920,1080],mid:[1024,576],tablet:[768,1024],
  phone:[393,852],small:[320,568],side:[667,375],short:[568,320]}
const cases=process.env.ONLY?.split(',')??Object.keys(sizes)
assert.ok(cases.length&&cases.every(t=>Object.hasOwn(sizes,t)))
await mkdir(out,{recursive:true})
const browser=await openBrowser()
try{
  for(const tag of cases){
    const [width,height]=sizes[tag]
    const touch=width<800,errors=[]
    const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,reducedMotion:'reduce'})
    page.setDefaultTimeout(16000)
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
    const shot=name=>page.screenshot({path:out+'/'+tag+'-'+name+'.png'})
    const frame=(tick=0)=>page.evaluate(async tick=>{
      const read=()=>JSON.parse(window.render_game_to_text())
      await window.advanceTime(0)
      const n=tick?tick-Number(read().state.tick):0
      if(n<0)throw Error('Missed requested flight tick')
      if(n)await window.advanceTime(n*50)
      return read()
    },tick)
    const key=async k=>{await page.keyboard.press(k);return frame()}
    const click=async q=>{await page.locator(q)[touch?'tap':'click']();return frame()}
    const use=(k,q)=>touch?click(q):key(k)
    const choose=i=>click('#returnChoices button:nth-child('+i+')')
    const url=base+'/flight.html?manual&mute&probe'+(tag==='gpu'?'':'&backend=gl&quality=low')
    const open=async suffix=>{
      await page.goto(url+suffix)
      await page.waitForFunction(()=>window.render_game_to_text&&document.querySelector('#loading').hidden)
    }
    try{
      await open('&practice=orbit')
      await page.locator('#phasePicker').waitFor()
      await use('Enter','#phaseFly')
      await page.waitForFunction(()=>!document.querySelector('#phasePicker').open&&document.querySelector('#loading').hidden)
      const o=await frame(176596)
      assert.equal(o.state.phase,'orbit')
      assert.equal(o.backend,tag==='gpu'?'WebGPU':'WebGL 2')
      await use('n','#returnOpen')
      assert.equal(await page.locator('#returnMap').isVisible(),false)
      const day=await choose(1)
      assert.equal(day.state.home.window.consent,null)
      await shot('plan')
      assert.ok(await page.locator('#returnMap').isVisible(),'Pilots need a map preview before approving a burn')
      const fit=async name=>{
        const faults=await page.evaluate(()=>{
          const all=['#chartBar button','#chartBar input','#chartBar select','#chartReading','#chartActual',
            '#chartCoords','#chartResult','#chartSource','#chartZone','#hud header button','#hud header select',
            '#hud footer button','#hud footer select','#mapPlan','#caption']
          const items=[...document.querySelectorAll(all.join(','))].filter(e=>e.getBoundingClientRect().width&&getComputedStyle(e).visibility==='visible')
          const out=[]
          for(const [i,b] of items.entries()){
            const r=b.getBoundingClientRect()
            if(r.x<-.5||r.y<-.5||r.right>innerWidth+.5||r.bottom>innerHeight+.5)out.push(b.id+' outside')
            if(b.closest('#returnChart')&&b.scrollWidth>b.clientWidth+1)out.push(b.id+' clipped '+b.scrollWidth+'/'+b.clientWidth)
            if(b.matches('button,input,select')){
              if((r.width<43.9||r.height<43.9)&&b.closest('#returnChart'))out.push(b.id+' small')
              const hit=document.elementFromPoint(r.x+r.width*.5,r.y+r.height*.5)
              if(!b.contains(hit))out.push(b.id+' beneath '+hit?.id)
            }
            for(const prior of items.slice(0,i)){
              const p=prior.getBoundingClientRect()
              if(Math.min(r.right,p.right)-Math.max(r.left,p.left)>.5&&
                Math.min(r.bottom,p.bottom)-Math.max(r.top,p.top)>.5)out.push(b.id+' x '+prior.id)
            }
          }
          if(document.querySelector('#mapPlan').getBoundingClientRect().width)out.push('Orbit editor still in preview')
          if(document.querySelector('#chartBar').getBoundingClientRect().top<
            document.querySelector('#chartReadout').getBoundingClientRect().bottom)out.push('chart overlaps card')
          return out
        })
        assert.deepEqual(faults,[],tag+' '+name+' '+faults.join(', '))
      }
      const inspect=async (before,source,name)=>{
        const view=await use('4','#returnMap')
        assert.deepEqual(view.state,before.state)
        assert.deepEqual(view.events,before.events)
        assert.equal(view.mode,'map')
        await shot(name)
        await fit(name)
        const {chart,plan}=view.map
        assert.equal(chart?.source,source)
        assert.equal(plan.returnPath.source,source)
        assert.equal(chart.index,0)
        const p=(source==='window'?before.state.home.window:before.state.home).plan
        assert.equal(p.at,chart.at)
        assert.deepEqual(chart.indices.map(i=>plan.returnPath.path[7*i]),
          [0,p.burn,plan.returnPath.split,p.flight,p.nominalLanding.afterBurn])
        if(source==='window')assert.ok(Math.abs(chart.miss-before.state.home.window.range)<.1)
        else if(source==='aim')assert.equal(chart.miss,null)
        return view
      }
      const overview=await inspect(day,'window','route')
      assert.equal(overview.map.chart.shore?.state,'idle')
      const landing=await click('#chartSite')
      await shot('site')
      const coast=async()=>{
        const stats=await page.evaluate(async()=>{
          for(let n=0;n<60;++n){
            await window.advanceTime(0)
            const {map}=JSON.parse(window.render_game_to_text())
            if(map.chart.shore?.state==='ready')return map.chart.shore
            await new Promise(resolve=>setTimeout(resolve,40))
          }
        })
        assert.equal(stats?.state,'ready')
        assert.ok(stats.segments>10,tag+' missing west coast')
      }
      // The sightline is through the recovery point in this view. Project
      // the known angular radius directly into the display and count how
      // much of the circle actually has a dashed mint stroke.
      const ring=await page.evaluate(()=>{
        const {map,state}=JSON.parse(window.render_game_to_text())
        const canvas=document.querySelector('#paths'),ctx=canvas.getContext('2d')
        const ratio=canvas.width/innerWidth
        const a=state.home.window.radius/state.radius
        const d=map.focal*Math.sin(a)/(3.4-Math.cos(a))
        const sample=(x,y)=>{
          const rgba=ctx.getImageData(Math.round(x*ratio)-2,Math.round(y*ratio)-2,5,5).data
          for(let i=0;i<rgba.length;i+=4)if(rgba[i+3]>150&&rgba[i+1]>180&&rgba[i+1]-rgba[i]>45&&rgba[i+2]>162)return true
        }
        let found=0
        for(let i=0;i<180;++i){
          const t=i*Math.PI/90
          if(sample(map.cx+d*Math.cos(t),map.cy+d*Math.sin(t)))found++
        }
        return {found,radius:d}
      })
      assert.ok(ring.radius>20&&ring.found>80,tag+' zone '+JSON.stringify(ring))
      await coast()
      await shot('registered')

      assert.deepEqual(landing.state,day.state)
      assert.equal(landing.map.chart.view,'site')
      assert.equal(landing.map.chart.index,overview.map.chart.indices[4])
      assert.ok(landing.map.radius>8*overview.map.radius)
      await page.selectOption('#chartEvent','3')
      const entry=await frame()
      await shot('entry')
      assert.equal(entry.map.chart.index,entry.map.chart.indices[3])
      assert.deepEqual(entry.state,day.state)
      assert.match(await page.locator('#chartReading').innerText(),/120\.0 km/)
      await fit('entry')
      await page.locator('#chartPoint').focus()
      const scrub=await key('ArrowLeft')
      assert.equal(scrub.map.chart.index,entry.map.chart.index-1)
      assert.deepEqual(scrub.state,day.state)
      await page.locator('body>canvas').focus()
      const step=await key('w')
      assert.equal(step.map.chart.index,entry.map.chart.index)
      assert.deepEqual(step.state,day.state)
      const zoomed=await click('#chartSite')
      if(tag==='gl'||tag==='gpu'){
        const framing=s=>['axis','radius','cx','cy','focal','zoom'].map(k=>s.map[k])
        const clean=await key('u')
        assert.deepEqual(framing(clean),framing(zoomed),'HUD visibility must preserve chart framing')
        await shot('hud-free')
        await key('u')
        await key('F2')
        const photograph=await frame()
        assert.ok(photograph.capture.photo)
        assert.deepEqual(framing(photograph),framing(zoomed),'Capture must preserve chart framing')
        await shot('photo')
        const pending=page.waitForEvent('download')
        await page.locator('#takePhoto').click()
        const image=await pending
        assert.match(image.suggestedFilename(),/^Sitara-.*\.png$/)
        await image.saveAs(out+'/'+tag+'-clean.png')
        await image.delete()
        assert.deepEqual((await frame()).state,day.state)
        await key('Escape')
        const after=await frame()
        assert.equal(after.mode,'map')
        assert.deepEqual(after.map.chart,zoomed.map.chart)
        assert.deepEqual(after.state,day.state)
        assert.equal(after.map.radius,zoomed.map.radius)
      }
      const again=await click('#chartRoute')
      assert.deepEqual(again.map.chart,{...overview.map.chart,shore:{state:'ready',segments:0}})
      assert.equal(again.map.radius,overview.map.radius)
      const normal=await click('#chartOrbit')
      assert.equal(normal.map.chart,null)
      assert.deepEqual(normal.state,day.state)
      assert.ok(await page.locator('#bodyNext').isVisible())
      await key('n')
      await inspect(day,'window','reopen')
      await use('n','#chartDesk')
      const cancelled=await choose(2)
      assert.equal(cancelled.state.home.window.pending,false)
      assert.equal(cancelled.map.chart,null)
      assert.equal(cancelled.map.plan.returnPath,undefined)
      assert.ok(!await page.locator('#returnMap').isVisible())
      const early=await choose(2)
      assert.equal(early.state.home.window.early,true)
      const alt=await inspect(early,'window','early')
      assert.ok(alt.map.chart.miss>9*overview.map.chart.miss)
      assert.equal(alt.state.home.window.consent,null)
      const alternate=await click('#chartSite')
      await shot('edge')
      assert.deepEqual(alternate.state,early.state)
      await fit('edge')
      await use('n','#chartDesk')
      await choose(2)
      const manual=await choose(3)
      assert.ok(manual.state.home.armed)
      const aim=await inspect(manual,'aim','aim')
      assert.equal(aim.map.chart.miss,null)
      assert.match(await page.locator('#chartResult').innerText(),/land/i)
      await use('n','#chartDesk')
      await choose(2)
      const proposed=await choose(1)
      assert.equal(proposed.state.home.window.consent,null)
      const confirm=await choose(1)
      assert.equal(confirm.state.home.window.consent,null)
      await inspect(confirm,'window','confirm')
      await use('n','#chartDesk')
      const recheck=await choose(1)
      assert.equal(recheck.state.home.window.consent,null)
      const schedule=await choose(1)
      assert.ok(schedule.state.home.window.consent)
      assert.ok(schedule.state.recovery.ship.assigned)
      await inspect(schedule,'window','scheduled')
      const back=await key('4')
      assert.equal(back.mode,'chase')
      assert.deepEqual(back.state,schedule.state)
      if(['gl','gpu','short'].includes(tag)){
        await key('F5')
        await open('')
        const resume=await click('#resume')
        assert.deepEqual(resume.state,schedule.state)
        await use('n','#returnOpen')
        const restored=await inspect(resume,'window','saved')
        assert.deepEqual(restored.map.plan.returnPath,overview.map.plan.returnPath)
        const when=Number(schedule.state.home.window.plan.at)
        const turn=await frame(when-4800)
        assert.equal(turn.map.chart.source,'aim')
        assert.doesNotMatch(await page.locator('#chartSource').innerText(),/manual/i)
        const fire=await frame(when)
        assert.equal(fire.map.chart.source,'burn')
        assert.equal(fire.map.chart.at,fire.state.home.start)
        assert.deepEqual(fire.map.plan.returnPath.path.slice(1,4),fire.state.r)
        assert.notDeepEqual(fire.map.plan.returnPath.path,overview.map.plan.returnPath.path)
        const until=when+Math.round(fire.state.home.plan.flight*20)+100
        const crossing=await frame(until)
        assert.equal(crossing.state.phase,'entry')
        assert.deepEqual(crossing.map.plan.returnPath,fire.map.plan.returnPath)
        await shot('crossing')
        await fit('crossing')
        const splash=await frame(when+55100)
        assert.equal(splash.state.phase,'afloat')
        assert.equal(splash.state.sea.strike.surface,'ocean')
        assert.deepEqual(splash.map.plan.returnPath,fire.map.plan.returnPath)
        assert.ok(splash.map.chart.contact)
        const observed=await click('#chartSite')
        await coast()
        await shot('splash')
        await fit('splash')
        assert.deepEqual(observed.state,splash.state)
        assert.ok((await page.locator('#chartActual').innerText()).includes((splash.state.sea.strike.miss/1000).toFixed(1)))
        const miss=observed.state.sea.strike.miss
        assert.ok(Math.abs(observed.map.chart.miss-miss)>100)
        await writeFile(out+'/'+tag+'-contact.json',JSON.stringify({
          backend:o.backend,flight:observed.state.tick,offTarget:miss,initial:day.state.home.window.range,
          atIgnition:observed.map.chart.miss,route:observed.map.chart,actual:splash.state.sea.strike,
          predicted:fire.state.home.plan.nominalLanding
        }))
        console.log(tag,'predicted / observed off target',observed.map.chart.miss,miss)
      }
      assert.deepEqual(errors,[])
      console.log(tag,width+'x'+height,o.backend,'day',day.state.home.window.range)
    }catch(e){
      await shot('failure').catch(()=>{})
      console.error(tag,errors)
      throw e
    }finally{await page.close()}
  }
}finally{await browser.close()}
