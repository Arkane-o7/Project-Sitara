// Player controls, phone and laptop layouts, slowed preview and invalid edit recovery.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'

const out=process.env.ART??'../artifacts/film-controls'
const base=process.env.BASE??'http://127.0.0.1:4185'
await mkdir(out,{recursive:true})
const browser=await openBrowser()
try{
  const page=await browser.newPage({viewport:{width:1366,height:768},hasTouch:true,reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',e=>{if(e.type()==='error'||/shader error|validation error/i.test(e.text()))errors.push(e.text())})
  const view=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
  const wait=t=>page.waitForFunction(t=>JSON.parse(window.render_game_to_text()).presented===String(t),t,{timeout:15000})
  await page.goto(base+'/flight.html?film=launch&quality=low&backend=gl&mute&probe')
  await page.locator('#keyPose').waitFor({timeout:20000})
  await wait(1200)
  const before=await view()
  const issues=[]
  for(const [width,height] of [[1366,768],[1024,768],[800,600],[667,375],[393,852],[320,568],[1280,720]]){
    await page.setViewportSize({width,height})
    await page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok()))))
    const result=await page.evaluate(()=>{
      const el=s=>document.querySelector(s)
      const box=s=>el(s).getBoundingClientRect()
      const visible=['#filmHome','#filmTitle','#filmScenes','#filmLibrary','#filmSave','#filmStill','#filmExport','#filmSound','#filmStage','canvas',
        '#filmPlay','#filmNext','#filmClean','#filmTick','#filmEvents','#filmNeedle','#filmRail']
      const bad=[]
      for(const s of visible){
        const r=box(s)
        if(r.x<-.1||r.y<-.1||r.right>innerWidth+.1||r.bottom>innerHeight+.1||!r.height||!r.width)bad.push(s)
      }
      if(box('canvas').height<110||box('canvas').bottom>box('.film-deck').top+.5)bad.push('preview')
      if(el('#filmInspector').scrollWidth>el('#filmInspector').clientWidth)bad.push('inspector')
      if(box('#filmInspector').height<100)bad.push('controls')
      return bad
    })
    if(result.length)issues.push({width,result})
    await page.screenshot({path:out+'/'+width+'.png'})
    await page.tap('#filmScenes')
    const sceneFit=await page.locator('#filmScenePanel').evaluate(d=>{
      return d.open&&d.contains(document.activeElement)&&d.scrollWidth<=d.clientWidth+1&&
        [...d.querySelectorAll('button')].every(b=>b.getBoundingClientRect().height>=44&&b.scrollWidth<=b.clientWidth+1)
    })
    if(!sceneFit)issues.push({width,sceneFit})
    if(width===320)await page.screenshot({path:out+'/scene-mobile.png'})
    await page.keyboard.press('Escape')
    assert.equal(await page.evaluate(()=>document.activeElement.id),'filmScenes')
    await page.tap('#filmExport')
    const fit=await page.locator('#filmExportPanel').evaluate(dialog=>{
      const panel=dialog.getBoundingClientRect()
      const bad=[...dialog.querySelectorAll('input, select, button:not([hidden])')].filter(el=>{
        const box=el.getBoundingClientRect()
        return box.left<panel.left||box.right>panel.right||!box.width||!box.height
      }).map(n=>n.id)
      if(dialog.scrollWidth>dialog.clientWidth)bad.push('panel width')
      for(const id of ['filmExportClose','filmRender','filmProgressNote']){
        const rect=dialog.querySelector('#'+id).getBoundingClientRect()
        if(rect.top<panel.top||rect.bottom>panel.bottom)bad.push(id+' offscreen')
      }
      return bad
    })
    if(fit.length)issues.push({width,fit})
    if(width<800)await page.screenshot({path:out+'/'+width+'-export.png'})
    await page.locator('#filmShutter').focus()
    await page.locator('#filmShutter').selectOption('180')
    const accessible=await page.evaluate(()=>{
      const dialog=document.querySelector('#filmExportPanel').getBoundingClientRect()
      const action=document.querySelector('#filmRender').getBoundingClientRect()
      const lens=document.querySelector('#filmShutter').getBoundingClientRect()
      const close=document.querySelector('#filmExportClose').getBoundingClientRect()
      return lens.top>=close.bottom&&lens.bottom<=action.top&&action.bottom<=dialog.bottom&&close.top>=dialog.top
    })
    if(!accessible)issues.push({width,accessible})
    if(width<800)await page.screenshot({path:out+'/'+width+'-shutter.png'})
    await page.keyboard.press('Escape')
    assert.equal(await page.locator('#filmExportPanel').isVisible(),false)
    assert.deepEqual((await view()).state,before.state)
  }
  console.log('layout',JSON.stringify(issues))
  await page.selectOption('#filmEvents','0')
  await wait(0)
  await page.selectOption('#filmEvents','1200')
  await wait(1200)
  await page.selectOption('#filmMount','range')
  await page.tap('#keyPose')
  await page.tap('#filmScale')
  const seek=async tick=>{
    await page.locator('#filmTick').fill(String(tick))
    await page.locator('#filmTick').press('Enter')
    await wait(tick)
  }
  await seek(1360)
  await page.locator('#filmFocal').fill('350')
  await page.locator('#filmFocal').press('Enter')
  await page.tap('#keyPose')
  const end=await view()
  assert.equal(end.film.keys[0].focal,462)
  assert.equal(end.film.keys[1].focal,350)
  await page.tap('#filmKeyList button:first-child')
  await wait(1200)
  await page.selectOption('#filmRate','0.5')
  await page.tap('#filmPlay')
  await page.waitForFunction(()=>+JSON.parse(window.render_game_to_text()).presented>=1214)
  await page.tap('#filmPlay')
  const paused=await view()
  assert(!paused.film.playing)
  await page.screenshot({path:out+'/moving.png'})
  for(const t of [1200,1240,1280,1320,1360]){
    await seek(t)
    await page.screenshot({path:out+'/range-'+t+'.png'})
  }
  await page.locator('#filmScrub').evaluate(input=>{
    for(const n of [1359,1282,1155,1290,1301]){
      input.value=n
      input.dispatchEvent(new Event('input'))
    }
  })
  await wait(1301)
  await page.click('#filmSave')
  await page.waitForSelector('#filmEditor[data-saved=true]')
  const saved=await view()
  const checkpoint=await page.evaluate(()=>{
    const item=Object.keys(localStorage).find(k=>k.startsWith('sitara.film.1.'))
    const text=localStorage.getItem(item),p=JSON.parse(text)
    p.source.record=p.source.record.replace(/#\d+$/,'#0')
    localStorage.setItem(item,JSON.stringify(p))
    return [item,text]
  })
  await page.click('#filmLibrary')
  await page.click('#filmProjects [data-open]')
  await page.waitForSelector('#filmStatus[data-error=true]',{timeout:8000})
  assert.deepEqual((await view()).state,saved.state)
  await page.evaluate(([k,text])=>localStorage.setItem(k,text),checkpoint)
  await page.click('#filmPrev')
  await wait(1300)
  await page.click('#filmNext')
  await wait(1301)
  assert.deepEqual((await view()).state,saved.state)
  await writeFile(out+'/report.json',JSON.stringify({end,paused,saved,issues,errors}))
  assert.deepEqual(errors,[])
  assert.deepEqual(issues,[])
  console.log('7 viewports, touch, rate, coalesced seeks, key jumps and bad checksum recovery passed')
}finally{await browser.close()}
