// Cut from the player's own launch into the real, occupied cabin.
// Both the portrait and the cockpit must leave the exact physical state intact.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'

const base=process.env.BASE??'http://127.0.0.1:4350'
const out=process.env.ART??'../artifacts/flight-crew-cuts'
const mounts=['cabin','centreCrew','portCrew','starboardCrew','portProfile','starboardProfile']
await mkdir(out,{recursive:true})
const poses=new Map()
const browser=await openBrowser()
try{
  for(const [tag,quality] of [['gl','low&backend=gl'],['gpu','high']]){
    if(process.env.ONLY&&process.env.ONLY!==tag)continue
    const p=await browser.newPage({viewport:{width:1280,height:720}})
    const errors=[],report=[]
    p.on('pageerror',e=>errors.push(e.message))
    p.on('console',e=>{if(e.type()==='error'||/shader error|validation error/i.test(e.text()))errors.push(e.text())})
    await p.goto(base+'/flight.html?manual&probe&meter&isolated&quality='+quality)
    const key=k=>p.keyboard.press(k)
    const step=(ticks=0)=>p.evaluate(async n=>{
      await window.advanceTime(n*50)
      return JSON.parse(window.render_game_to_text())
    },ticks)
    await p.waitForFunction(()=>window.advanceTime&&document.querySelector('#loading').hidden)
    const started=performance.now()
    await p.click('#fly')
    const launch=await step()
    assert.equal(launch.state.met,-5)
    assert.equal(launch.mode,'chase')
    console.log(tag,'first chase',Math.round(performance.now()-started))
    await key('v')
    await key('u')
    assert.equal((await step(2826)).state.pilot.ready,'boosters')
    await key('Enter')
    const flight=await step(42)
    assert.equal(flight.state.met,138.4)
    assert.equal(flight.state.attached&3,0)
    async function shot(id,mode,action){
      await p.evaluate(()=>new Promise(requestAnimationFrame))
      const a=performance.now()
      if(action)await action()
      const r=await step()
      const b=performance.now()
      await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
      const c=performance.now()
      await p.screenshot({path:out+'/'+tag+'-'+id+'.jpg',quality:94})
      const end=performance.now()
      assert.deepEqual(errors,[])
      assert.deepEqual(r.state,flight.state)
      assert.equal(r.mode,mode)
      assert.equal(r.backend,tag==='gpu'?'WebGPU':'WebGL 2')
      assert.deepEqual(r.resolution,[1280,720])
      const pose=[r.state.tick,r.eye,r.optics]
      if(poses.has(id))assert.deepEqual(pose,poses.get(id))
      poses.set(id,pose)
      const row={id,mode,pose,submit:Math.round(b-a),twoFrames:Math.round(c-a),readback:Math.round(end-c),bytes:r.memory.total}
      console.log(tag,id,row.submit,row.twoFrames,row.readback)
      report.push(row)
      await writeFile(out+'/'+tag+'.json',JSON.stringify(report))
      return r
    }
    await shot('chase','chase')
    await shot('seat','seat',()=>key('x'))
    await shot('back','director',()=>key('x'))
    await shot('seat2','seat',()=>key('x'))
    if(process.env.BASELINE){await p.close();continue}
    const available=await p.locator('#camera option:enabled').evaluateAll(items=>items.map(o=>o.value))
    for(const name of mounts)assert.ok(available.includes(name),'Missing flight lens '+name)
    for(const name of mounts)await shot(name,name,()=>key('Shift+x'))
    await shot('return','seat',()=>key('x'))
    // Two animation frames plus the key dispatch and draw. Exclude screenshot
    // readback and the initial launch wait from this cut-only budget.
    for(const row of report.slice(1))assert.ok(row.twoFrames<150,tag+' stalled on '+row.id+' for '+row.twoFrames+' ms')
    await key('u')
    await p.selectOption('#camera','centreCrew')
    const close=await shot('instruments','centreCrew')
    assert.equal(await p.locator('#camera').inputValue(),'centreCrew')
    assert.ok(await p.locator('#cabin').isVisible())
    assert.doesNotMatch(await p.locator('#viewNote').textContent(),/Shroud in place/)
    await key('F2')
    await p.locator('#photoMode').waitFor()
    await p.selectOption('#shotCamera','cabin')
    assert.equal((await step()).mode,'cabin')
    const file=p.waitForEvent('download')
    await p.click('#takePhoto')
    await (await file).saveAs(out+'/'+tag+'-photo.png')
    await key('Escape')
    await p.locator('#photoMode').waitFor({state:'hidden'})
    const restored=await step()
    assert.deepEqual(restored.state,close.state)
    assert.deepEqual(restored.eye,close.eye)
    assert.deepEqual(restored.optics,close.optics)
    assert.equal(restored.mode,close.mode)
    await key('u')
    await p.setViewportSize({width:393,height:852})
    for(const name of ['centreCrew','portProfile','cabin']){
      await p.selectOption('#camera',name,{force:true})
      const r=await step()
      assert.equal(r.mode,name)
      assert.deepEqual(r.state,close.state)
      const full=report.find(row=>row.id===name).pose
      assert.deepEqual(r.eye,full[1])
      assert.ok(r.optics.vertical>full[2].vertical)
      if(name==='portProfile'){
        const cosine=r.optics.forward.reduce((v,c,k)=>v+c*full[2].forward[k],0)
        assert.ok(cosine<.99,'Narrow profile failed to turn toward the crew')
      }
      assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),393)
      await p.screenshot({path:out+'/'+tag+'-phone-'+name+'.jpg',quality:94})
    }
    assert.deepEqual(errors,[])
    console.log(tag,'camera menu, clean photo and return passed')
    await p.close()
  }
}finally{await browser.close()}
