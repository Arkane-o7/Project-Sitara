// Exercise the real clock and the same DOM controls the player uses.
// No manual stepping or injected saves. The worker may already be ahead
// of the rendered frame. Mesh poses and digits must agree with that frame.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'

const dir=process.env.ART??'../artifacts/verify/crew-live'
const base=process.env.BASE??'http://127.0.0.1:4173'
await mkdir(dir,{recursive:true})
const browser=await openBrowser()
try{
  for(const [tag,width,height,query] of [['gpu',1920,1080,'&quality=high'],['gl',1280,720,'&backend=gl&quality=low']]){
    if(process.env.ONLY&&process.env.ONLY!==tag)continue
    const page=await browser.newPage({viewport:{width,height}})
    page.setDefaultTimeout(24000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',e=>{if(e.type()==='error'||/validation error|shader error/i.test(e.text()))errors.push(e.text())})
    const click=id=>page.locator('#'+id).click()
    const key=k=>page.keyboard.press(k)
    const wait=condition=>page.waitForFunction(condition)
    const state=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()).state)
    const snap=name=>page.screenshot({path:dir+'/'+tag+'-'+name+'.png'})
    const data={}
    async function sample(name,count){
      const rows=await page.evaluate(async n=>{
        const samples=[]
        for(let i=0;i<=n;i++){
          const at=await new Promise(r=>requestAnimationFrame(r))
          // Include microtasks as the worker finishes an in-flight request.
          await Promise.resolve()
          const f=JSON.parse(window.render_game_to_text())
          const s=f.state,p=s.prep,t=p.trip,seat=p.crew[s.crew-1]
          const walking=t?.stage==='walk'||t?.stage==='deck'
          const unit=walking?'% walked':t?'m/s':'kPa gauge'
          const expected=walking?String(Math.round(t.progress*100)):t?t.speed.toFixed(1):(seat.pressurePa/1000).toFixed(2)
          const parts=(t?f.transport:f.fitting).parts
          let drift=0
          for(const pose of p.rig){
            const mesh=parts.find(m=>m.id===pose.id)
            const position=t?mesh.r:mesh.position
            const rotation=t?mesh.q:mesh.rotation
            const [x,y,z]=pose.r,[a,b,c,d]=pose.q
            drift=Math.max(drift,Math.hypot(x-position[0],z-position[1],-y-position[2]),
              Math.hypot(b-rotation[0],d-rotation[1],-c-rotation[2],a-rotation[3]))
          }
          samples.push({at,unit,expected,drift,backend:f.backend,role:s.role,rate:s.rate,
            tick:Number(s.tick),worker:Number(f.workerTick),events:s.events,shown:f.events.length,
            stage:t?.stage??seat.step,advance:t?.stage==='ride'?t.distance:t?t.progress:seat.pressurePa,
            reading:document.querySelector('#crewReading').textContent,
            label:document.querySelector('#crewUnit').textContent})
        }
        return samples
      },count)
      data[name]=rows
      await writeFile(dir+'/'+tag+'.json',JSON.stringify(data))
      assert.equal(rows.length,count+1)
      for(const r of rows){
        assert.equal(r.backend,tag==='gpu'?'WebGPU':'WebGL 2')
        assert.equal(r.role,1)
        assert.equal(r.rate,1)
        assert.equal(r.reading,r.expected)
        assert.equal(r.label,r.unit)
        assert.equal(r.shown,r.events)
        assert.ok(r.worker>=r.tick)
        assert(r.drift<1e-6,JSON.stringify(r))
      }
      const first=rows[0],last=rows.at(-1)
      const dt=rows.slice(1).map((r,i)=>r.at-rows[i].at).sort((a,b)=>a-b)
      const simulated=(last.tick-first.tick)*50
      const elapsed=last.at-first.at
      assert(last.advance>first.advance,JSON.stringify([first,last]))
      assert(Math.abs(elapsed-simulated)<Math.max(210,elapsed*.14),JSON.stringify([elapsed,simulated]))
      console.log(tag,name,count,'frames',Math.round(elapsed),'ms',simulated,'simulated ms',
        'median',dt[Math.floor(.5*count)].toFixed(2),'p95',dt[Math.floor(.95*count)].toFixed(2),
        'max frame error m or quaternion',Math.max(...rows.map(r=>r.drift)))
      await snap(name)
    }
    await page.goto(base+'/flight.html?probe&mute'+query)
    await click('begin')
    await click('suitUp')
    await click('crewAuto')
    await key('2')
    await wait(()=>JSON.parse(window.render_game_to_text()).state.prep.crew[0].pressurePa>1500)
    await key('1')
    await wait(()=>JSON.parse(window.render_game_to_text()).state.rate===1)
    await sample('pressure',78)
    await key('2')
    await wait(()=>JSON.parse(window.render_game_to_text()).state.prep.ready)
    await key('1')
    await click('crewAction')
    await wait(()=>JSON.parse(window.render_game_to_text()).state.prep.trip?.speed>1.5)
    await sample('bend',140)
    await click('crewHold')
    await wait(()=>{const t=JSON.parse(window.render_game_to_text()).state.prep.trip;return t.hold&&t.speed===0})
    const halt=await state()
    await snap('brake')
    await key('2')
    await wait(()=>JSON.parse(window.render_game_to_text()).state.rate===10)
    const waiting=await state()
    assert.deepEqual(waiting.prep.trip,halt.prep.trip)
    await click('crewHold')
    await wait(()=>JSON.parse(window.render_game_to_text()).state.prep.trip.door===1)
    await click('crewAction')
    await wait(()=>JSON.parse(window.render_game_to_text()).state.prep.trip.feet[2]>-6.7)
    await key('1')
    await wait(()=>JSON.parse(window.render_game_to_text()).state.rate===1)
    await sample('stair',120)
    await key('2')
    await wait(()=>JSON.parse(window.render_game_to_text()).state.prep.trip.stage==='deck')
    await key('1')
    await click('crewAction')
    await wait(()=>JSON.parse(window.render_game_to_text()).mode==='walk')
    const f=await state()
    assert(f.access.suited&&!f.prep&&!f.boarded)
    assert.deepEqual(errors,[])
    console.log(tag,'live controls, brake, door, deck handover at tick',f.tick)
    await page.close()
  }
}finally{
  await browser.close()
}
