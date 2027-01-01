// All comparisons come from the Gaganyaan worker and user-facing DOM.
// Verify the desktop framing first, then transfer control through a real split.
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {mkdir,readFile} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'
import {checkLayout} from './pilot-layout.mjs'
const out=process.env.ART
await mkdir(out)
const load=async p=>JSON.parse(await readFile('../missions/gaganyaan/'+p+'.json','utf8')).fields
const reserve=(await load('vehicle')).ejection_load.value
const omega=2*Math.PI/(await load('environment')).sidereal_day.value
const browser=await openBrowser()
try{
  for(const [kind,width,height] of [['gl',1280,720],['gpu',1600,900],['desk',1024,640],['wide',1920,1080]]){
    if(process.env.ONLY&&!process.env.ONLY.split(',').includes(kind))continue
    const high=kind==='gpu'||kind==='wide'
    const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    const item=id=>page.locator('#'+id)
    const frame=(time=0)=>page.evaluate(async time=>{
      await window.advanceTime(time)
      return JSON.parse(window.render_game_to_text())
    },time)
    const key=async k=>{await page.keyboard.press(k);return (await frame()).state}
    const click=async id=>{await item(id).click();return (await frame()).state}
    const shot=name=>page.screenshot({path:out+'/'+kind+'-'+name+'.jpg',quality:95})
    const record=async name=>{
      const {state:f,cm,eye,optics}=await frame()
      await shot(name)
      assert.equal(await item('launchReadings').getAttribute('data-view'),'flight')
      assert.ok(await item('navBall').isVisible(),'Navigation is visible without leaving Flight')
      const speed=Number(await item('navSpeed').textContent())
      const [x,y]=f.r,[a,b,c]=f.v
      assert.ok(Math.abs(speed-Math.hypot(a+omega*y,b-omega*x,c))<.051)
      const target=await item('navBall').boundingBox()
      assert.ok(target.width>=94&&Math.abs(target.x+target.width/2-width/2)<1)
      assert.ok(target.y+target.height<height&&target.y>height*.67)
      if(['ready','rise','steered'].includes(name)){
        // The thrust axis through the centre of mass is sufficient at
        // liftoff. Check the two ends, not just the tracking point.
        const p=new Vector3(...cm).normalize()
        const project=z=>{
          const v=p.clone().multiplyScalar(z-f.com[2]).sub(new Vector3(...eye))
          const k=height/(2*Math.tan(optics.vertical*Math.PI/360)*v.dot(new Vector3(...optics.forward)))
          return (.5-optics.shift[1])*height-k*v.dot(new Vector3(...optics.upward))
        }
        const bar=await item('navFrame').boundingBox()
        const clock=await page.locator('#hud .clock').boundingBox()
        assert.ok(project(0)<bar.y-8,'Bells behind speed readout '+project(0)+' / '+bar.y)
        assert.ok(project(53)>clock.y+clock.height+5,'Nose behind clock '+project(53))
      }
      await checkLayout(page,kind+' '+name)
      const clipped=await page.evaluate(()=>{
        const boxes=[]
        const issues=[]
        const visible='#hud header button,#hud header select,#hud footer button,#hud footer select,#procedure button,#hud #navFrame,#hud #launchReadings .readTabs button,#hud #caption,#hud #cue,#rateNote,#lessonTitle,#lessonDetail,#hud #pilotHint,#hud .clock,#readTopLine'
        for(const el of document.querySelectorAll(visible)){
          const r=el.getBoundingClientRect()
          if(!r.width||!r.height)continue
          const id=el.id||el.dataset.axis||el.className
          if(r.left<-.1||r.top<-.1||r.right>innerWidth+.1||r.bottom>innerHeight+.1||el.scrollWidth>el.clientWidth+1||el.scrollHeight>el.clientHeight+1)issues.push('clipped '+id)
          if(el.matches('button,select')){
            if(!el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))issues.push('blocked '+id)
            if(r.width<43.99||r.height<43.99)issues.push('small '+id)
          }
          for(const [other,b] of boxes){
            if(Math.min(b.right,r.right)-Math.max(b.left,r.left)>.5&&Math.min(b.bottom,r.bottom)-Math.max(b.top,r.top)>.5)issues.push(id+' overlaps '+other)
          }
          boxes.push([id,r])
        }
        return issues
      })
      assert.deepEqual(clipped,[])
      const banks=await page.locator('#launchBanks [data-bank]').evaluateAll(nodes=>nodes.filter(n=>n.offsetHeight).map(n=>[n.dataset.bank,n.querySelector('progress').value]))
      assert.ok(banks.length>0)
      const active=f.parts.filter(p=>p.attached)
      for(const [bank,value] of banks){
        const ids={boosters:['HS.1','HS.2'],core:['LC'],upper:['CY']}[bank]
        const parts=active.filter(p=>ids.includes(p.id))
        const mass=field=>parts.reduce((n,p)=>n+p[field]-(bank==='boosters'?reserve:0),0)
        assert.ok(Math.abs(value-mass('propellant')/mass('initial'))<1e-5,bank+' fraction')
      }
      console.log(kind,name,f.tick,speed,banks)
      return {f,banks}
    }
    try{
      await page.goto(process.env.BASE+'/flight.html?manual&probe&mute'+(high?'':'&backend=gl&quality=low'))
      await page.waitForFunction(()=>window.advanceTime&&document.querySelector('#loading').hidden)
      const start=await click('firstFlight')
      assert.ok(start.paused)
      await record('ready')
      const compactCount=async()=>{
        const box=await item('procedure').boundingBox()
        assert.ok(box&&box.height<=80&&box.y>height*.75,'Keep countdown actions at the bottom')
        assert.ok(await item('returnOpen').isVisible(),'Pad escape stays available')
      }
      await compactCount()
      await key('Space')
      await compactCount()
      assert.ok((await click('primary')).hold)
      await compactCount()
      assert.ok(!(await click('primary')).hold)
      await frame(17000)
      const rising=(await record('rise')).f
      const pad=page.locator('#piloting .padToggle')
      assert.ok(!await item('stickKeys').isVisible())
      await pad.click()
      assert.ok(await item('stickKeys').isVisible())
      await pad.click()
      assert.ok(!await item('stickKeys').isVisible())
      const inertial=await click('navFrame')
      assert.deepEqual(inertial,rising)
      assert.ok(Math.abs(Number(await item('navSpeed').textContent())-rising.speed)<.051)
      await click('navFrame')
      await page.keyboard.down('w')
      await frame(750)
      await page.keyboard.up('w')
      await record('steered')
      await click('fullPanel')
      await key('v')
      await frame(97250)
      const overlap=await record('overlap')
      assert.equal(overlap.f.met,110)
      assert.deepEqual(overlap.banks.map(row=>row[0]),['boosters','core'])
      await frame(26000)
      const gate=await record('gate')
      assert.equal(gate.f.pilot.ready,'boosters')
      await key('Enter')
      const split=await record('split')
      assert.equal(split.f.attached&3,0)
      assert.equal(split.banks[0][0],'core')
      const ball=await item('navBall').boundingBox()
      for(const k of ['6','7','8','5']){
        const state=await key(k)
        assert.deepEqual(state,split.f)
        const place=await item('navBall').boundingBox()
        assert.ok(place,'Navigation missing with instrument '+k)
        if(k!=='8')assert.deepEqual(place,ball)
        await shot('tab'+k)
        await checkLayout(page,kind+' tab'+k)
      }
      const save=await record('back')
      assert.deepEqual(save.f,split.f)
      await click('lessonMap')
      assert.equal((await frame()).mode,'map')
      assert.equal(await item('navBall').isVisible(),false)
      await key('4')
      assert.deepEqual((await frame()).state,save.f)
      await page.keyboard.press('F2')
      await item('photoMode').waitFor()
      assert.ok(!await item('navFrame').isVisible())
      await page.keyboard.press('Escape')
      await item('photoMode').waitFor({state:'hidden'})
      assert.equal((await frame()).state.tick,save.f.tick)
      await record('return')
      assert.deepEqual(errors,[])
    }catch(error){await shot('error');throw error}
    finally{await page.close()}
  }
}finally{await browser.close()}
