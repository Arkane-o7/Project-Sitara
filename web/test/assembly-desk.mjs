import assert from 'node:assert/strict'
import {openBrowser} from './browser.mjs'
import {mkdir} from 'node:fs/promises'
const out=process.env.ART
await mkdir(out)
const browser=await openBrowser()
try{
  const sizes={gpu:[1920,1080],gl:[1280,720],mid:[1024,640],wide:[1600,800]}
  for(const label of (process.env.ONLY??'gl,gpu,mid').split(',')){
    const [width,height]=sizes[label]
    const high=label==='gpu'||label==='wide'
    const page=await browser.newPage({viewport:{width,height}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error'||/shader error|validation error/i.test(m.text()))errors.push(m.text().slice(0,180))})
    const navigation=performance.now()
    await page.goto(process.env.BASE+'/hangar.html?manual&probe&mute&parts&'+(high?'backend=gpu&quality=high':'backend=gl&quality=low'))
    const settle=async()=>{
      await page.waitForFunction(()=>window.render_game_to_text&&JSON.parse(window.render_game_to_text()).bay?.pending===false,null,{timeout:60000})
      return page.evaluate(async()=>{await window.advanceTime(0);return JSON.parse(window.render_game_to_text()).bay})
    }
    const shot=name=>page.screenshot({path:out+'/'+label+'-'+name+'.jpg',quality:94})
    const tap=async id=>{await page.locator('#'+id).click({timeout:3800});return settle()}
    const bounds=async sel=>page.locator(sel).boundingBox()
    const layout=async()=>{
      const viewport=await bounds('#bayViewport')
      assert.ok(viewport.width>=width*.5,'viewport too narrow '+viewport.width)
      assert.ok(viewport.height>height*.66,'viewport too short '+viewport.height)
      const invalid=await page.evaluate(()=>Array.from(document.querySelectorAll('#bay button,#bay select,#benchMenu input,#nav a,#nav button,#bar button')).filter(el=>{
        const box=el.getBoundingClientRect()
        if(!box.width||el.closest('#treeItems,#trayItems'))return false
        return box.x<-.1||box.right>innerWidth+.1||box.top<-.1||box.bottom>innerHeight+.1||el.clientWidth+2<el.scrollWidth
      }).map(b=>b.id||b.textContent))
      assert.deepEqual(invalid,[])
      for(const sel of ['#blueprints','#help','#fleet','#simpleSetup','#craftName','#baySave','#bayNew','#bayUndo','#bayRedo','#bayGoal','#handLaunch','#launch']){
        const exposed=await page.locator(sel).evaluate(el=>{
          const {x,y,width,height}=el.getBoundingClientRect()
          return el.contains(document.elementFromPoint(x+width*.5,y+height*.5))
        })
        assert.ok(exposed,sel+' obstructed')
      }
    }
    try{
      await settle()
      console.log(label,'Catalogue available in',Math.round(performance.now()-navigation),'ms')
      await shot('blank')
      const row=await page.locator('#trayItems .kitPart').evaluateAll(nodes=>nodes.map(p=>p.getBoundingClientRect().top))
      assert.equal(row.filter(y=>y===row[0]).length,3,'need a three-column catalogue')
      await layout()
      const bg=await page.locator('#kit-payload-2 .componentIcon').evaluate(el=>getComputedStyle(el).backgroundImage)
      assert.match(bg,/webp/)
      await page.locator('#kit-payload-2').focus()
      assert.match(await page.innerText('#partSummary'),/Orbital vehicle/)
      await page.keyboard.press('Enter')
      await settle()
      assert.equal(await page.locator('#category-tank').getAttribute('aria-pressed'),'true')
      await tap('kit-tank-4')
      assert.equal(await page.locator('#kit-engine-4').getAttribute('data-fit'),'match')
      assert.equal(await page.locator('#kit-engine-1').getAttribute('data-fit'),'mismatch')
      await page.locator('#kit-engine-1').hover()
      await shot('incompatible')
      assert.match(await page.innerText('#partSummary'),/fuel/i)
      await tap('kit-engine-4')
      await tap('category-joint')
      await tap('kit-joint-1')
      await tap('kit-tank-1')
      await tap('kit-engine-1')
      await tap('cluster-engine-2')
      await tap('category-booster')
      const before=await tap('kit-booster-1')
      assert.equal(before.draft.stages.length,2)
      assert.ok(before.valid)
      await shot('stack')
      await layout()
      await tap('category-fin')
      await page.locator('#partSearch').fill('Hima')
      assert.equal(await page.locator('.kitPart').count(),2)
      await tap('unit-engine-0')
      await shot('engine')
      assert.ok(!(await page.locator('#handLaunch').isDisabled()))
      assert.ok(!(await page.locator('#launch').isDisabled()))
      assert.deepEqual((await settle()).draft,before.draft)
      assert.deepEqual(errors,[])
      console.log(label,width,height,'grid, exposed controls, keyboard fit, engine compatibility, two stages and boosters passed')
    }catch(e){await shot('failed');throw e}
    finally{await page.close()}
  }
}finally{await browser.close()}
