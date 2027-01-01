// No clock override or saved state. Play through by reading the visible shutter cue.
import {openBrowser} from './browser.mjs'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const base=process.env.BASE??'http://127.0.0.1:4531',dir=process.env.ART
const route='/signal.html'
const browser=await openBrowser()
const errors=[]
try{
  await mkdir(dir)
  const page=await browser.newPage({viewport:{width:1366,height:768}})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('requestfailed',r=>{
    const code=r.failure().errorText
    if(code==='net::ERR_ABORTED')return
    const failure=new URL(r.url()).pathname+' '+code
    errors.push(failure)
    console.error('Request failed',failure)
  })
  const shot=label=>page.screenshot({path:dir+'/'+label+'.jpg',quality:90})
  if(process.env.PUBLIC==='1'){
    const home=await page.request.get(base+'/')
    const game=await page.request.get(base+'/flight.html')
    assert.equal(home.status(),200)
    assert.equal(game.status(),200)
    const markup=await home.text()
    assert.equal(markup,await game.text())
    assert.ok(markup.includes('id="firstFlight"')&&markup.includes('href="/explore.html"'))
  }
  const started=performance.now()
  const response=await page.goto(base+route)
  assert.equal(response.status(),200)
  await page.waitForFunction(()=>!document.querySelector('#lift')?.disabled&&document.querySelector('#loading')?.hidden,null,{timeout:100000})
  await shot('welcome')
  console.log('Ready in',Math.round(performance.now()-started),'ms')
  const launch=performance.now()
  await page.getByRole('button',{name:/Launch/}).click()
  // The wrapper has absolute children and no dimensions. Wait for the
  // visible player control so the first shutter window isn't missed.
  await page.locator('#hud:not([hidden]) #snap').waitFor({state:'visible',timeout:100000})
  console.log('Flight after click',Math.round(performance.now()-launch),'ms, after navigation',Math.round(performance.now()-started),'ms')
  const aim=async label=>{
    await page.waitForFunction(()=>document.querySelector('#target.hit')&&parseFloat(document.querySelector('#strip').style.getPropertyValue('--pos'))>=49,null,{timeout:120000})
    await page.keyboard.press('Space')
    await page.waitForFunction(i=>JSON.parse(window.render_game_to_text()).frames.length>=i,label,{timeout:12000})
    console.log('Shutter',label,await page.evaluate(i=>JSON.parse(window.render_game_to_text()).frames[i-1],label))
  }
  await aim(1)
  await aim(2)
  await page.getByRole('button',{name:'Deploy satellites'}).click({timeout:100000})
  await aim(3)
  await page.locator('#headline').waitFor()
  await page.waitForTimeout(350)
  await shot('win')
  const score=await page.evaluate(()=>JSON.parse(window.render_game_to_text()))
  assert.ok(score.win&&score.score>210)
  assert.ok(score.frames.every(f=>f.size>12000))
  const download=page.waitForEvent('download')
  await page.locator('#album a').last().click()
  const photo=await download
  assert.equal(photo.suggestedFilename(),'SITARA-Solar-wings.jpg')
  await photo.saveAs(dir+'/frame.jpg')
  await page.locator('#retry').click()
  await page.locator('#lift').waitFor()
  const log=page.getByRole('link',{name:'Version log'})
  assert.equal(await log.getAttribute('href'),'/versions.html')
  const [opened]=await Promise.all([page.waitForEvent('framenavigated',f=>f===page.mainFrame()),log.click()])
  if(opened.url()!==base+'/versions.html')await shot('navigation-error')
  assert.equal(opened.url(),base+'/versions.html')
  await page.locator('h1').waitFor()
  assert.equal(await page.locator('h1').textContent(),'Version log')
  for(const [w,h] of [[1366,768],[320,568]]){
    await page.setViewportSize({width:w,height:h})
    await shot('log-'+w)
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  }
  const links=await page.locator('a').evaluateAll(els=>els.map(a=>a.href).filter(h=>h.startsWith(location.origin+'/')))
  for(const link of new Set(links)){
    const res=await page.request.head(link)
    assert.ok(res.ok(),new URL(link).pathname)
  }
  assert.deepEqual(errors,[])
  console.log(score.backend,score.score,'points',Math.round((performance.now()-started)/1000),'seconds. No page errors.')
}finally{await browser.close()}
