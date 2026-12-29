// Follow the same editable short as a first-time director. No injected
// simulation or camera values. Exercise the entire link and the manual path.
import assert from 'node:assert/strict'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {createHash} from 'node:crypto'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {sampleCosts} from './film-cost.mjs'
import {openBrowser} from './browser.mjs'

const out=process.env.ART??'../artifacts/short-flight'
const base=process.env.BASE??'http://127.0.0.1:4185'
const scene=process.env.SCENE??'window'
const india=scene==='india'||scene==='longpass'
const orbit=scene==='window'||india
const want=['range','cabin','onboard']
if(india)want.push('earth')
if(orbit)want.push('starboardProfile','right')
if(india)want.push('earth')
await mkdir(out,{recursive:true})
const browser=await openBrowser()
// The process sum includes browser overhead and may include shared pages
// more than once. A sampling interval does not bound the true peak.
const meter=process.env.RSS&&process.platform!=='win32'?await browser.newBrowserCDPSession():null
let measuring=false
const rss=[]
async function measure(){
  if(!meter||measuring)return
  measuring=true
  try{
    const {processInfo}=await meter.send('SystemInfo.getProcessInfo')
    const ids=processInfo.map(p=>p.id).filter(i=>i>1&&Number.isSafeInteger(i))
    if(!ids.length)return
    const {stdout}=await promisify(execFile)('ps',['-o','rss=','-p',ids.join(',')])
    rss.push(stdout.trim().split(/\s+/).map(Number).reduce((a,b)=>a+b,0))
  }finally{measuring=false}
}
const timer=meter?setInterval(()=>measure().catch(()=>{}),180):undefined
try{
 for(const tier of ['gl','gpu']){
  if(process.env.ONLY&&process.env.ONLY!==tier)continue
  rss.length=0
  const page=await browser.newPage({viewport:{width:1320,height:790},reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
  page.on('console',e=>{if(e.type()==='error'||/shader error|validation error/i.test(e.text()))errors.push(e.text())})
  const el=id=>page.locator('#film'+id)
  const click=id=>el(id).click({timeout:12500})
  const input=async(id,n)=>{await el(id).fill(String(n));await el(id).press('Enter')}
  const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
  const ready=t=>page.waitForFunction(t=>window.render_game_to_text&&JSON.parse(window.render_game_to_text()).presented===String(t),t,{timeout:80000})
  const shot=async name=>{
    await page.screenshot({path:out+'/'+tier+'-'+name+'.jpg',quality:92})
    assert.deepEqual(errors,[])
  }
  const frames=[]
  async function still(expected){
    if(!process.env.STILLS)return
    const {state,film,eye,presented,audio}=await read()
    assert.equal(+presented,film.tick)
    const pending=page.waitForEvent('download')
    await click('Still')
    const image=await pending
    const hash=data=>createHash('sha256').update(data).digest('hex')
    const data=await readFile(await image.path())
    const meta={tick:film.tick,camera:film.camera,eye,audio:audio.pose,
      state:hash(JSON.stringify(state)),image:hash(data)}
    if(expected&&meta.image!==expected.image)await image.saveAs(out+'/'+tier+'-'+film.tick+'-changed.png')
    else if(process.env.KEEP&&!expected)await image.saveAs(out+'/'+tier+'-'+film.tick+'.png')
    await image.delete()
    if(expected)assert.deepEqual(meta,expected)
    else frames.push(meta)
  }
  const route=(process.env.QUERY??'')+'&mute&probe&'+(tier==='gl'?'backend=gl&quality=low':'quality=high')
  const dialog=()=>el('ReelPanel').evaluate(d=>{
    const {top,bottom,left,right}=document.getElementById('filmReelPlay').getBoundingClientRect()
    const box=d.getBoundingClientRect()
    const play=top>=box.top&&bottom<=box.bottom&&left>=box.left&&right<=box.right
    return {open:d.open,w:d.scrollWidth,clip:d.clientWidth,play}
  })
  await page.goto(base+'/flight.html?film='+scene+'&reel=flight'+route)
  await el('ReelPanel').waitFor({timeout:80000})
  await shot('ready')
  const original=await read(),list=original.film.reel
  assert.equal(original.backend,tier==='gl'?'WebGL 2':'WebGPU')
  assert.equal(original.film.playing,false)
  assert.equal(list.length,want.length)
  if(orbit){
    assert.ok(await el('India').isVisible())
    assert.equal(await el('India').isChecked(),india)
  }
  assert.equal(await page.evaluate(()=>document.activeElement.id),'filmReelPlay')
  const tracks=list.map(c=>original.film.cameras.find(t=>t.id===c.camera))
  assert.deepEqual(tracks.map(t=>t.pose.mount),want)
  console.log(tier,scene,list,await el('ReelLength').innerText())
  assert.ok(list[0].start<1200&&list[0].end>1320)
  for(const [width,height] of [[960,540],[390,780],[320,568]]){
    await page.setViewportSize({width,height})
    const d=await dialog()
    await shot(String(width))
    assert.ok(d.open&&d.w<=d.clip+1,JSON.stringify(d))
    assert.ok(d.play,'Play reel must remain visible at '+width+' × '+height)
    assert.ok(await el('ReelPlay').isEnabled())
  }
  await page.setViewportSize({width:1320,height:790})
  if(!process.env.FRESH){
    await click('ReelUndo')
    const empty=await read()
    assert.equal(empty.film.reel,undefined)
    assert.equal(empty.film.cameras.length,original.film.cameras.length-want.length)
    assert.deepEqual(empty.film.cuts,original.film.cuts)
    if(india){
      await el('India').uncheck()
      await click('Short')
      const short=await read()
      assert.deepEqual(short.film.reel.map(c=>c.start),[1168,1348,3902,234353,234427])
      await click('ReelUndo')
      await el('India').check()
    }
    await click('Short')
    const restored=await read()
    for(const k of ['cuts','cameras','speeds','source','reel'])assert.deepEqual(restored.film[k],original.film[k])
    await click('ReelClose')
    const show=async()=>{await click('EditTab');await click('Reel')}
    if(!process.env.FAST){
      for(const [i,clip] of list.entries()){
        await show()
        await el('ReelList').locator('button').nth(i).click()
        await click('ClipCue')
        await ready(clip.start)
        const r=await read()
        assert.equal(r.film.camera,clip.camera)
        assert.equal(r.film.mount,want[i])
        assert.ok(r.film.keys.some(k=>k.tick===clip.start))
        if(['cabin','starboardProfile','right'].includes(want[i]))assert.equal(r.audio.pose[4],2)
        if(want[i]==='earth'){
          assert.equal(r.audio.pose[4],0)
          assert.equal(r.audio.pose[17],0)
          assert.equal(r.film.target,'surface')
          assert.ok(r.state.network.stations[0].visible)
        }
        await shot('in-'+i)
        await still()
        if(i===1&&process.env.RECUT){
          assert.ok(process.env.STILLS)
          const ref=frames.at(-1)
          for(let n=0;n<Number(process.env.RECUT);n++){
            for(const j of [0,1]){
              await show()
              await el('ReelList').locator('button').nth(j).click()
              await click('ClipCue')
              await ready(list[j].start)
              if(j===0){
                await input('Tick',list[0].end-1)
                await ready(list[0].end-1)
              }
            }
            await still(ref)
          }
          console.log(tier,process.env.RECUT,'range to cabin repeats matched')
        }
        if(i===0){
          assert.equal(r.audio.pose[14],-1,'no emitted ignition path before lighting')
          await input('Tick',1200)
          await ready(1200)
          const shotFrame=await read()
          assert.equal(shotFrame.film.camera,clip.camera)
          const f=shotFrame.state,[x,y,z]=f.range.optical.pier
          const c=Math.cos(f.railYaw),s=Math.sin(f.railYaw),p=[c*x-s*y,x*s+c*y,z]
          let expected=Math.hypot(...p)/f.padSound
          for(let j=0;j<8;j++)expected=Math.hypot(...p.map((v,k)=>v-expected*f.padWind[k]))/f.padSound
          const lag=shotFrame.audio.pose[14]
          console.log('ignition travel time',lag,expected)
          assert.ok(lag>5&&lag<6&&Math.abs(lag-expected)<.001)
          assert.ok(1200+20*lag<clip.end)
          await shot('ignition')
          await still()
        }
        if(process.env.STILLS){
          const transitions=[[1201,1250,1305],[1355],[3920,3921,3952],[234396],[234439]]
          if(india){
            transitions.splice(3,0,[124917])
            transitions.push([1192937])
          }
          for(const t of transitions[i]){
            await input('Tick',t)
            await ready(t)
            await still()
          }
        }
        await input('Tick',clip.end-1)
        await ready(clip.end-1)
        const last=await read()
        assert.equal(last.film.camera,clip.camera)
        assert.equal(last.film.source.record,original.film.source.record)
        await shot('out-'+i)
        await still()
        console.log(tier,'checked shot',i,r.film.focal,last.film.focal,r.audio.pose[14])
      }
    }
    if(frames.length){
      await writeFile(out+'/'+tier+'-stills.json',JSON.stringify(frames))
      if(process.env.MATCH){
        const expected=JSON.parse(await readFile(process.env.MATCH+'/'+tier+'-stills.json','utf8'))
        assert.equal(frames.length,expected.length)
        for(const [i,f] of frames.entries())assert.deepEqual(f,expected[i],'Changed frame or state at tick '+f.tick)
        console.log(tier,frames.length,'clean frames, eyes, state and audio matched')
      }
      if(process.env.FRAMES_ONLY){await page.close();continue}
    }
    if(process.env.WITH_EDITOR){
      await show()
      await el('HideReel').uncheck()
      await click('ReelClose')
    }
    await click('Save')
    await page.waitForSelector('#filmEditor[data-saved=true]')
    await page.goto(base+'/flight.html?film=launch'+route)
    await ready(1200)
    await click('Library')
    await page.locator('#filmProjects [data-open]').first().click()
    await page.waitForFunction(n=>JSON.parse(window.render_game_to_text()).film.reel?.length===n,list.length,{timeout:80000})
    const opened=await read()
    for(const k of ['cuts','cameras','speeds','source','reel'])assert.deepEqual(opened.film[k],original.film[k])
    await el('Rate').selectOption(process.env.RATE??'5')
    await show()
    assert.equal(await el('HideReel').isChecked(),!process.env.WITH_EDITOR,'Restore the screening setting')
  }
  if(process.env.FRESH&&process.env.RATE){
    await click('ReelClose')
    await el('Rate').selectOption(process.env.RATE)
    await click('EditTab')
    await click('Reel')
  }
  for(let pass=0;pass<(process.env.REPEAT?2:1);pass++){
    const suffix=pass?'-repeat':''
    if(pass){
      await click('EditTab')
      await click('Reel')
    }
    const finish=process.env.TRACE?await sampleCosts(page):null
    await page.evaluate(()=>{
      window.air=[]
      function watch(){
        const {state,presented,film:f,audio}=JSON.parse(window.render_game_to_text())
        if(f.playing&&!f.seeking&&!f.cuing&&f.tick!==window.air.at(-1)?.tick)
          window.air.push({clip:f.clip,tick:f.tick,presented:+presented,shot:f.camera,mount:f.mount,
            receiver:audio.pose?.[4],lag:audio.pose?.[14],time:performance.now(),altitude:state.altitude})
        if(!window.air.length||f.playing)requestAnimationFrame(watch)
      }
      requestAnimationFrame(watch)
    })
    if(process.env.PRIMED){
      assert.ok(await el('HideReel').isChecked(),'Clean preview must prepare every cut')
    }
    const begin=await page.evaluate(()=>performance.now())
    await click('ReelPlay')
    await page.waitForFunction(()=>window.air?.length>0&&!JSON.parse(window.render_game_to_text()).film.playing&&document.querySelector('#filmStatus').textContent==='Reel ended'||document.querySelector('#filmStatus').dataset.error==='true',null,{timeout:100000})
    const air=await page.evaluate(()=>window.air)
    if(finish)await finish(out+'/'+tier+suffix+'-cost.json')
    const times=air.slice(1).map((r,i)=>({ms:r.time-air[i].time,tick:r.tick,cut:r.clip!==air[i].clip}))
    const cuts=times.filter(r=>r.cut).map(r=>Math.round(r.ms))
    const worst=times.slice().sort((a,b)=>b.ms-a.ms)[0]
    const cpu=await page.evaluate(()=>performance.memory?.usedJSHeapSize)
    const peakKiB=rss.length?Math.max(...rss):null
    if(meter)assert.ok(peakKiB>0)
    if(process.env.PRIMED){
      assert.equal(cuts.length,list.length-1)
      assert.ok(Math.max(...cuts)<100,'Late cut at '+cuts.join(', ')+' ms')
      assert.ok(await el('Warm').isHidden())
    }
    const perf={peakKiB,lights:(await read()).lightingCache,lead:Math.round(air[0].time-begin),cuts,worst,heap:cpu}
    console.log(tier+suffix,JSON.stringify(perf))
    await writeFile(out+'/'+tier+suffix+'.json',JSON.stringify({backend:original.backend,list,air,tracks,perf}))
    assert.equal(await el('Status').innerText(),'Reel ended')
    for(const [i,c] of list.entries()){
      const rows=air.filter(a=>a.clip===i)
      assert.equal(rows[0]?.tick,c.start)
      assert.equal(rows.at(-1)?.tick,c.end-1)
      assert.ok(rows.every(a=>a.presented===a.tick&&a.shot===c.camera&&a.mount===want[i]))
    }
    if(india&&process.env.PRIMED&&!process.env.RATE&&process.env.FRESH)
      for(const t of [124917,1192937])assert.ok(air.some(a=>a.tick===t))
    for(const t of orbit?[1200,3920,234439]:[1200,3920])assert.ok(air.some(a=>a.tick===t))
    await shot('end'+suffix)
    console.log(tier,process.env.FRESH?'direct play':'restored, played',air.length,'frames through',list.length,'clips')
  }
  await page.close()
 }
}finally{clearInterval(timer);await browser.close()}
