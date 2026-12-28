// Fly using supported phase programs and operate the physical recovery desk.
import assert from 'node:assert/strict'
import {openBrowser} from './browser.mjs'
import {checkRoomPixels} from './room-pixels.mjs'
import {mkdir,writeFile} from 'node:fs/promises'

const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/verify/recovery-desk'
const browser=await openBrowser()
await mkdir(out,{recursive:true})
try{
  for(const [tag,w,h,touch,full] of [['gpu',1280,720,false,true],['gl',1024,576,false,false],
      ['phone',393,852,true,true],['small',320,568,true,false],['side',844,390,true,false],['short',568,320,true,false]]){
    if(process.env.ONLY&&!process.env.ONLY.split(',').includes(tag))continue
    const page=await browser.newPage({viewport:{width:w,height:h},hasTouch:touch,isMobile:touch})
    page.setDefaultTimeout(60000)
    const errors=[],trace=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    const frame=async(ticks=0)=>page.evaluate(async t=>{
      await window.advanceTime(t*50)
      return JSON.parse(window.render_game_to_text())
    },ticks)
    const to=async stop=>{
      const s=await frame(stop-Number((await frame()).state.tick))
      assert.equal(s.state.tick,String(stop))
      return s.state
    }
    const use=async(key,id)=>{
      if(!touch&&key)await page.keyboard.press(key)
      else await page.locator('#'+id)[touch?'tap':'click']({timeout:5000})
      return frame()
    }
    const shot=async name=>{
      const {room,state}=await frame()
      assert.equal(state.role,7)
      assert.equal(room.view,'recovery')
      assert.equal(room.agents,41)
      const r=state.recovery
      assert.equal(room.fixEpoch,r.best?.epoch??null)
      assert.equal(room.fixSource,r.best?.source??null)
      assert.equal(room.searchRadius,r.best?.uncertainty??null)
      assert.equal(room.approachTick,r.approach?.tick??null)
      assert.equal(room.seaLevel,r.approach?.level??null)
      assert.equal(room.transferred,(r.egress?.received??0).toString(2).split('1').length-1)
      await checkRoomPixels(page,out+'/'+tag+'-'+name+'.png')
      const clipped=await page.evaluate(()=>Array.from(document.querySelectorAll('#desk button,#desk select,#instruction')).filter(e=>{
        if(!e.offsetWidth)return false
        const r=e.getBoundingClientRect()
        if(e.id==='watchOrder'||e.id==='deskRate'){
          const ctx=document.createElement('canvas').getContext('2d'),style=getComputedStyle(e)
          ctx.font=style.fontWeight+' '+style.fontSize+' '+style.fontFamily
          const width=Math.max(...Array.from(e.options,o=>ctx.measureText(o.textContent).width+o.textContent.length*parseFloat(style.letterSpacing||'0')))
          if(width+parseFloat(style.paddingLeft)+parseFloat(style.paddingRight)+18>r.width)return true
        }
        return e.scrollWidth>e.clientWidth+2||e.scrollHeight>e.clientHeight+3||r.x<-.5||r.right>innerWidth+.5||
          (['watchOrder','watchApply'].includes(e.id)&&(r.y<-.5||r.bottom>innerHeight+.5||r.height<44))
      }).map(e=>e.id))
      assert.deepEqual(clipped,[],tag+' '+name+JSON.stringify(clipped))
      trace.push({name,state,room})
      return state
    }
    const plot=async name=>{
      const switchView=async next=>{
        if(touch)await page.selectOption('#roomPlace',next,{timeout:4000})
        else await page.keyboard.press('a')
        return frame()
      }
      const {room,state}=await switchView('search')
      assert.equal(room.view,'search')
      assert.equal(room.optical,false)
      assert.deepEqual(room.chart,state.recovery.plot)
      assert.equal(room.fixSource,state.recovery.best?.source)
      await checkRoomPixels(page,out+'/'+tag+'-'+name+'-chart.png')
      assert.equal((await switchView('recovery')).room.view,'recovery')
    }
    const chair=async()=>{
      assert.equal(await page.locator('#returnRoom').count(),1,'recovery chair unavailable')
      await use('b','returnRoom')
      await page.locator('#controlHall').waitFor({timeout:12000})
      return frame()
    }
    const select=async label=>{
      const choices=page.locator('#watchOrder')
      if(touch){
        await choices.selectOption({label},{timeout:4000})
        await frame()
      }else{
        for(let i=0;i<10&&(await choices.locator('option:checked').textContent())!==label;i++)await use('q')
      }
      assert.equal(await choices.locator('option:checked').textContent(),label)
    }
    const send=async label=>{
      await select(label)
      const s=(await frame()).state
      assert.ok(await page.locator('#watchApply').isEnabled(),label+' '+s.tick)
      const n=(await use('Enter','watchApply')).state
      assert.equal(n.sequence,s.sequence+1,label)
      return n
    }
    await page.goto(base+'/flight.html?manual&mute&probe'+(tag==='gpu'?'':'&quality=low&backend=gl'))
    await page.locator('#chooseStart').click()
    await page.locator('#phaseList button:nth-child('+(full?3:6)+')').click()
    await use('Enter','phaseFly')
    const hit=full?5106282:245999
    assert.equal((await frame()).state.tick,String(hit))
    await to(hit+1)
    await use('n','returnOpen')
    await page.locator('#returnChoices button').last().click()
    assert.equal((await frame()).state.role,7)
    await chair()
    const initial=await shot('landed')
    assert.equal(initial.recovery.best.source,'prediction')
    await plot('prediction')
    assert.ok(await page.locator('#watchApply').isDisabled())
    await to(hit+60)
    assert.equal((await shot('beacon')).recovery.best.source,'flash')
    await to(hit+68)
    assert.equal((await shot('transit')).recovery.radio,null)
    await to(hit+69)
    const located=await shot('report')
    assert.equal(located.recovery.best.source,'radio')
    assert.ok(Math.abs(located.recovery.best.uncertainty-20.675)<1e-8)
    await use('d','toOther')
    assert.equal((await frame()).room.view,'director')
    if(touch)await page.locator('#roomPlace').selectOption('recovery')
    else await use('y')
    await to(hit+480)
    await shot('ready')
    await use('Space','deskPause')
    assert.ok(await page.locator('#watchApply').isDisabled())
    await use('Space','deskPause')
    if(!full){
      assert.equal((await send('Go to fixed point')).recovery.boat.order,'fixed')
      await to(hit+580)
      await shot('point')
      await plot('fixed')
      await send('Hold position')
      assert.equal((await frame()).state.recovery.boat.order,'hold')
      await send('Follow updates')
      await use('b','openRoom')
      assert.ok(await page.locator('#returnPanel').isVisible())
      assert.ok(await page.locator('#returnChoices').getByText('Set heading').isVisible())
      await chair()
      await to(hit+1500)
      await shot('follow')
      await use('k','toCrew')
      assert.equal((await frame()).state.role,1)
    }else{
      for(const [tick,action,name] of [[5106762,'Launch and follow','underway'],[5110348,'Send swimmer','swimmer'],
        [5111001,'Begin tow','tow'],[5136220,'Transfer to ship','winches'],[5136435,'Haul in','haul'],
        [5139417,'Latch fixture','fixture'],[5139417,'Close stern gate','gate'],[5139777,'Drain well','pump'],
        [5144522,'Equalize pressure','balance'],[5144618,'Open hatch','open'],[5144658,'Assist centre seat','first'],
        [5145158,'Assist left seat','second'],[5145658,'Assist right seat','last']]){
        await to(tick)
        await send(action)
        await shot(name)
        if(['swimmer','tow','second'].includes(name))await plot(name)
      }
      await to(5146158)
      const complete=await shot('complete')
      assert.equal(complete.phase,'recovered')
      assert.equal(complete.recovery.egress.received,7)
      for(const id of ['job','deskRate','deskPause','toOther','toCrew'])
        assert.ok(await page.locator('#'+id).isDisabled(),id+' should be unavailable on completion')
      assert.ok(await page.locator('#roomPlace option[value="director"]').isDisabled())
      assert.ok(await page.locator('#watchOrder').isHidden())
      assert.ok(await page.locator('#roomSearch').isHidden())
      await plot('archive')
      await use('b','openRoom')
      assert.equal(await page.locator('#returnTitle').innerText(),'Crew recovered')
      assert.ok(await page.locator('#returnReview').isVisible())
    }
    await writeFile(out+'/'+tag+'.json',JSON.stringify(trace))
    assert.deepEqual(errors,[])
    console.log(tag,trace.length,'frames',full?'well deck and three assisted transfers':'fixed position, hold and follow', 'passed')
    await page.close()
  }
}finally{await browser.close()}
