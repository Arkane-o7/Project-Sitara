// Follow a player's automatically assembled reel on the ground and in space.
// Every in/out and interior mission boundary must be a pose from the same pilot.
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {mkdir,writeFile} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'
import {yardCommands} from './yard-route.mjs'

const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/film-highlights'
await mkdir(out,{recursive:true})
const native=(commands,times)=>{
  const result=spawnSync(process.env.PILOT??'../build/native/pilot',[],{
    input:[...commands,...times.map(t=>'seek '+t)].join('\n')+'\n',encoding:'utf8',maxBuffer:32*1024*1024})
  assert.equal(result.status,0,result.stderr)
  const rows=result.stdout.trim().split('\n').map(s=>JSON.parse(s))
  assert.ok(rows.every(r=>!r.result),rows.find(x=>x.result)?.message)
  return {save:rows[commands.length-1].save,events:rows.slice(0,commands.length).flatMap(r=>r.events),
    frames:rows.slice(commands.length)}
}
const browser=await openBrowser()
try{
 for(const tier of ['gl','gpu']){
  if(process.env.ONLY&&process.env.ONLY!==tier)continue
  for(const [scene,tick,commands] of [
    ['junction',114950,yardCommands],
    ['window',234439,['prepare 7','work 5146158','adopt','save']]
  ]){
    if(process.env.SCENE&&process.env.SCENE!==scene)continue
    const page=await browser.newPage({viewport:{width:1180,height:690},reducedMotion:'reduce'})
    const errors=[]
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
    page.on('console',e=>{if(e.type()==='error'||/shader error|validation error/i.test(e.text()))errors.push(e.text())})
    const el=id=>page.locator('#film'+id)
    const click=id=>el(id).click({timeout:5400})
    const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
    const shot=name=>page.screenshot({path:out+'/'+tier+'-'+scene+'-'+name+'.jpg',quality:89})
    const ready=t=>page.waitForFunction(t=>window.render_game_to_text&&JSON.parse(window.render_game_to_text()).presented===String(t),t,{timeout:80000})
    await page.addInitScript(()=>{
      window.frameGaps=[]
      window.blocked=[]
      let last=performance.now()
      function pace(now){
        if(now-last>80)window.frameGaps.push([Math.round(now),Math.round(now-last)])
        last=now
        requestAnimationFrame(pace)
      }
      requestAnimationFrame(pace)
      new PerformanceObserver(list=>{
        for(const e of list.getEntries())window.blocked.push([Math.round(e.startTime),Math.round(e.duration)])
      }).observe({type:'longtask'})
    })
    const before=performance.now()
    await page.goto(base+'/flight.html?film='+scene+'&mute&'+(tier==='gl'?'backend=gl&quality=low':'quality=high'))
    await ready(tick)
    const presented=performance.now()-before
    // The first WebGPU frame can still be compiling when the pilot is ready.
    // Measure readiness independently of the input deadline below.
    await page.waitForFunction(()=>!document.querySelector('#filmEditor dialog[open]'))
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true)))))
    const stable=performance.now()-before
    const metrics=()=>page.evaluate(()=>({gaps:window.frameGaps,work:window.blocked,
      size:[document.querySelector('canvas').width,document.querySelector('canvas').height]}))
    console.log(tier,scene,'presented and stable, ms',Math.round(presented),Math.round(stable),await metrics())
    await el('Rate').selectOption('10')
    await click('EditTab')
    await click('Reel')
    await click('Highlights')
    const f=await read(),clips=f.film.reel
    console.log(tier,scene,clips.map(c=>c.name))
    assert.equal(f.backend,tier==='gl'?'WebGL 2':'WebGPU')
    if(scene==='junction')assert.equal(clips.length,7)
    if(scene==='window')for(const name of ['At the window','Coming home','Blackout','Under canopy','Splashdown','Stern handoff'])
      assert.ok(clips.some(c=>c.name===name),name)
    const times=clips.flatMap(c=>[c.start,c.end-1])
    const row=native(commands,times)
    assert.equal(row.save,f.film.source.record)
    const boundaries=clips.map(c=>[...new Set([c.start,c.end-1,...row.events.map(e=>+e.tick),
      ...f.film.cuts.map(c=>c.tick)].filter(t=>t>=c.start&&t<c.end))].sort((a,b)=>a-b))
    const stamps=[...new Set(boundaries.flat())].sort((a,b)=>a-b)
    const reference=native(commands,stamps)
    const nativeAt=new Map(stamps.map((t,i)=>[t,reference.frames[i].state]))
    await page.evaluate(stamps=>{
      window.visited=[]
      function capture(){
        const {film:f,presented,state}=JSON.parse(window.render_game_to_text())
        if(f.playing&&!f.cuing&&!f.seeking&&f.tick!==window.visited.at(-1)?.tick){
          window.visited.push({clip:f.clip,tick:f.tick,presented:+presented,mount:f.mount,
            state:stamps.includes(f.tick)?state:undefined})
        }
        if(!window.visited.length||f.playing)requestAnimationFrame(capture)
      }
      requestAnimationFrame(capture)
    },stamps)
    const finish=process.env.TRACE?(await import('./film-cost.mjs')).sampleCosts:undefined
    const costs=finish?await finish(page):undefined
    const began=performance.now()
    await click('ReelPlay')
    await page.waitForFunction(()=>document.getElementById('filmStatus').textContent==='Reel ended'||
      document.getElementById('filmStatus').dataset.error==='true',undefined,{timeout:82000})
    await costs?.(out+'/'+tier+'-'+scene+'-cost.json')
    const seen=await page.evaluate(()=>window.visited)
    const previewMs=performance.now()-began
    const perf=await metrics()
    console.log(tier,scene,'preview ms',Math.round(previewMs),'largest frame gaps ms',
      perf.gaps.map(r=>r[1]).sort((a,b)=>b-a).slice(0,4))
    await writeFile(out+'/'+tier+'-'+scene+'.json',JSON.stringify({clips,boundaries,seen,perf,presented,stable,previewMs}))
    assert.equal(await el('Status').innerText(),'Reel ended')
    for(const [i,c] of clips.entries()){
      const range=seen.filter(r=>r.clip===i)
      assert.ok(range.length>0,c.name)
      assert.deepEqual(range[0].state,row.frames[2*i].state)
      assert.deepEqual(range.at(-1).state,row.frames[2*i+1].state)
      assert.ok(range.every(r=>r.tick===r.presented&&r.tick>=c.start&&r.tick<c.end))
      for(const t of boundaries[i]){
        const frame=range.find(r=>r.tick===t)
        assert.ok(frame,c.name+' missed '+t)
        assert.deepEqual(frame.state,nativeAt.get(t),c.name+' flight state at '+t)
      }
    }
    if(scene==='window'){
      assert.equal(seen[0].mount,'cabin')
      const sight=+row.events.find(e=>e.kind==='earth-observed').tick
      assert.equal(seen.find(f=>f.tick===sight-69)?.mount,'starboardProfile')
      assert.equal(seen.find(f=>f.tick===sight-12)?.mount,'right')
      assert.equal(seen.find(f=>f.tick===sight)?.mount,'right')
      assert.ok(clips[0].camera)
      assert.equal(clips.at(-1).name,'Stern handoff')
    }
    await shot('last')
    await click('Reel')
    await click('ReelExport')
    assert.equal(await el('UseReel').isChecked(),true)
    await el('Resolution').selectOption('960x540')
    await el('Fps').selectOption('24/1')
    assert.equal(await el('Render').isEnabled(),true)
    const forecast=await el('Forecast').textContent()
    const length=clips.reduce((acc,c)=>acc+c.end-c.start,0)
    assert.ok(forecast.startsWith(Math.ceil(length*24/20)+' frames'),forecast)
    console.log(tier,scene,seen.length,'poses,',boundaries.flat().length,'boundaries,',forecast)
    assert.deepEqual(errors,[])
    await page.close()
  }
 }
}finally{await browser.close()}
