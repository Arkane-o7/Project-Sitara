// Isolate the bounce on the vehicle. Same Sun, tick, camera, sky and exposure.
import {openBrowser} from './browser.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'

const base=process.env.BASE??'http://127.0.0.1:4350'
const out=process.env.ART??'../artifacts/earthlight'
await mkdir(out,{recursive:true})
const browser=await openBrowser()
const pilot=new Map()
try{
  for(const [tag,q] of [['gpu','high'],['gl','low&backend=gl']]){
    const p=await browser.newPage({viewport:{width:1280,height:720}})
    const errors=[]
    p.on('console',m=>{if(m.type()==='error'||/validation error|shader error/i.test(m.text()))errors.push(m.text())})
    p.on('pageerror',e=>errors.push(e.message))
    await p.goto(base+'/flight.html?manual&mute&probe&bloom=0&exposure=1&quality='+q)
    const advance=t=>p.evaluate(async tick=>{
      const read=()=>JSON.parse(window.render_game_to_text())
      await window.advanceTime((tick-Number(read().state.tick))*50)
      return read()
    },t)
    for(const id of ['begin','primary','primary','primary']){await p.click('#'+id);await advance(0)}
    await p.keyboard.press('c')
    await p.keyboard.press('u')
    const rows=[]
    for(const t of [4600,11000,19000,30000,75000]){
      // Submit a held frame and a changed lighting pose back to back.
      // Three caches shadows per camera per renderer frame, so the first
      // frame at the new tick must already agree with a later redraw.
      await advance(t-2)
      const v=await p.evaluate(async tick=>{
        const read=()=>JSON.parse(window.render_game_to_text())
        await new Promise(requestAnimationFrame)
        await window.advanceTime(0)
        await window.advanceTime((tick-Number(read().state.tick))*50)
        return read()
      },t)
      const first=out+'/'+tag+'-'+t+'-seek.png'
      await p.screenshot({path:first})
      assert.equal(Number(v.state.tick),t)
      assert.ok(v.state.releaseTick!==null,'Begin mission must offer boarding before the first primary click')
      assert.equal(v.backend,tag==='gpu'?'WebGPU':'WebGL 2')
      if(pilot.has(t))assert.deepEqual(v.state,pilot.get(t))
      else pilot.set(t,v.state)
      const sample=async (on,suffix)=>{
        await p.evaluate(b=>window.sitaraIndirect(b),on)
        const f=await advance(t)
        assert.equal(f.lighting.exposure,1)
        assert.equal(f.lighting.bloom,false)
        for(const name of ['state','eye','optics'])assert.deepEqual(f[name],v[name])
        assert.deepEqual(errors,[])
        const path=out+'/'+tag+'-'+t+'-'+suffix+'.png'
        await p.screenshot({path})
        return execFileSync('magick',[path,'-depth','8','rgb:-'],{maxBuffer:4e6})
      }
      const bright=await sample(true,'on'),dark=await sample(false,'off')
      const restored=await sample(true,'restore')
      assert.ok(bright.equals(restored),tag+' '+t+': a seek or toggle left stale lighting')
      const seek=execFileSync('magick',[first,'-depth','8','rgb:-'],{maxBuffer:4e6})
      assert.ok(seek.equals(restored),tag+' '+t+' first frame after the seek differs')
      let pixels=0,margin=0
      for(let i=0;i<bright.length;i+=3){
        const difference=bright[i+2]-dark[i+2]
        const x=i/3%1280
        if(x<120||x>=1160)margin+=Math.abs(difference)
        if(difference>4)pixels++
      }
      const row={t,...v.lighting.reflected,pixels,margin}
      console.log(tag,row)
      rows.push(row)
      assert.equal(margin,0,'The planet changed with indirect light disabled')
      if(t===30000)assert.ok(pixels>300&&row.power>.1,'Earthlit surfaces must respond')
      if(t===75000){
        assert.equal(row.flux,0,'Deep eclipse should show no solar reflection')
        assert.equal(pixels,0)
      }
    }
    await writeFile(out+'/'+tag+'.json',JSON.stringify(rows,null,2))
    await p.close()
  }
}finally{await browser.close()}
