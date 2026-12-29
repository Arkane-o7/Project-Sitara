import {openBrowser} from './browser.mjs'
import { strict as check } from 'node:assert'
import {mkdir,writeFile} from 'node:fs/promises'
const host=process.env.BASE??'http://127.0.0.1:4173'
const out=process.env.ART??'../artifacts/mix/web'
await mkdir(out,{recursive:true})
const browser=await openBrowser()
try{
 for (const [tag,lens,q,width,height] of [
      ['gpu','remote','',1280,720],
      ['gl','tower','&backend=gl&quality=low',1280,720],
      ['phone','remote','',393,852]]){
    if(process.env.ONLY&&process.env.ONLY!==tag)continue
    const phone=tag==='phone'
    const p=await browser.newPage({viewport:{width,height},hasTouch:phone})
    const errors=[]
    p.on('pageerror',e=>{console.error(e);errors.push(e.message)})
    p.on('console',m=>{if(m.type()==='error'){console.error(m.text().slice(0,200));errors.push(m.text())}})
    const read=()=>p.evaluate(()=>JSON.parse(window.render_game_to_text()))
    const snap=async id=>{
      const t=performance.now()
      await p.screenshot({path:out+'/'+tag+'-'+id+'.png'})
      console.log(tag,id,'readback ms',Math.round(performance.now()-t))
    }
    const until=async(fn,timeout=4500)=>{
      const end=performance.now()+timeout
      let last
      do {
        last=await read()
        if(fn(last))return last
        await p.waitForTimeout(36)
      }while(performance.now()<end)
      throw Error(tag+' '+fn+' at '+last.state.met+' '+JSON.stringify(last.audio))
    }
    await p.goto(host+'/flight.html?probe&meter&isolated'+q)
    await p.locator('#begin').click({timeout:15000})
    await p.locator('#primary').waitFor({timeout:12000})
    await until(a=>a.audio.ready && a.audio.stats)
    if(phone){
      await p.locator('#menu').tap()
      await p.getByText('Sound and captions',{exact:false}).tap()
    }else await p.keyboard.press('F7')
    await p.getByLabel('Master',{exact:true}).press('ArrowLeft')
    await p.getByLabel('Quiet mix').check()
    await p.getByLabel('Mono',{exact:true}).check()
    await snap('panel')
    await p.locator('#close').click()
    check.deepEqual((await read()).audio.mix,[.73,1,1,.84,1,.82,.88,0,1,1])
    await p.selectOption('#camera',lens)
    for(let i=0;i<3;i++)await p.locator('#primary').click()
    await until(a=>a.state.phase==='countdown')
    await p.keyboard.press('h')
    await until(a=>a.state.hold)
    await p.selectOption('#rate','10')
    const holdStart=await read()
    // Exceed the old 68-second ambience threshold before the flash even
    // when the automated preflight needs almost no wall time.
    const held=await until(a=>a.state.world>holdStart.state.world+10)
    check.equal(held.audio.stats.first,-1)
    await p.keyboard.press('h')
    const seen=await until(a=>a.state.releaseTick!==null && a.audio.pose[14]>0,24000)
    await snap('light')
    const lag=seen.audio.pose[14]
    console.log(tag,'held for',held.state.world-holdStart.state.world,'ignition clock',seen.audio.pose[0])
    const [x,y,z]=lens==='remote'?[-1630,-715,-4]:[3.53,7.63,41.7]
    const d=[(x-y)*Math.SQRT1_2,(x+y)*Math.SQRT1_2,z]
    const f=seen.state
    // Independent fixed-point solution. Wind changes a little between
    // emission and the first painted sample after ignition.
    let expected=Math.hypot(...d)/f.padSound
    for(let i=0;i<6;i++)expected=Math.hypot(...d.map((x,k)=>x-f.padWind[k]*expected))/f.padSound
    check.ok(Math.abs(expected-lag)<.001,[lag,expected])
    if(lens==='remote'){
      const waiting=await until(a=>a.state.met>2)
      console.log(tag,'intermediate MET',waiting.state.met,'delay',lag)
      check.equal(waiting.audio.stats.first,-1)
      check.match(await p.locator('#caption').innerText(),/Sound in/)
    }
    const r=await until(a=>a.audio.stats.first>=0 && a.audio.stats.rms>.0003,8000)
    const stats=r.audio.stats
    const heard=(stats.first-stats.start)/r.audio.rate
    await snap('arrival')
    console.log(tag,r.backend,lens,'path',lag,'worklet',heard,'error',heard-lag,'seen MET',f.met,'meter',stats)
    check.equal(stats.firstPose,0)
    check.ok(Math.abs(heard-lag)<=.055)
    check.equal(stats.width,0)
    check.ok(stats.peak<.76)
    await p.keyboard.press('x')
    await until(a=>a.audio.pose[4]===2 && a.audio.stats.rms>.005)
    await snap('inside')
    await p.keyboard.press('m')
    await until(a=>a.audio.muted && a.audio.stats.peak===0)
    await p.keyboard.press('m')
    await until(a=>!a.audio.muted && a.audio.stats.rms>.002)
    await p.keyboard.press('Space')
    const freeze=await until(a=>a.state.paused && a.audio.stats.peak===0)
    await p.keyboard.press('Space')
    await until(a=>!a.state.paused && a.state.world>freeze.state.world && a.audio.stats.rms>.001)
    await p.selectOption('#camera','map')
    await until(a=>a.mode==='map' && a.audio.stats.peak===0)
    check.deepEqual(errors,[])
    await writeFile(out+'/'+tag+'.json',JSON.stringify({lag,expected,heard,stats,rate:r.audio.rate}))
    await p.close()
  }
}finally{await browser.close()}
