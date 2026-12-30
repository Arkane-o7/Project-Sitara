// Fly a miss, replay from the real interface, then correct the approach.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {miss,checkContact} from './contact-log.mjs'
import {envelope} from './capsule-envelope.mjs'
import {openBrowser} from './browser.mjs'

const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/verify/entry-contact'
await mkdir(out,{recursive:true})
const browser=await openBrowser()

try{
  for(const [tag,width,height] of [['gl',1280,720],['gpu',1440,900],['phone',393,852],['small',320,568],['side',667,375],['short',568,320],['mid',820,580]]){
    if(process.env.ONLY&&!process.env.ONLY.split(',').includes(tag))continue
    const errors=[],records=[]
    const touch=width<800
    const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,reducedMotion:'reduce'})
    page.setDefaultTimeout(60000)
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    const frame=(ms=0)=>page.evaluate(async ms=>{
      await window.advanceTime(ms)
      return JSON.parse(window.render_game_to_text())
    },ms)
    const el=id=>page.locator('#'+id)
    const press=async key=>{await page.keyboard.press(key);return frame()}
    const use=async node=>{await node[touch?'tap':'click']({timeout:6000});return frame()}
    const click=id=>use(el(id))
    const option=name=>use(page.getByRole('button',{name,exact:true}))
    const text=id=>el(id).innerText()
    async function shot(name,s){
      if(!name.startsWith('pull')||name==='pull3')await page.screenshot({path:out+'/'+tag+'-'+name+'.png'})
      assert.equal(s.phase,'afloat')
      assert.ok(await el('touchdown').isVisible(),'No result after water contact')
      const target=s.home.window
      const d=miss(s),within=d<=target.radius
      assert.ok(Math.abs(d-s.sea.strike.miss)<1e-5)
      assert.equal(await text('touchDistance'),(d/1000).toFixed(1)+' km')
      assert.equal(await text('touchLoad'),s.entry.maxG.toFixed(2)+' g')
      assert.equal(await text('touchSpeed'),s.sea.strike.normal.toFixed(2)+' m/s')
      assert.match(await text('touchStatus'),new RegExp((within?'Inside':'Outside')+' '+Math.round(target.radius/1000)+' km zone'))
      const outline=envelope(await frame(),width,height)
      const stats=await page.evaluate(()=>{
        const failures=[]
        const node=id=>document.querySelector('#'+id)
        const rect=id=>node(id).getBoundingClientRect()
        const controls=['rewindEntry','returnOpen']
        const group=['procedure','instruments','camera','log','inspect','missionControl','captureOpen','showRadio','showSystems','met','rate','pause','cue']
        if(node('caption').parentElement.id==='hud')group.push('caption')
        for(const [i,id] of group.entries()){
          const a=rect(id)
          if(!a.width||!a.height)continue
          if(a.top<-.5||a.left<-.5||a.bottom>innerHeight+.5||a.right>innerWidth+.5)failures.push(id+' clipped')
          for(const other of group.slice(i+1)){
            const b=rect(other)
            if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>.5&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>.5)
              failures.push(id+' overlaps '+other)
          }
        }
        for(const id of controls){
          const a=rect(id)
          if(Math.min(a.width,a.height)<44)failures.push(id+' too small')
          if(!node(id).contains(document.elementFromPoint(a.x+a.width/2,a.y+a.height/2)))failures.push(id+' covered')
        }
        for(const e of [node('procedure'),...node('touchdown').querySelectorAll('dd,dt,strong'),...controls.map(node)])
          if(e.clientWidth&&e.scrollWidth>e.clientWidth+1)failures.push(e.id+' overflows')
        const root=node('procedure')
        if(root.scrollHeight>root.clientHeight+1)failures.push('procedure scroll '+root.scrollHeight+'/'+root.clientHeight)
        const dot=node('touchPoint')
        return {failures,procedure:rect('procedure'),instruments:rect('instruments'),point:Math.hypot(dot.cx.baseVal.value,dot.cy.baseVal.value),zone:node('touchZone').r.baseVal.value}
      })
      const [x0,x1,y0,y1]=outline
      stats.margin=Math.floor(Math.max(stats.procedure.left-x1,stats.procedure.top-y1))
      stats.readouts=Math.floor(Math.max(x0-stats.instruments.right,y0-stats.instruments.bottom))
      if(stats.margin<4||stats.readouts<4)stats.failures.push('capsule clearance '+[stats.margin,stats.readouts])
      records.push({name,tick:s.tick,branch:s.branch,hit:s.sea.strike,stats})
      await writeFile(out+'/'+tag+'.json',JSON.stringify(records,null,2))
      console.log(tag,name,s.tick,s.branch,d.toFixed(2),s.entry.maxG.toFixed(2),stats.failures.join(' '))
      assert.deepEqual(stats.failures,[])
      assert.ok(stats.zone>0&&Math.abs(stats.point/stats.zone-d/target.radius)<1e-5)
      assert.deepEqual(errors,[])
    }
    await page.goto(base+'/flight.html?practice=entry&manual&probe&mute'+(tag==='gpu'?'':'&backend=gl&quality=low'))
    await el('phaseFly')[touch?'tap':'click']()
    await el('bankLeft').waitFor()
    const initial=(await frame()).state
    assert.equal(initial.tick,initial.home.entry)
    assert.ok(!await el('touchdown').isVisible())
    for(let i=0;i<3;i++)await (touch?click('bankLeft'):press('q'))
    const from=(await frame()).state
    const rapid=tag==='gl'||tag==='phone'
    {
      const before=(await frame((5105021-Number(from.tick))*50)).state
      assert.equal(before.sea.strike,null)
      assert.ok(!await el('touchdown').isVisible())
      await shot('contact',(await frame(50)).state)
      for(const t of [1,2,3,4,5])await shot('pull'+t,(await frame(1000)).state)
    }
    const outside=(await frame((5108110-Number((await frame()).state.tick))*50)).state
    assert.ok(miss(outside)>outside.home.window.radius)
    await shot('outside',outside)
    if(rapid){
      if(touch)await click('log')
      else await press('F6')
      await checkContact(page,outside)
      await page.screenshot({path:out+'/'+tag+'-outside-log.png'})
      assert.deepEqual((await click('close')).state,outside)
      const frozen=await press('Space')
      assert.ok(frozen.state.paused)
      await shot('paused',frozen.state)
      await press('Space')
      const original=(await frame()).state
      const review=await click('rewindEntry')
      assert.deepEqual(review.state,from)
      assert.ok(!await el('touchdown').isVisible())
      assert.deepEqual((await click('endReview')).state,original)
    }
    if(tag==='mid'||tag==='side'||tag==='small') {await page.close();continue}
    const parent=(await frame()).state
    const replay=await click('rewindEntry')
    assert.deepEqual(replay.state,from)
    await click('fork')
    const child=await option('Fly from here')
    assert.equal(child.mode,'chase')
    assert.notEqual(child.state.branch,parent.branch)
    assert.deepEqual(child.state.q,from.q)
    assert.deepEqual(child.state.r,from.r)
    await frame(150000)
    const changed=await (touch?click('bankLevel'):press('r'))
    assert.equal(changed.state.entry.bankDemandDeg,0)
    const inside=(await frame(850000)).state
    assert.ok(miss(inside)<inside.home.window.radius&&inside.entry.maxG<outside.entry.maxG)
    await shot('inside',inside)
    await click('log')
    const report=await page.locator('dialog[open]').innerText()
    await checkContact(page,inside)
    await page.screenshot({path:out+'/'+tag+'-log.png'})
    assert.match(report,/First contact/)
    const restored=await option('Return to original branch')
    assert.deepEqual(restored.state,parent)
    assert.equal(restored.mode,'chase')
    await shot('original',restored.state)
    await page.close()
  }
}finally{await browser.close()}
