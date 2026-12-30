// Inspect the real instrument atlas before rasterisation as well as the
// rendered seat. No telemetry changes or added pilot test commands.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {observeStation,checkCaps} from './station.mjs'
import {openBrowser} from './browser.mjs'
import {checkLayout} from './pilot-layout.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
const base=process.env.BASE??'http://127.0.0.1:4185'
const dir=process.env.ART??'../artifacts/bezel-guide'
await mkdir(dir,{recursive:true})
const browser=await openBrowser()
try{
  for(const [tag,width,height,query] of [['gl',1280,720,'&quality=low&backend=gl'],['gpu',1440,900,''],['touch',360,740,'&quality=low']]){
    if(process.env.ONLY&&!process.env.ONLY.split(',').includes(tag))continue
    const page=await browser.newPage({viewport:{width,height},hasTouch:tag==='touch'})
    const errors=[],notes=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    await observeStation(page)
    const frame=(ms=0)=>page.evaluate(async ms=>{
      await window.advanceTime(ms)
      const {state:f,mode,cabin,capture}=JSON.parse(window.render_game_to_text())
      return {f,mode,cabin,capture,bank:window.bank}
    },ms)
    const key=async k=>{await page.keyboard.press(k);return frame()}
    const click=async order=>{
      const b=page.locator('#bezel button[data-order="'+order+'"]')
      if(tag==='touch')await b.tap()
      else await b.click()
      return frame()
    }
    const same=(a,b)=>assert.deepEqual(a.f,b.f)
    const shot=name=>page.screenshot({path:dir+'/'+tag+'-'+name+'.jpg',quality:89})
    async function check(name,ms=0){
      const {f,mode,bank,cabin}=await frame(ms)
      assert.equal(mode,'seat')
      assert.equal(cabin.painted,Number(f.tick))
      assert.ok(bank.text.includes('01   GUIDANCE'),'No steering reference in the flight display')
      const p=f.pilot
      for(const x of [p.guide,p.pitch,p.yaw,p.actualPitch,p.actualYaw]){
        const label=x.toFixed(1).replace(/^-0\.0$/,'0.0')
        assert.ok(bank.text.includes(label),name+' missing '+label+' in '+bank.text)
      }
      for(const [pitch,yaw] of [[p.pitch,p.yaw],[p.actualPitch,p.actualYaw]]){
        const delta=(pitch-p.guide+540)%360-180
        const r=70/Math.max(7,Math.hypot(delta,yaw))
        assert.ok(bank.points.some(([x,y])=>Math.hypot(x-yaw*r,y-delta*r)<.001),name+' marker')
      }
      assert.ok(bank.text.includes(['AUTO','ASSIST','DIRECT'][f.authority])||f.hold||f.paused)
      const description=await page.locator('#guideReadout').textContent()
      assert.match(description,/Command/)
      const encoded=JSON.stringify(bank)
      notes.push({name,tick:f.tick,met:f.met,mode:f.authority,p,description,encoded})
      await shot(name)
      await checkLayout(page,name)
      await checkCaps(page,name)
      return {f,bank}
    }
    await page.goto(base+'/flight.html?manual&probe&mute'+query)
    await page.locator('#fly').click()
    await page.waitForFunction(()=>document.querySelector('#loading').hidden&&document.querySelector('#home').hidden)
    await key('x')
    const initial=await check('count')
    const normal=await click('data')
    same(initial,normal)
    assert.ok(normal.bank.text.includes('ALT km'))
    assert.ok(!normal.bank.text.includes('01   GUIDANCE'))
    await shot('data')
    same(normal,await key('8'))
    await check('launch',5850)
    await key('v')
    await page.keyboard.down('w')
    await page.keyboard.down('a')
    const left=await check('left',600)
    assert.ok(left.f.pilot.yaw<0&&left.f.pilot.pitch<left.f.pilot.guide)
    assert.notEqual(left.f.pilot.actualPitch,left.f.pilot.pitch)
    await page.keyboard.up('a')
    await page.keyboard.up('w')
    await frame(1400)
    await page.keyboard.down('s')
    await page.keyboard.down('d')
    const right=await check('right',600)
    assert.ok(right.f.pilot.yaw>0&&right.f.pilot.pitch>right.f.pilot.guide)
    await page.keyboard.up('s')
    await page.keyboard.up('d')
    const zero=await check('centred',1800)
    assert.equal(zero.f.pilot.yaw,0)
    assert.equal(zero.f.pilot.pitch,zero.f.pilot.guide)
    await click('authority')
    await check('direct')
    await click('authority')
    await check('auto')
    await click('authority')
    const change=page.locator('#changeSeat')
    assert.equal(await change.getAttribute('aria-keyshortcuts'),'Shift+Q')
    await page.keyboard.down('q')
    const turn=await frame(100)
    assert.equal(turn.f.crew,1)
    assert.equal(turn.f.pilot.stick[2],-1,'Q is negative roll')
    await page.keyboard.up('q')
    await page.keyboard.down('e')
    assert.equal((await frame(100)).f.pilot.stick[2],1,'E is positive roll')
    await page.keyboard.up('e')
    const station=tag==='touch'?await change.tap().then(()=>frame()):await key('Shift+q')
    assert.deepEqual(station.f.pilot.stick,[0,0,0])
    assert.equal(station.f.crew,2)
    assert.ok(station.bank.text.includes('RESTRAINTS'))
    const second=await click('guide')
    same(station,second)
    assert.ok(second.bank.text.includes('02   GUIDANCE'))
    await shot('second')
    const restored=await click('data')
    assert.ok(restored.bank.text.includes('RESTRAINTS'))
    await page.locator('#changeSeat').click()
    assert.equal((await frame()).f.crew,3)
    await page.locator('#changeSeat').click()
    const now=(await frame()).f
    assert.equal(now.crew,1)
    const spent=await check('spent',(Number(now.releaseTick)+2720-Number(now.tick))*50)
    assert.equal(spent.f.pilot.ready,'boosters')
    assert.ok(spent.bank.text.includes('HS200 READY'))
    await click('stageNow')
    const next=await check('separated')
    assert.equal(next.f.attached&3,0)
    assert.ok(!next.bank.text.includes('HS200 READY'))
    const beforeCore=await check('before-core',165950)
    assert.equal(beforeCore.f.pilot.ready,'none')
    assert.equal(beforeCore.f.met,301.95)
    const core=await check('core',50)
    assert.equal(core.f.pilot.ready,'core')
    assert.ok(core.bank.text.includes('L110 READY'))
    const coast=await click('stageNow')
    assert.equal(coast.f.attached&4,0)
    assert.equal((await frame(1950)).f.pilot.ready,'none')
    const upper=await check('upper',50)
    assert.equal(upper.f.pilot.ready,'upper')
    assert.ok(upper.bank.text.includes('C32 READY'))
    await click('stageNow')
    const burn=await check('ignition',100)
    assert.ok(burn.f.pilot.staged&&burn.f.firing&8&&!burn.f.pilot.manualStages)
    assert.ok(burn.bank.text.includes('C32 BURN'))
    // Fly all the way from our own steering and stage events. Approach
    // each crossing using the displayed estimate, never a reference tick.
    const manual=process.env.HAND_ORBIT==='1'
    if(manual){
      async function crossing(name,seconds,remaining,tolerance){
        let sample=await frame()
        for(let i=0;i<24&&remaining(sample.f)>0;i++){
          const time=seconds(sample.f)
          assert.ok(time!==null&&Number.isFinite(time),name+' has no estimate')
          const ticks=Math.max(1,Math.floor(time*20*.9))
          sample=await frame(ticks*50)
        }
        const {f}=sample
        assert.ok(Math.abs(remaining(f))<=tolerance,name+' '+remaining(f))
        assert.ok(await page.locator('#serviceBurn.onCue').isVisible())
        await checkCaps(page,name)
        await checkLayout(page,name)
        await shot(name)
        notes.push({name,tick:f.tick,met:f.met,reading:f.upper??f.insertion,
          mass:f.mass,thrust:f.thrust,perigee:f.perigee,apogee:f.apogee})
        return sample
      }
      const armed=await click('burnMode')
      assert.ok(armed.f.upper.manual&&armed.bank.text.includes('01   C32-G'))
      const near=await crossing('cutoff',f=>f.upper.cutIn,f=>f.upper.deltaV,1)
      assert.ok((await key('F2')).f.upper.manual)
      await page.locator('#photoMode').waitFor({timeout:5000})
      const frozen=await frame(2000)
      assert.ok(frozen.capture.photo)
      await shot('photo')
      same(near,frozen)
      same(near,await key('Escape'))
      await page.locator('#photoMode').waitFor({state:'hidden',timeout:5000})
      assert.equal((await click('upperCut')).f.thrust,0)
      const transfer=await frame(3000)
      assert.equal(transfer.f.phase,'transfer')
      assert.ok((await click('burnMode')).f.insertion.manual)
      await crossing('ignition-sm',f=>f.insertion.igniteIn,f=>f.insertion.igniteIn,1)
      const lit=await click('serviceStart')
      assert.ok(lit.f.thrust>0&&lit.f.insertion.elapsed===0)
      const raised=await crossing('cutoff-sm',f=>f.mass*f.insertion.deltaV/f.thrust,f=>f.insertion.deltaV,.25)
      assert.ok(raised.f.perigee>lit.f.perigee&&raised.f.mass<lit.f.mass)
      const quiet=await click('serviceCut')
      assert.ok(quiet.f.thrust===0&&quiet.f.phase==='qualifying')
    }
    const stable=await frame(9000000)
    assert.equal(stable.f.phase,'orbit')
    assert.equal(stable.f.pilot,undefined)
    assert.ok(!stable.bank.text.includes('01   GUIDANCE'))
    assert.ok(stable.bank.text.includes('ALT km'))
    assert.ok(!(await page.locator('#flightPage').isVisible()))
    await shot('orbit')
    if(manual){
      await key('F5')
      const record=await page.evaluate(()=>localStorage.getItem('sitara.rehearsal.1'))
      assert.ok(record)
      const native=JSON.parse(execFileSync(process.env.NATIVE_PILOT??'../build/native/pilot',[],
        {input:'restore '+record+'\n',encoding:'utf8'}))
      assert.deepEqual(native.state,stable.f)
      assert.equal(native.result,0)
      console.log(tag,'manual upper + service, photo and native restore')
    }
    notes.push({name:'orbit',tick:stable.f.tick,met:stable.f.met,lo:stable.f.coastMin,hi:stable.f.coastMax})
    assert.deepEqual(errors,[])
    await writeFile(dir+'/'+tag+'.json',JSON.stringify(notes,null,2))
    console.log(tag,notes.length-1,'instrument states, opposite controls, three stage decisions and orbit',stable.f.coastMin,stable.f.coastMax)
    await page.close()
  }
}finally{await browser.close()}
