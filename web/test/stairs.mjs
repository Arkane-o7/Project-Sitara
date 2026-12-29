import assert from 'node:assert/strict'
import {openBrowser} from './browser.mjs'
import {mkdir,writeFile} from 'node:fs/promises'

const dir=process.env.ART??'../artifacts/stairs'
const base=process.env.BASE??'http://127.0.0.1:4173'
const views=[
  ['van',0],['approach',14500],['west',17900],['entrance',19050],
  ['threshold',20100],['first',22500],['lower',25000],['inside',27900],
  ['turn',29050],['back',30450],['return',32800],['light',35000],
  ['landing',36150],['open',37750],['green',39900],['top',42500],
  ['lip',44300],['plate',45400],['deck',49400],['cross',56500],['lift',64000]
]
await mkdir(dir,{recursive:true})
const browser=await openBrowser()
try{
  for(const [tag,options] of [['gpu',''],['gl','&backend=gl&quality=low']]){
    if(process.env.ONLY&&process.env.ONLY!==tag)continue
    const page=await browser.newPage({viewport:{width:1184,height:732}})
    const errors=[],shots=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
    async function step(ms=0){
      return page.evaluate(async n=>{
        await window.advanceTime(n)
        return JSON.parse(window.render_game_to_text())
      },ms)
    }
    async function tap(key){
      await page.keyboard.press(key)
      return step()
    }
    await page.goto(base+'/flight.html?manual=1&probe=1'+options)
    await page.click('#begin',{timeout:18000})
    await step()
    await tap('a')
    await tap('d')
    assert((await step(124000)).state.prep.ready)
    await tap('Enter')
    assert.equal((await step(28500)).state.prep.trip.door,1)
    await tap('Enter')
    await tap('u')
    let last=0,prior=-7
    for(const [name,ms] of views){
      const f=await step(ms-last)
      const t=f.state.prep.trip
      assert.equal(t.stage,name==='lift'?'deck':'walk',name)
      assert.equal(f.transport?.parts.length,6)
      assert(t.feet[2]>=prior)
      assert(Math.abs(Math.hypot(...t.look)-1)<1e-7)
      assert(f.optics.vertical>35&&f.optics.vertical<103)
      shots.push({name,eye:f.eye,optics:f.optics,tick:f.state.tick,feet:t.feet,look:t.look})
      await page.screenshot({path:dir+'/'+tag+'-'+name+'.png'})
      // Includes the display cadence and main thread. This is not GPU time.
      if(name==='green'||name==='first'){
        const timing=await page.evaluate(async()=>{
          const times=[]
          for(let i=0;i<56;i++){
            const now=await new Promise(resolve=>requestAnimationFrame(resolve))
            if(i>=10)times.push(now)
            await window.advanceTime(0)
          }
          const d=times.slice(1).map((t,i)=>t-times[i]).sort((a,b)=>a-b)
          return {median:d[22],p95:d[42],max:d.at(-1)}
        })
        assert.equal((await step()).state.tick,f.state.tick)
        shots.at(-1).timing=timing
        console.log(tag,name,'fixed view intervals in ms',timing)
      }
      if(name==='inside'){
        await tap('h')
        await page.mouse.move(374,316)
        await page.mouse.down()
        await page.mouse.move(526,371,{steps:6})
        await page.mouse.up()
        const panned=await step()
        assert(Math.hypot(...f.optics.forward.map((v,i)=>v-panned.optics.forward[i]))>.28)
        assert.deepEqual(panned.eye,f.eye)
        const restored=await tap('Home')
        assert.deepEqual(restored.optics,f.optics)
        const down=await tap('ArrowDown')
        assert(down.optics.forward[1]<f.optics.forward[1]-.03)
        await tap('Home')
        const after=(await step(3000)).state.prep.trip
        assert(after.hold)
        assert.deepEqual(after.feet,t.feet)
        assert.deepEqual(after.look,t.look)
        await tap('h')
      }
      last=ms
      prior=t.feet[2]
    }
    await tap('u')
    const deck=await tap('Enter')
    assert.equal(deck.mode,'walk')
    assert(!deck.state.prep&&deck.state.access.suited)
    assert.deepEqual(errors,[])
    await writeFile(dir+'/'+tag+'.json',JSON.stringify(shots))
    console.log(tag,shots.length,'stair views, walk hold and handover')
    await page.close()
  }
}finally{
  await browser.close()
}
