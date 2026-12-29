// Compare the first and subsequent visits to the release lighting state.
// Wait for both a JS draw and actual canvas pixels. Headless output is muted.
import assert from 'node:assert/strict'
import {rayBound} from './ascent-rays.mjs'
import {openBrowser} from './browser.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
const out=process.env.ART??'../artifacts/verify/booster-transition'
const base=process.env.BASE??'http://127.0.0.1:4185'
await mkdir(out,{recursive:true})
const browser=await openBrowser()
try{
  for(const tag of ['gpu','gl']){
    if(process.env.ONLY&&tag!==process.env.ONLY)continue
    const errors=[],samples=[]
    const page=await browser.newPage({viewport:{width:1280,height:720}})
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    page.setDefaultTimeout(25000)
    const key=k=>page.keyboard.press(k)
    const ready=()=>page.waitForFunction(()=>window.advanceTime&&document.querySelector('#loading').hidden)
    const measure=async(t,label)=>{
      const start=performance.now()
      const {cpu,probe}=await page.evaluate(async t=>{
        const read=()=>JSON.parse(window.render_game_to_text())
        const age=read().state.met,begin=performance.now()
        await window.advanceTime(Math.round((t-age)*20)*50)
        return {cpu:performance.now()-begin,probe:read()}
      },t)
      const latency=performance.now()-start
      const s=probe.state
      assert.equal(s.met,t)
      const path=out+'/'+tag+'-'+label+'.jpg'
      if(t>=100&&t<145)await page.screenshot({path:path.replace('.jpg','.png')})
      else await page.screenshot({path,type:'jpeg',quality:88})
      const wall=performance.now()-start
      const row={t,label,cpu,latency,wall,mode:probe.mode,mask:s.attached,
        q:s.dynamic,sun:s.sunlit,thrust:s.thrust,lit:probe.plume.lit,count:probe.plume.counts,
        jet:s.parts[0].jetFlow,bank:probe.plume.bank,pose:probe.audio?.pose,memory:probe.memory.total,
        ray:t>=1&&t<=155?rayBound(probe):undefined}
      console.log(tag,label,...[cpu,latency,wall].map(Math.round),row.mask,row.jet,row.lit)
      samples.push(row)
      await writeFile(out+'/'+tag+'.json',JSON.stringify(samples,null,2))
      return s
    }
    const born=performance.now()
    await page.goto(base+'/flight.html?manual&probe&meter&isolated'+(tag==='gl'?'&quality=low&backend=gl':''))
    await ready()
    await page.locator('#fly').click()
    await page.evaluate(()=>window.advanceTime(0))
    console.log(tag,'launch ready',Math.round(performance.now()-born))
    await key('v')
    await key('u')
    for(const t of [-5,1,3.4,6,11,12,13,14,20,25,40,70,100,110,121,122,123,125,130,134.95,135,135.05,136,136.3])await measure(t,String(t))
    await key('Enter')
    const released=await measure(136.3,'release')
    assert.equal(released.attached&3,0)
    for(const t of [136.35,136.4,137,137.6,137.85,137.9,137.95,138.1,141,145,155,180,302])await measure(t,String(t))
    assert.ok(samples.some(r=>r.jet>0&&r.mask===124))
    const climb=samples.filter(row=>row.t>=1&&row.t<155)
    assert.ok(climb.every(s=>s.wall<500),'Ascent blocked rendering '+JSON.stringify(climb.filter(s=>s.wall>=500)))
    assert.ok(samples.find(s=>s.t===1).ray.primary>0)
    for(const r of samples.filter(s=>s.t>=180))assert.equal(r.pose[17]+r.pose[22],0)
    for(const {ray} of samples.filter(s=>s.t>=100&&s.t<=141)){
      assert.ok(ray.minimum>0)
      assert.equal(ray.primary,0)
      assert.equal(ray.secondary,0)
    }
    const aroundRelease=samples.filter(row=>row.t>=130&&row.t<=138.1)
    assert.ok(aroundRelease.every(s=>s.latency<500),'Release blocked input '+JSON.stringify(aroundRelease.map(r=>[r.label,r.latency])))
    assert.ok(aroundRelease.every(s=>s.bank.length===4),'Keep a stable light count around separation')
    assert.ok(aroundRelease.filter(s=>s.jet>0).every(s=>s.bank.every(power=>power>0)))
    assert.ok(aroundRelease.filter(s=>s.jet===0&&s.t>=135).every(s=>s.bank.every(power=>power===0)))
    assert.deepEqual(errors,[])
    await page.close()
  }
}finally{await browser.close()}
