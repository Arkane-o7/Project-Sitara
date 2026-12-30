// Start through the player-facing stern handoff. Count actual shader
// construction separately from submitting the frame and waiting for WebGPU.
// A new page resets Three's cache. The OS and driver may still be warm.
import {openBrowser} from './browser.mjs'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/verify/well-cost'
await mkdir(out,{recursive:true})
const browser=await openBrowser()
const cases=[['gpu','high'],['gl','low&backend=gl']]
try{
 for(const [tag,tier] of cases){
  if(process.env.ONLY&&!process.env.ONLY.split(',').includes(tag))continue
  const page=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'})
  const rows=[],errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error'||/validation error|shader error/i.test(m.text()))errors.push(m.text())})
  await page.addInitScript(()=>{
    let count
    window.takeCosts=()=>{
      const r=count
      count={shaders:0,characters:0,longest:0,pipelines:0,targets:{},wait:0}
      return r
    }
    window.takeCosts()
    function trace(proto,key,visit){
      const api=proto?.[key]
      if(!api)return
      proto[key]=function(...args){visit(...args);return api.apply(this,args)}
    }
    function source(text){
      count.shaders++
      count.characters+=text.length
      count.longest=Math.max(count.longest,text.length)
    }
    const link=d=>{
      count.pipelines++
      const pass=d?.fragment?.targets?.[0],samples=d?.multisample?.count??1
      const label=(pass?.format??'depth')+'-'+samples
      count.targets[label]=1+(count.targets[label]??0)
    }
    const device=window.GPUDevice?.prototype,queue=window.GPUQueue?.prototype
    trace(device,'createShaderModule',d=>source(d.code))
    trace(device,'createRenderPipeline',link)
    trace(device,'createRenderPipelineAsync',link)
    trace(WebGL2RenderingContext.prototype,'shaderSource',(_,s)=>source(s))
    trace(WebGL2RenderingContext.prototype,'linkProgram',link)
    if(queue){
      const wait=queue.onSubmittedWorkDone
      queue.onSubmittedWorkDone=async function(){
        const start=performance.now(),frame=count
        await wait.call(this)
        frame.wait+=performance.now()-start
      }
    }
  })
  const step=async(label,tick,photo=false)=>{
    const {row,state,events}=await page.evaluate(async({label,tick})=>{
      const read=()=>JSON.parse(window.render_game_to_text())
      const now=Number(read().state.tick)
      if(now>tick)throw Error('Passed requested tick '+tick)
      const start=performance.now()
      await window.advanceTime(50*(tick-now),true)
      const total=performance.now()-start
      const {state,memory,backend,events,mode,rescue}=read()
      const calls=window.takeCosts()
      const row={label,tick,backend,mode,parts:rescue.length,depth:state.recovery.well.depth,
        ...calls,total,stepAndSubmit:total-calls.wait,bytes:memory.total}
      return {row,state,events}
    },{label,tick})
    assert.equal(state.tick,String(tick))
    assert.equal(row.backend,tag==='gpu'?'WebGPU':'WebGL 2')
    rows.push(row)
    if(photo){
      const start=performance.now()
      await page.screenshot({path:out+'/'+tag+'-'+label+'.png',timeout:6000})
      row.readback=performance.now()-start
    }
    console.log(tag,label,tick,row.mode,row.parts,row.pipelines,row.shaders,row.longest,
      Math.round(row.stepAndSubmit),Math.round(row.wait),Math.round(row.readback??0))
    assert.deepEqual(errors,[])
    return {state,events}
  }
  try{
    await page.goto(base+'/flight.html?manual&probe&mute&quality='+tier)
    await page.waitForFunction(()=>window.render_game_to_text&&document.querySelector('#loading').hidden)
    await page.keyboard.press('p')
    await page.locator('#phasePicker').waitFor()
    await page.keyboard.press('4')
    await page.keyboard.press('Enter')
    await page.locator('#returnPanel').waitFor()
    const initial=await step('stern',5136220,true)
    assert.equal(initial.state.role,7)
    for(const [tick,i,label] of [[5136220,0,'secure'],[5136435,0,'haul'],[5139417,2,'fixture'],
      [5139417,0,'gate'],[5139777,0,'drain'],[5144522,0,'pressure'],[5144618,0,'hatch'],
      [5144658,1,'first'],[5145158,0,'second'],[5145658,2,'last']]){
      const before=(await step(label,tick,['fixture','pressure','hatch','first','second'].includes(label))).state
      assert(before.returnDesk.options[i].enabled,label)
      await page.locator('#returnChoices button').nth(i).click({timeout:6000})
      const after=(await step(label+'-sent',tick)).state
      assert.equal(after.sequence,before.sequence+1)
      if(label==='drain'){
        for(const n of [5143350,5144110,5144450,5144521])await step('draining-'+n,n,n===5144450)
      }
      if(label==='first'){
        for(const n of [5144659,5144718,5144780,5144880])await step('transfer-'+n,n,n===5144780)
      }
    }
    const end=await step('received',5146158,true)
    assert.deepEqual(end.events.filter(e=>e.kind==='crew-received').map(e=>e.value),[2,1,3])
    assert.equal(end.state.phase,'recovered')
    assert.equal(end.state.recovery.egress.received,7)
    assert.deepEqual((await step('repeat',5146158)).state,end.state)
    assert(rows[0].pipelines>0&&rows[0].shaders>0,'Graphics probes are required')
    // Monitor surfaces can first enter the view through the opened hatch.
    // The lighting change must not recompile every suit and deck surface.
    assert(rows.find(r=>r.label==='hatch-sent').pipelines<=2,'Hatch rebuilt the deck')
    const drain=rows.filter(r=>r.label.startsWith('draining')).reduce((a,r)=>a+r.pipelines,0)
    assert(drain<=3,'Arriving platform rebuilt the well')
    // Allow new geometry, shadow and visor pipelines, but guard against
    // a complete duplicate lighting set when switching to ambient occlusion.
    assert(rows.find(r=>r.label==='pressure').pipelines<=30,'Dry deck repeated a set of materials')
  }finally{
    await writeFile(out+'/'+tag+'.json',JSON.stringify(rows,null,2))
    await page.close()
  }
 }
}finally{await browser.close()}
