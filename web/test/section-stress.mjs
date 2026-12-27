import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {writeFile,mkdir} from 'node:fs/promises'

const base=process.env.BASE??'http://127.0.0.1:4173'
const dir=process.env.ART??'../artifacts/section/stress'
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
  await mkdir(dir,{recursive:true})
  for(const [name,q] of [['low','&backend=gl&quality=low'],['high','']]){
    const page=await browser.newPage({viewport:{width:1280,height:720}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
    await page.goto(base+'/flight.html?probe=1&manual=1'+q)
    await page.click('#begin')
    const frame=()=>page.evaluate(()=>window.advanceTime(0))
    await frame()
    await page.click('#pause')
    await frame()
    await page.click('#inspect')
    await frame()
    await page.click('[data-visual="3"]')
    await frame()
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
    assert.deepEqual(passes[1].counts,passes[3].counts)
    assert.ok(passes[3].memory.geometries<=passes[1].memory.geometries+1)
    assert.deepEqual(errors,[])
    await page.close()
  }
}finally{await browser.close()}
