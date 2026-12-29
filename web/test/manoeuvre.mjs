// The player can inspect and then fly real burns without opening the replay editor.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {checkLayout} from './pilot-layout.mjs'
import {openBrowser} from './browser.mjs'
const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/verify/manoeuvre'
await mkdir(out,{recursive:true})
// Decode every plotted point using the time shared by the two forecasts.
// Reconstruct height from inertial coordinates and the actual radius.
async function checkGraph(page,f,preview,coast){
  const plot=await page.evaluate(()=>({
    top:parseFloat(document.querySelector('#arcUpper').textContent),
    bottom:parseFloat(document.querySelector('#arcLower').textContent),
    lines:['#arcPassive','#arcProfile'].map(id=>document.querySelector(id).getAttribute('d'))
  }))
  const start=Math.abs(preview.seconds)
  const stop=Math.min(preview.path.at(-7),coast.path.at(-7))
  const pairs=[coast.path,preview.path]
  for(const [i,line] of plot.lines.entries()){
    const values=Array.from(line.matchAll(/[ML]([\d.]+) ([\d.]+)/g),m=>[Number(m[1]),Number(m[2])])
    assert.equal(values.length,141)
    const raw=pairs[i]
    const points=[]
    for(let n=0;n<raw.length;n+=7)points.push([raw[n],(Math.sqrt(raw[n+1]**2+raw[n+2]**2+raw[n+3]**2)-f.radius)*.001])
    for(const [x,y] of values){
      const time=start+(stop-start)*(x/420)
      const next=points.findIndex(q=>q[0]+1e-8>=time)
      assert.ok(next>=0)
      const [t1,b]=points[next],[t0,a]=points[Math.max(0,next-1)]
      const expected=next?(a*(t1-time)+b*(time-t0))/(t1-t0):b
      const height=plot.top+(plot.bottom-plot.top)*(y/80)
      assert.ok(Math.abs(height-expected)<(plot.top-plot.bottom)*.0051/80)
    }
  }
}
const browser=await openBrowser()
try{
  for(const [tag,w,h] of [['gl',1280,720],['gpu',1440,900],['mid',820,580],['phone',393,852],['small',320,568],['side',667,375],['short',568,320]]){
    if(process.env.ONLY&&!process.env.ONLY.split(',').includes(tag))continue
    const touch=w<=800,errors=[],rows=[]
    const page=await browser.newPage({viewport:{width:w,height:h},hasTouch:touch,isMobile:touch,reducedMotion:'reduce'})
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    page.setDefaultTimeout(13000)
    const frame=(ms=0)=>page.evaluate(async n=>{
      await window.advanceTime(n)
      return JSON.parse(window.render_game_to_text()).state
    },ms)
    const key=async k=>{await page.keyboard.press(k);return frame()}
    const node=id=>page.locator('#'+id)
    const tap=async id=>{await node(id)[touch?'tap':'click']();return frame()}
    const shot=async name=>{
      const s=await frame()
      const data=await page.evaluate(()=>JSON.parse(window.render_game_to_text()))
      const p=data.map?.manoeuvre
      if(data.mode==='chase'){
        assert.equal(data.plume.counts[4],s.firing&16?(data.backend==='WebGPU'?150:100):0,name)
        assert.equal(data.plume.attitude,10*s.steering.jets,name)
      }
      console.log(tag,name,s.tick,s.rate,s.steering.mode,p?.gate,p?.seconds,s.manoeuvre?.reason)
      rows.push({name,s,preview:p})
      await writeFile(out+'/'+tag+'.json',JSON.stringify(rows))
      await page.screenshot({path:out+'/'+tag+'-'+name+'.png'})
      await checkLayout(page,tag+' '+name)
      if(p){
        assert.equal(p.tick,s.tick)
        assert.equal(p.events,s.events)
        assert.equal(p.model,s.model)
        assert.ok(p.path.length>700)
        assert.ok((await node('arcHigh').textContent()).includes((p.apogee/1000).toFixed(1)))
        assert.ok((await node('arcLow').textContent()).includes((p.perigee/1000).toFixed(1)))
        assert.ok((await node('arcMass').textContent()).includes(p.mainKg.toFixed(1)))
        assert.ok((await node('arcReserve').textContent()).includes(p.reserveKg.toFixed(1)))
        assert.ok((await node('arcImpulse').textContent()).includes(p.dv.toFixed(2)))
        await checkGraph(page,s,p,data.map.plan)
      }
      if(s.manoeuvre&&await node('orbitGoal').isVisible()){
        assert.equal(await node('orbitGoal').textContent(),'Initial lap verified')
        assert.equal(await node('orbitVerdict').textContent(),s.manoeuvre.running?'Firing':'Coasting')
      }
      assert.deepEqual(errors,[])
      return {s,p}
    }
    try{
      await page.goto(base+'/flight.html?practice=orbit&manual&probe&mute'+(tag==='gpu'?'':'&backend=gl&quality=low'))
      await page.waitForFunction(()=>window.render_game_to_text&&document.querySelector('#phasePicker').open)
      if(touch)await node('phaseFly').tap()
      else await page.keyboard.press('Enter')
      await page.waitForFunction(()=>!document.querySelector('#phasePicker').open&&document.querySelector('#loading').hidden)
      const {s:start}=await shot('start')
      assert.ok(await node('planOrbit').isVisible(),'Open a burn preview from the flight controls')
      await (touch?tap('planOrbit'):key('v'))
      const {s,p}=await shot('preview')
      assert.equal(p.seconds,60)
      assert.equal(p.gate,'point')
      assert.equal(s.rate,1)
      assert.deepEqual(s.v,start.v)
      assert.equal(s.tick,start.tick)
      assert.equal(s.steering.mode,'drift')
      await tap('arcLess')
      const shorter=(await shot('adjust')).p
      assert.ok(shorter.seconds<60&&shorter.mainKg<p.mainKg)
      await tap('arcMore')
      await tap('arcRetro')
      const opposite=await shot('retro')
      assert.equal(opposite.p.seconds,-60)
      assert.equal(s.sequence,opposite.s.sequence)
      assert.deepEqual(s,opposite.s)
      await (touch?tap('captureOpen'):key('F2'))
      await node('photoMode').waitFor()
      await node('shotCamera').selectOption('chase')
      assert.deepEqual(await frame(),s)
      assert.ok(await node('orbitPanel').isHidden())
      await (touch?tap('photoBack'):key('Escape'))
      const restored=await shot('restored')
      assert.deepEqual(restored.s,s)
      assert.deepEqual(restored.p,opposite.p)
      assert.ok(await node('arcRetro').isVisible())
      assert.equal(await node('arcRetro').getAttribute('aria-pressed'),'true')
      assert.ok(opposite.p.perigee<p.perigee)
      const back=process.env.RETRO==='1'||['small','gpu','side'].includes(tag)
      if(!back)await tap('arcPro')
      await (touch?tap('arcExecute'):key('Enter'))
      const turning=await shot('aim')
      assert.equal(turning.s.steering.mode,back?'retro':'track')
      assert.equal(turning.p.gate,'settle')
      assert.ok(!turning.s.thrust&&await node('arcExecute').isDisabled())
      await frame(200000)
      const aligned=await shot('ready')
      assert.ok(aligned.s.steering.locked)
      assert.equal(aligned.p.gate,'ready')
      assert.equal(aligned.p.seconds,back?-60:60)
      await (touch?tap('arcExecute'):key('Enter'))
      const lit=await shot('lit')
      assert.equal(lit.s.thrust,2200)
      assert.equal(lit.s.manoeuvre.seconds,aligned.p.seconds)
      assert.ok(!lit.p)
      await frame(9000)
      const firing=await shot('burn')
      assert.ok(firing.s.manoeuvre.running)
      assert.equal(firing.s.manoeuvre.apogee,aligned.p.apogee)
      assert.ok(firing.s.manoeuvre.dv>2)
      if(back){
        await (touch?tap('arcBack'):key('4'))
        const ext=await shot('exterior')
        assert.ok(ext.s.manoeuvre.running&&await node('cutOrbit').isVisible())
        await (touch?tap('cutOrbit'):key('Enter'))
        const off=await shot('cut')
        assert.equal(off.s.manoeuvre.reason,'pilot')
        assert.ok(!off.s.thrust)
        assert.equal(off.s.manoeuvre.actualPerigee,off.s.perigee)
        assert.ok(off.s.perigee>aligned.p.perigee)
      }else{
        await frame(51000)
        const off=await shot('complete')
        assert.equal(off.s.manoeuvre.reason,'complete')
        assert.ok(!off.s.thrust)
        assert.ok(Math.abs(off.s.apogee-aligned.p.apogee)<5)
        assert.equal(off.s.manoeuvre.actualApogee,off.s.apogee)
        assert.equal(off.s.manoeuvre.stop,off.s.tick)
        await tap('arcBack')
      }
      if(!touch)await key('4')
      else await page.locator('#camera').selectOption('map')
      const map=await shot('map')
      assert.ok(await node('mapPlan').isVisible()&&!map.p)
      await tap('mapPlan')
      await tap('arcAgain')
      const again=await shot('again')
      assert.ok(again.p)
      assert.equal(again.s.mass,map.s.mass)
      await tap('arcBack')
      await shot('back')
      assert.ok(await node('mapPlan').isVisible())
    }finally{await page.close()}
  }
}finally{await browser.close()}
