// Play the ground rehearsal through visible controls and the normal worker.
// The manual clock only supplies elapsed time. No physical state is injected.
import {openBrowser} from './browser.mjs'
import check from 'node:assert/strict'
import {mkdir,readFile} from 'node:fs/promises'

const base=process.env.BASE??'http://127.0.0.1:4175'
const out=process.env.ART??'../artifacts/cleared/ground/web'
const ref=process.env.REF??'../artifacts/cleared/ground/native'
const read=async name=>JSON.parse(await readFile(name,'utf8'))
const route=await read(process.env.SCENE??'../artifacts/verify/yard-scene.json')
const slot='sitara.rehearsal.1'
await mkdir(out,{recursive:true})
const browser=await openBrowser()

try {
  for(const [tag,query,width,height,paths] of [
    ['gpu','',1280,720,[1,2,3]],
    ['gl','&quality=low&backend=gl',1024,576,[1,2,3]],
    ['phone','&quality=low',393,852,[1,3]],
    ['small','&quality=low&backend=gl',320,568,[1,2,3]],
    ['side','&quality=low&backend=gl',667,375,[2]]]){
    if(process.env.ONLY&&!process.env.ONLY.split(',').includes(tag))continue
    const touch=width<820
    const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,
      reducedMotion:touch?'reduce':'no-preference'})
    const errors=[]
    page.setDefaultTimeout(60000)
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    const shot=name=>page.screenshot({path:out+'/'+tag+'-'+name+'.png',animations:'disabled'})
    const drive=(ms=0)=>page.evaluate(async elapsed=>{
      await window.advanceTime(elapsed)
      return JSON.parse(window.render_game_to_text())
    },ms)
    const click=async selector=>{
      await page.locator(selector)[touch?'tap':'click']({timeout:8000})
      return drive()
    }
    const key=async k=>{await page.keyboard.press(k);return drive()}
    const issue=(k,id)=>touch?click(id):key(k)
    const stored=()=>page.evaluate(k=>localStorage.getItem(k),slot)
    const layout=async()=>{
      const misses=await page.evaluate(()=>{
        const failures=[]
        const box=id=>document.querySelector(id).getBoundingClientRect()
        const panels=['#groundReadings','#groundWork','#hud header','#hud footer']
        for(const id of panels){
          const a=box(id),n=document.querySelector(id)
          if(!a.width||a.x<-.5||a.right>visualViewport.width+.5||a.y<-.5||a.bottom>visualViewport.height+.5||
            n.scrollWidth>n.clientWidth+1)failures.push([id,'bounds',a.toJSON(),n.scrollWidth])
          for(const other of panels){
            if(other===id)continue
            const b=box(other)
            if(a.x<b.right-1&&a.right>b.x+1&&a.y<b.bottom-1&&a.bottom>b.y+1)failures.push([id,other])
          }
          for(const el of n.querySelectorAll('button,select,dd,dt,p,h2')){
            const b=el.getBoundingClientRect()
            if(!b.width)continue
            if(el.matches('button,select')&&(b.width<43.9||b.height<43.9))failures.push([el.id,'target',b.width,b.height])
            if(!el.matches('select')&&el.scrollWidth>el.clientWidth+1)failures.push([el.id,'clipped',el.textContent])
          }
        }
        const caption=document.querySelector('#caption')
        if(!caption.hidden){
          const r=caption.getBoundingClientRect(),g=box('#groundReadings')
          if(r.left<g.left-1||r.right>g.right+1||r.top<g.top-1||r.bottom>g.bottom+1)
            failures.push(['caption outside instruments',r.toJSON()])
        }
        for(const id of ['#missionControl','#camera','#walk','#primary'])if(box(id).width)failures.push(id)
        return failures
      })
      check.deepEqual(misses,[],tag+' '+JSON.stringify(misses))
    }
    async function start(id){
      await page.goto(base+'/flight.html?manual&probe&mute'+query)
      await page.waitForFunction(()=>window.render_game_to_text&&document.querySelector('#loading').hidden)
      const before=await stored()
      if(touch&&await page.isVisible('#homeTools'))await click('#homeTools')
      if(touch)await click('#prepareLaunch')
      else await key('a')
      await page.locator('#phasePicker').waitFor({state:'visible'})
      check.equal(await page.locator('#phaseList button').count(),3)
      if(touch)await click('#phaseList button:nth-child('+id+')')
      else await key(String(id))
      check.match(await page.locator('#phaseTrack').innerText(),/ground operations/i)
      check.match(await page.locator('#phaseTime').innerText(),/before countdown/i)
      if(id===1)check.match(await page.locator('#phasePrior').innerText(),/rig and lighting are estimates/i)
      await shot('entry-'+id)
      const got=await issue('Enter','#phaseFly')
      const expected=await read(ref+'/'+(8+id)+'.json')
      check.equal(got.backend,query.includes('backend=gl')?'WebGL 2':'WebGPU')
      check.deepEqual(got.state,expected.state)
      const low=query.includes('quality=low')
      check.equal(got.hall.length,id===3?0:low?4:9)
      check.ok(got.hall.every(lamp=>lamp.intensity>0))
      check.equal(got.hall.filter(lamp=>lamp.shadow).length,id===3||low?0:1)
      check.equal((await page.locator('#groundBasis').textContent()).trim(),expected.state.yard.basis)
      check.deepEqual(got.events,expected.events)
      check.equal(await stored(),before)
      await layout()
      await shot('ground-'+id)
      return got
    }
    const cycle=async i=>{
      if(!touch)return key('c')
      await page.locator('#workView').selectOption({index:i})
      return drive()
    }
    try {
      for(const id of paths){
        let got=await start(id)
        const anchor=got.state
        for(const index of [1,2,0]){
          got=await cycle(index)
          check.equal(got.workLens,index)
          check.deepEqual(got.state,anchor)
          check.notDeepEqual(got.eye,[0,0,0])
          await shot('ground-'+id+'-lens-'+index)
        }
        if(id===1&&!touch){
          // Reproduce every manual command and time in tests/yard_scene.py.
          for(const [name,s] of Object.entries(route)){
            if(name==='boarded')got=await key('Enter')
            else if(name.startsWith('start-')) {
              got=await drive((Number(s.tick)-Number(got.state.tick))*50)
              check.deepEqual(got.state,s,name)
              check.equal(got.workLens,0)
              await layout()
              await shot(name)
              got=await key('Enter')
              check.equal(got.state.yard.approved,true)
              got=await key('Enter')
              check.equal(got.state.yard.running,true)
            } else got=await drive((Number(s.tick)-Number(got.state.tick))*50)
            if(name.startsWith('start-'))continue
            check.deepEqual(got.state,s,name)
            await shot(name)
            if(s.yard.live){
              await layout()
              for(const index of [1,2,0]){
                got=await cycle(index)
                check.equal(got.workLens,index)
                check.deepEqual(got.state,s)
                if(index)await shot(name+'-lens-'+index)
                if(index===1&&tag==='gl'&&['move-08-0','move-11-0','move-12-1'].includes(name)){
                  // Check the HUD space used by the wheel projection tests.
                  for(const [w,h,minGap] of [[320,568,135],[393,852,383]]){
                    await page.setViewportSize({width:w,height:h})
                    await drive()
                    await layout()
                    const gap=await page.evaluate(()=>document.querySelector('#groundWork').getBoundingClientRect().top-
                      document.querySelector('#groundReadings').getBoundingClientRect().bottom)
                    check.ok(gap>=minGap,name+' '+w+' obscured wheel, visible height '+gap)
                    check.deepEqual((await drive()).state,s)
                    await shot(name+'-bogie-'+w)
                  }
                  await page.setViewportSize({width,height})
                  await drive()
                }
              }
            }
          }
          check.equal(got.state.access.restraints,7)
          check.equal(got.state.role,1)
          check.equal(got.workLens,null)
          check.ok(await page.locator('#groundWork').isHidden())
          check.ok(await page.locator('#camera').isVisible())
        }else if(id!==3){
          got=await issue('4','#drive25')
          check.equal(got.state.yard.feed,.25)
          await issue('Enter','#workPrimary')
          await issue('Enter','#workPrimary')
          got=await drive(12000)
          check.ok(got.state.yard.fraction>0)
          const held=await issue('h','#workPrimary')
          check.ok(held.state.yard.stopped)
          const later=await drive(3000)
          check.equal(later.state.yard.fraction,held.state.yard.fraction)
          await shot('held-'+id)
          await issue('h','#workPrimary')
          got=await issue('d','#workDelegate')
          check.ok(got.state.yard.automatic)
          got=await issue('d','#workDelegate')
          check.equal(got.state.yard.automatic,false)
        }else{
          got=await issue('d','#workDelegate')
          check.ok(got.state.yard.automatic)
          const cold=route['move-16-0']
          got=await drive((Number(cold.tick)-Number(got.state.tick))*50)
          check.equal(got.state.yard.step,16)
          check.ok(got.state.yard.loss>0)
          const held=await issue('h','#workPrimary')
          const previous=await stored()
          await key('Escape')
          await page.getByRole('button',{name:'Automatic checkpoints'}).click()
          // Holding is a separate decision at the last pumping tick.
          // Preserve both tapes and choose the held one by its actual label.
          const sameTick='#body button[data-before=""][data-tick="'+held.state.tick+'"]'
          const row=sameTick+':has(span:text-is("Upper loading held"))'
          await page.locator(row).waitFor()
          check.deepEqual(await page.locator(sameTick+' span').allTextContents(),['Upper loading held','Upper loading'])
          check.equal(await page.locator('#body button[data-before="loading"] span').textContent(),'Before loading')
          check.deepEqual((await drive(5000)).state,held.state)
          await shot('ground-checkpoints')
          await click(row)
          await page.getByRole('button',{name:'Load checkpoint'}).click()
          const loaded=await drive()
          check.deepEqual(loaded.state,held.state)
          check.deepEqual(loaded.events,held.events)
          check.equal(await stored(),previous)
          await layout()
          got=await drive(120000)
          check.equal(got.state.yard.delivered,held.state.yard.delivered)
          check.ok(got.state.yard.vented>held.state.yard.vented)
          check.ok(got.state.yard.fraction<held.state.yard.fraction)
          await layout()
          await shot('cold-hold')
          if(!touch){
            await key('F5')
            check.ok(await stored())
            await key('F6')
            check.ok(await page.locator('#drawer').isVisible())
            await key('Escape')
            await page.locator('#workView').selectOption({index:1})
            await key('ArrowRight')
            const parked=await key('=')
            check.equal(parked.workLens,1)
            check.notEqual(parked.workAim[0],0)
            check.ok(parked.workAim[2]<1)
            await key('F8')
            check.ok(await page.locator('#workOrders').isHidden())
            const rewound=await key('Home')
            check.equal(rewound.state.tick,'0')
            const first=await key('c')
            check.equal(first.state.yard.step,1)
            check.equal(first.workLens,1)
            check.equal((await key('c')).workLens,2)
            const back=await key('F8')
            check.equal(back.workLens,parked.workLens)
            check.deepEqual(back.workAim,parked.workAim)
            check.deepEqual(back.eye,parked.eye)
            check.equal(await page.locator('#workView').evaluate(el=>el.selectedIndex),1)
            check.deepEqual(back.state,got.state)
            await page.reload()
            await page.locator('#resume').waitFor({state:'visible'})
            const restored=await click('#resume')
            check.deepEqual(restored.state,got.state)
          }
          await issue('h','#workPrimary')
          got=await drive(3000000)
          check.equal(got.state.role,1)
          check.equal(got.state.yard.live,false)
          check.ok(await page.locator('#primary').isVisible())
          await shot('handover')
        }
        check.deepEqual(errors,[])
        console.log(tag,id,got.state.yard.step,got.state.tick,'validated through visible controls')
      }
    }catch(e){await shot('failure');console.log(tag,errors);throw e}
    finally{await page.close()}
  }
}finally{await browser.close()}
