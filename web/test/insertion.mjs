// Real launch, coasting input, map, manual cutoff and branch recovery.
import {openBrowser} from './browser.mjs'
import {checkLayout} from './pilot-layout.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const out=process.env.ART??'../artifacts/verify/insertion'
const base=process.env.BASE??'http://127.0.0.1:4185'
await mkdir(out,{recursive:true})
const browser=await openBrowser()
try{
  for(const [tag,w,h] of [['gl',1280,720],['gpu',1440,900],['phone',393,852],['small',320,568],['side',667,375],['short',568,320]]){
    if(process.env.ONLY&&!process.env.ONLY.split(',').includes(tag))continue
    const touch=w<800,errors=[],samples=[]
    const page=await browser.newPage({viewport:{width:w,height:h},hasTouch:touch,reducedMotion:'reduce'})
    page.setDefaultTimeout(25000)
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
    const frame=async(tick)=>page.evaluate(async tick=>{
      const read=()=>JSON.parse(window.render_game_to_text())
      const dt=tick===undefined?0:tick-Number(read().state.tick)
      if(dt<0)throw Error('Unexpected overshoot at '+read().state.tick)
      await window.advanceTime(dt*50)
      return read()
    },tick)
    const state=async()=> (await frame()).state
    const act=async id=>{await page.locator('#'+id)[touch?'tap':'click']();return state()}
    const key=async name=>{await page.keyboard.press(name);return state()}
    const mode=()=>touch?act('burnMode'):key('v')
    const fire=()=>touch?act('burnFire'):key('Enter')
    const map=async()=>{
      if(!touch)return key('4')
      await page.locator('#camera').selectOption((await frame()).mode==='map'?'chase':'map')
      return state()
    }
    const visible=id=>page.locator('#'+id).isVisible()
    const shot=async name=>{
      const {mode,state:s,backend,plume}=await frame()
      const {tick,phase,branch,perigee,apogee,insertion,thrust,mass}=s
      console.log(tag,name,mode,tick,phase,branch,thrust)
      await page.screenshot({path:out+'/'+tag+'-'+name+'.png'})
      if(mode==='chase'){
        if(s.firing&16)assert.ok(plume.counts[4]>=75,'Missing service exhaust')
        else assert.equal(plume.counts[4],0,'Unpowered plume')
      }
      if(insertion){
        assert.ok(await visible('serviceBurn'),'Burn controls missing at '+name)
        assert.equal(await visible('burnFire'),insertion.manual)
        const text=await page.locator('#burnSpeed').innerText()
        assert.ok(Math.abs(Number(text.replace('−','-'))-insertion.deltaV)<.006,text)
      }
      samples.push({name,backend,mode,tick,phase,branch,insertion,perigee,apogee,thrust,mass,burn:plume.counts[4]})
      await writeFile(out+'/'+tag+'.json',JSON.stringify(samples,null,2))
      await checkLayout(page,tag+' '+name)
      return s
    }
    await page.goto(base+'/flight.html?manual&mute&fly=1&probe'+(tag==='gpu'?'':'&quality=low&backend=gl'))
    await page.waitForFunction(()=>window.render_game_to_text&&document.querySelector('#loading').hidden)
    assert.equal((await frame(20000)).state.phase,'transfer')
    assert.equal((await shot('coast')).insertion.manual,false)
    assert.ok((await mode()).insertion.manual)
    await frame(61200)
    assert.equal((await shot('cue')).limit,1)
    await map()
    assert.equal((await frame()).mode,'map')
    await shot('map')
    await act('whichData')
    assert.ok(!await visible('serviceBurn'))
    for(let i=0;i<3&&!await visible('serviceBurn');i++)await act('whichData')
    assert.ok(await visible('serviceBurn'))
    await frame(61257)
    const start=await fire()
    assert.equal(start.thrust,2200)
    assert.equal(start.phase,'circularizing')
    await frame(62000)
    const raised=await shot('raising')
    assert.ok(raised.perigee>start.perigee&&raised.mass<start.mass)
    await map()
    assert.equal((await frame()).mode,'chase')
    await shot('underway')
    if(tag==='gl'){
      await key('F2')
      assert.ok((await frame()).capture.photo)
      assert.deepEqual((await frame(62000)).state,raised)
      await key('Escape')
      assert.deepEqual(await state(),raised)
      await fire()
      const failed=await shot('miss')
      assert.equal(failed.cause,'insertion-outside-band')
      assert.match(await page.locator('#reviewTurn').innerText(),/burn/i)
      const rewind=await act('reviewTurn')
      assert.equal(rewind.phase,'transfer')
      assert.ok(Number(rewind.tick)>59000&&Number(rewind.tick)<61257)
      assert.ok((await frame()).replay)
      assert.ok(!await visible('serviceBurn'))
      await act('fork')
      await page.getByRole('button',{name:'Fly from here',exact:true}).click()
      const retried=await shot('retry')
      assert.equal(retried.branch,2)
      assert.equal((await frame()).mode,'chase')
      assert.ok(retried.insertion.manual)
      await frame(61257)
      assert.deepEqual((await fire()).v,start.v)
    }
    await frame(65793)
    const ready=await shot('cut')
    assert.ok(ready.inBand&&ready.insertion.deltaV<=0&&ready.limit===1)
    const cutoff=await fire()
    assert.equal(cutoff.phase,'qualifying')
    assert.equal(cutoff.thrust,0)
    assert.ok(!await visible('serviceBurn'))
    await frame(178142)
    const success=await shot('orbit')
    assert.ok(success.turns>=1&&success.phase==='orbit')
    assert.deepEqual(errors,[])
    await page.close()
  }
}finally{await browser.close()}
