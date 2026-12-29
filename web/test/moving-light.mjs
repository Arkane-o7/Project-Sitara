// A repeatable moving-workload run. One actual 50 ms simulation step per
// requested frame. This measures browser pacing and submission, not GPU time.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'
import {checkQuiet} from './motion-capture.mjs'

const base=process.env.BASE??'http://127.0.0.1:4355'
const out=process.env.ART??'../artifacts/moving-light'
await mkdir(out,{recursive:true})
const browser=await openBrowser()
const poses=new Map()
try{
  for(const [tag,query] of [['gpu','high'],['gl','low&backend=gl']]){
    const page=await browser.newPage({viewport:{width:1280,height:720}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error'||/shader error|validation error/i.test(m.text()))errors.push(m.text())})
    await page.goto(base+'/flight.html?manual&probe&mute&quality='+query)
    for(const id of ['begin','primary','primary','primary']){
      await page.click('#'+id)
      await page.evaluate(()=>window.advanceTime(0))
    }
    await page.keyboard.press('p')
    await page.keyboard.press('u')
    for(const [start,end] of [[1150,1434],[29950,30059]]){
      checkQuiet()
      const {samples,pose,backend,resolution,directed}=await page.evaluate(async ([start,end])=>{
        const read=()=>JSON.parse(window.render_game_to_text())
        await window.advanceTime(50*(start-15-Number(read().state.tick)))
        const samples=[]
        let last=0
        for(let i=start-14;i<=end+1;i++){
          const at=await new Promise(resolve=>requestAnimationFrame(resolve))
          if(i>start)samples.push({tick:i-1,interval:at-last})
          last=at
          if(i<=end)await window.advanceTime(50)
        }
        const {state,eye,mode,backend,resolution,directed}=read()
        return {samples,pose:[+state.tick,state.r,eye,mode],backend,resolution,directed}
      },[start,end])
      assert.deepEqual(errors,[])
      assert.equal(directed,true)
      assert.equal(backend,tag==='gpu'?'WebGPU':'WebGL 2')
      assert.deepEqual(resolution,[1280,720])
      assert.equal(samples.length,end-start+1)
      assert.equal(pose[0],end)
      if(poses.has(start))assert.deepEqual(poses.get(start),pose)
      poses.set(start,pose)
      const ranked=[...samples].sort((a,b)=>a.interval-b.interval)
      const ms=q=>Number(ranked[Math.ceil(q*ranked.length)-1].interval.toFixed(2))
      const report={median:ms(.5),p95:ms(.95),max:ms(1),slowest:ranked.at(-1).tick,
        over33:samples.filter(v=>v.interval>33.4).length}
      await writeFile(out+'/'+tag+'-'+start+'.json',JSON.stringify({report,samples,pose}))
      console.log(tag,start,JSON.stringify(report))
    }
    await page.close()
  }
}finally{await browser.close()}
