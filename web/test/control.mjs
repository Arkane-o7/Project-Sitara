// Replay the keyboard exercise at the UE input ticks through the browser's live station UI.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'

const out=process.env.ART??'../artifacts/control/web'
const url=process.env.BASE??'http://127.0.0.1:4173'
const suite=process.env.UE
const browser=await chromium.launch({channel:'chrome',headless:true})
await mkdir(out,{recursive:true})
try {
  for(const [id,width,height,query] of [['gpu',1280,720,''],['gl',1366,768,'&quality=low&backend=gl'],['touch',390,844,'']]){
    const touch=id==='touch'
    const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    const get=async()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
    const frame=async(ticks=0)=>{await page.evaluate(dt=>window.advanceTime(dt),ticks*50);return (await get()).state}
    const button=async sel=>{await page.locator(sel)[touch?'tap':'click']();return frame()}
    const key=async (name,sel)=>{if(touch&&sel)return button(sel);await page.keyboard.press(name);return frame()}
    const at=async t=>{
      const diff=t-Number((await get()).state.tick)
      assert(diff>=0,'Passed '+t)
      const f=await frame(diff)
      assert.equal(Number(f.tick),t)
      return f
    }
    const capture=async n=>{
      const name=String(n).padStart(2,'0')
      const file=out+'/'+id+'-'+name
      const {state:f}=await get()
      await page.screenshot({path:file+'.png'})
      await writeFile(file+'.json',JSON.stringify(f))
      if(suite&&n<17){
        const path=suite+(id==='gpu'?'/control':'/control-low')+'/desk-'+name+'.json'
        const ue=JSON.parse(await readFile(path,'utf8'))
        for (const k of ['tick','phase','role','met','hold','arm','polled','releaseTick','paused','events'])
          assert.deepEqual(f[k],ue[k],k+' at '+name)
        for(const k of ['contact','fresh','approved','veto','round','heldSince','cleared','notices','plot'])
          assert.deepEqual(f.range[k],ue.range[k],k+' at '+name)
        for(const [k,v] of Object.entries(ue.range.packet)){
          const actual=f.range.packet[k]
          if(typeof v==='number')assert(Math.abs(actual-v)<1e-5,k+' at '+name)
          else assert.equal(actual,v)
        }
      }
      return f
    }
    await page.goto(url+'/flight.html?manual&probe'+query)
    await button('#begin')
    await at(13);await key('k','#missionControl')
    assert.equal((await get()).state.role,2)
    await page.locator('#desk').waitFor({timeout:2000})
    await at(21);await key('p','#poll')
    await at(76)
    assert.equal((await capture(0)).range.approved,30)
    await at(83);await key('k','#toCrew')
    await at(91);await key('Enter','#primary')
    await at(97);await key('Enter','#primary')
    await at(101)
    if(touch)await page.locator('#camera').selectOption('seat')
    else await key('x')
    await at(111);await key('k','#missionControl')
    await at(121);await key('p','#poll')
    await at(131)
    assert(await page.locator('#authorize').isDisabled())
    await key('Enter')
    await at(155);await capture(1)
    await at(175);assert((await capture(2)).range.cleared)
    await at(181);await key('Enter','#authorize')
    await at(596);await key('e','#toOther')
    await at(641);await key('n','#veto')
    await at(647);assert(await page.locator('#review').isDisabled())
    await at(649);assert((await capture(3)).range.veto)
    await at(663);await key('r','#review')
    await at(671);await key('d','#toOther')
    await at(681);assert(await page.locator('#deskHold').isDisabled())
    await at(693);await capture(4)
    await at(701);await key('p','#poll')
    await at(755);await capture(5)
    if(touch)await button('[data-pane="trend"]')
    await at(759);await key('f','#freeze')
    await at(765);await key('ArrowLeft','#older')
    const read=await page.locator('#graphValue').innerText()
    await at(773);await key('Space','#deskPause')
    await frame(80);assert.equal((await capture(6)).tick,'773')
    await key('Space','#deskPause')
    await at(782);await capture(7)
    assert.equal(await page.locator('#graphValue').innerText(),read)
    await at(788);await key('k','#toCrew')
    await at(812);assert.equal((await get()).mode,'seat');await capture(8)
    await at(863);await key('k','#missionControl')
    await at(883);await key('s','#scrub')
    await at(891);await capture(9)
    if(!touch){
      assert.equal(await page.evaluate(()=>document.activeElement.id),'keepHold')
      await page.keyboard.press('Tab')
      assert.equal(await page.evaluate(()=>document.activeElement.id),'confirmScrub')
    }
    await key('Escape','#keepHold')
    await button('#deskMenu')
    await page.getByText('Save on this device',{exact:true}).click()
    await frame()
    await at(1142);await capture(10)
    await at(1241);await key('h','#deskHold')
    await at(1252);await capture(11)
    if(touch)await button('[data-pane="trend"]')
    for(let i=0;i<4;i++)await key('z','#channel')
    await at(1932);await capture(12)
    const t0=await at(1981)
    assert.equal(t0.releaseTick,'1981')
    assert(!t0.range.notices.some(e=>e.kind==='release'))
    await at(2012);await capture(13)
    await at(2097);await capture(14)
    if(touch)await button('[data-pane="telemetry"]')
    await at(14020);assert(!(await capture(15)).range.contact)
    await at(14920);assert.equal((await capture(16)).range.plot.length,0)
    assert.equal((await get()).events.filter(e=>e.kind==='release').length,1)
    await button('#deskMenu')
    await page.getByText('Load saved flight',{exact:true}).click()
    await frame()
    assert.equal((await get()).state.tick,'891')
    await key('s','#scrub');await key('y','#confirmScrub')
    const end=await capture(17)
    assert(!end.hold && end.phase==='scrub' && end.releaseTick===null)
    await key('k','#toCrew')
    assert.equal((await capture(18)).role,1)
    assert.deepEqual(errors,[])
    console.log(id,(await get()).backend,'hold 600 ticks, launch, stale link, restore and scrub',suite?'UE matched':'')
    await page.close()
  }
}finally{await browser.close()}
