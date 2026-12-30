import {openBrowser} from './browser.mjs'
import assert from 'node:assert/strict'
import {writeFile,mkdir} from 'node:fs/promises'

const base=process.env.BASE??'http://127.0.0.1:4173'
const dir=process.env.ART??'../artifacts/section/stress'
const browser=await openBrowser()
try{
  await mkdir(dir,{recursive:true})
  const cases=process.env.ONLY?.split(',')??['low','high']
  assert.ok(cases.length&&cases.every(k=>['low','high'].includes(k)))
  for(const [name,q] of [['low','&backend=gl&quality=low'],['high','']]){
    if(!cases.includes(name))continue
    const page=await browser.newPage({viewport:{width:1280,height:720}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
    await page.goto(base+'/flight.html?probe=1&manual=1&mute'+q)
    await page.click('#begin')
    const frame=()=>page.evaluate(()=>window.advanceTime(0))
    await frame()
    await page.click('#pause')
    await frame()
    await page.click('#inspect')
    await frame()
    await page.click('[data-visual="3"]')
    await frame()
    const sample=process.env.SECTION_PROFILE?await page.context().newCDPSession(page):null
    if(sample){
      await sample.send('Profiler.enable')
      await sample.send('Profiler.setSamplingInterval',{interval:900})
      await sample.send('Profiler.start')
    }
    const passes=[]
    for(let i=0;i<4;i++){
      const data=await page.evaluate(async()=>{
        const slider=document.querySelector('#adjust')
        const read=()=>JSON.parse(window.render_game_to_text())
        const start=read().state
        const ms=[],counts=[]
        for(let j=0;j<25;j++){
          await new Promise(requestAnimationFrame)
          slider.value=String((j-12)*50)
          const t=performance.now()
          slider.dispatchEvent(new Event('input',{bubbles:true}))
          await window.advanceTime(0)
          ms.push(performance.now()-t)
          const {study}=read()
          counts.push(study.caps)
        }
        const {memory,state}=read()
        ms.sort((a,b)=>a-b)
        return {start,state,ms,counts,median:ms[12],p95:ms[23],memory}
      })
      assert.deepEqual(data.state,data.start)
      assert.ok(Math.min(...data.counts)>0)
      console.log(name,i,data.median.toFixed(1),data.p95.toFixed(1),data.memory.geometries,data.memory.total)
      passes.push(data)
    }
    await writeFile(dir+'/'+name+'.json',JSON.stringify(passes))
    if(sample){
      const {profile}=await sample.send('Profiler.stop')
      await sample.detach()
      const self=new Map(),inclusive=new Map(),nodes=new Map(profile.nodes.map(node=>[node.id,node]))
      for(const n of nodes.values())for(const child of n.children??[])nodes.get(child).parent=n
      const add=(table,key,ms)=>table.set(key,(table.get(key)??0)+ms)
      for(const [i,id] of profile.samples.entries()){
        const seen=new Set(),ms=profile.timeDeltas[i]/1000
        let node=nodes.get(id)
        for(;node;node=node.parent){
          const f=node.callFrame,key=(f.url.split('/').at(-1).split('?')[0]||'runtime')+' '+f.functionName
          if(!seen.size)add(self,key,ms)
          if(!seen.has(key))add(inclusive,key,ms)
          seen.add(key)
        }
      }
      const top=table=>Object.fromEntries([...table].sort((a,b)=>b[1]-a[1]).slice(0,60))
      await writeFile(dir+'/'+name+'-cost.json',JSON.stringify({self:top(self),inclusive:top(inclusive)}))
    }
    // Revisit identical positions after a full traversal and after a
    // change of direction. Include both caps and the rendered finishes.
    const images=new Map()
    for(const value of [-350,0,250,0,-350]){
      const snapshot=await page.evaluate(async value=>{
        // Two calls in the same JS task. The old shadow pass was shared
        // across calls even though the second call changed the mesh.
        await window.advanceTime(0)
        const slider=document.querySelector('#adjust')
        slider.value=String(value)
        slider.dispatchEvent(new Event('input',{bubbles:true}))
        await window.advanceTime(0)
        return JSON.parse(window.render_game_to_text())
      },value)
      // Wait for presentation without submitting a second draw. The DOM
      // slider can update one compositor frame before the WebGPU canvas.
      await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))))
      const current=await page.screenshot()
      await frame()
      await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))))
      const held=await page.screenshot()
      if(!current.equals(held)){
        await writeFile(dir+'/'+name+'-'+value+'-first.png',current)
        await writeFile(dir+'/'+name+'-'+value+'-held.png',held)
      }
      assert.ok(current.equals(held),name+' changed without input at '+value)
      assert.deepEqual(snapshot.state,passes[0].start)
      if(images.has(value)){
        assert.deepEqual(snapshot.study,images.get(value).study)
        if(!current.equals(images.get(value).current))await writeFile(dir+'/'+name+'-'+value+'-repeat.png',current)
        assert.ok(current.equals(images.get(value).current),name+' changed when returning to '+value)
      }else{
        images.set(value,{current,study:snapshot.study})
        await writeFile(dir+'/'+name+'-'+value+'.png',current)
      }
    }
    assert.deepEqual(passes[1].counts,passes[3].counts)
    assert.ok(passes[3].memory.geometries<=passes[1].memory.geometries+1)
    assert.deepEqual(errors,[])
    await page.close()
  }
}finally{await browser.close()}
