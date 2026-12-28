// Drive the on-foot engineer with the public UI and the real WebAssembly session.
import {openBrowser} from './browser.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

const base=process.env.BASE??'http://127.0.0.1:4179'
const out=process.env.ART??'../artifacts/verify/field-web'
const browser=await openBrowser()
await mkdir(out,{recursive:true})
try{
 for(const [tag,width,height,touch] of [['gpu',1280,720],['gl',1024,576],['phone',393,852,true],
      ['small',320,568,true],['side',844,390,true],['short',568,320,true]]){
  if(process.env.ONLY&&!process.env.ONLY.split(',').includes(tag))continue
  const page=await browser.newPage({viewport:{width,height},hasTouch:!!touch})
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
  const frame=(ms=0)=>page.evaluate(async ms=>{
    await window.advanceTime(ms)
    return JSON.parse(window.render_game_to_text())
  },ms)
  const key=async name=>{await page.keyboard.press(name);return frame()}
  const shot=name=>page.screenshot({path:out+'/'+tag+'-'+name+'.png'})
  const select=async (id,value)=>{await page.selectOption('#'+id,String(value));return frame()}
  const click=async id=>{
    const el=page.locator('#'+id)
    if(touch)await el.tap()
    else await el.click()
    return frame()
  }
  try{
    await page.goto(base+'/flight.html?mute&probe&manual'+(tag==='gpu'?'':'&quality=low&backend=gl'))
    await page.waitForFunction(()=>typeof window.advanceTime==='function')
    const begin=await click('begin')
    assert.equal(begin.driver,'WebAssembly')
    assert.equal(begin.backend,tag==='gpu'?'WebGPU':'WebGL 2')
    const original=begin.state.access.feet
    assert.equal(await page.locator('#camera option[value="engineer"]').count(),1)
    const start=touch?await select('camera','engineer'):await key('e')
    assert.equal(start.state.role,3)
    assert.equal(start.mode,'walk')
    assert.equal(start.state.field.at,1)
    assert.deepEqual(start.state.access.feet,original)
    async function check(s,n){
      assert.equal(s.state.field.station,n)
      assert.equal(s.state.field.at,n)
      assert.equal(s.state.field.canLog,true)
      assert.equal(s.state.field.gap,0)
      assert.deepEqual(s.state.access.feet,original)
      assert.equal(await page.locator('#fieldStop').inputValue(),String(n))
      assert.equal(await page.locator('#camera').isVisible(),false)
      assert.equal(Math.hypot(...s.eye)>900,n>=4)
      assert.equal(await page.locator('#primary').isEnabled(),true)
      const {origin,r,site,railYaw,field}=s.state
      await writeFile(out+'/'+tag+'-point'+n+'.json',JSON.stringify({
        label:'point'+n,state:{origin,r,site,railYaw,field},eye:s.eye,
        forward:s.optics.forward,up:s.optics.upward
      })+'\n')
      await shot('point'+n)
      const failed=await page.evaluate(()=>{
        const fails=[]
        for(const id of ['fieldStop','primary','firstBack','task','hint','forward','back','turnaround','fieldPlan']){
          const el=document.getElementById(id),r=el.getBoundingClientRect()
          if(r.left<-.5||r.top<-.5||r.width<20||r.right>innerWidth+.5||r.bottom>innerHeight+.5||
            (id!=='fieldPlan'&&!el.contains(document.elementFromPoint(r.x+r.width*.5,r.y+r.height*.5))))
            fails.push([id,r.x,r.y,r.width,r.height])
        }
        return fails
      })
      assert.deepEqual(failed,[],tag+' layout '+JSON.stringify(failed))
    }
    await check(start,1)
    const noted=touch?await click('primary'):await key('f')
    assert.equal(noted.state.field.logged,1)
    assert.ok(noted.events.some(e=>e.kind==='horizontal-range-m'&&Math.abs(e.value-4.18)<.001))
    if(!touch){
      await page.keyboard.down('d')
      const walking=await frame(1000)
      await page.keyboard.up('d')
      const stopped=await frame()
      assert.ok(walking.state.field.feet[0]>-3.1)
      assert.ok(walking.state.field.plan>walking.state.field.recorded)
      assert.equal(walking.state.field.recorded,start.state.field.plan)
      assert.equal(stopped.state.field.heading,-1)
      assert.deepEqual(stopped.state.access.feet,original)
      const paused=await key('Space')
      assert.ok(paused.state.paused)
      assert.equal((await frame(1000)).state.tick,paused.state.tick)
      await key('Space')
    }
    for(let n=2;n<=6;n++){
      const where=n===4||!touch?await key('f'):await select('fieldStop',n)
      await check(where,n)
      const result=touch?await click('primary'):await key('Enter')
      assert.equal(result.state.field.logged,(1<<n)-1)
    }
    await shot('surveyed')
    const back=touch?await click('firstBack'):await key('c')
    assert.equal(back.state.role,1)
    assert.equal(back.state.field,undefined)
    assert.deepEqual(back.state.access.feet,original)
    const aerial=await select('camera','siteDuct')
    assert.equal(aerial.mode,'siteDuct')
    const revisit=touch?await select('camera','engineer'):await key('e')
    assert.ok(revisit.state.field.at>=4)
    assert.equal(revisit.state.field.logged,63)
    const desk=await click('missionControl')
    assert.equal(desk.state.field,undefined)
    assert.equal(desk.state.role,3)
    await click('toCrew')
    const board=await click('primary')
    assert.equal(board.state.boarded,true)
    assert.ok(await page.locator('#camera option[value="engineer"]').isDisabled())
    assert.deepEqual(errors,[])
    console.log(tag,'six measurements, feet, controls, role handoff, desk and boarding passed')
  }catch(e){
    await shot('failure')
    console.log(tag,errors)
    throw e
  }finally{await page.close()}
 }
}finally{await browser.close()}
