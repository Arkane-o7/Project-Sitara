// Run against an extracted package, with no clock overrides or development bridge.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'

const origin='http://127.0.0.1:4179'
const out=process.env.ART??'../artifacts/package/checks/browser'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']})
try {
  for(const [tag,query] of [['low','?quality=low&backend=gl'],['auto','']]){
    const context=await browser.newContext({viewport:{width:1280,height:720},serviceWorkers:'block'})
    const errors=[]
    await context.route('**/*',route=>{
      const url=new URL(route.request().url())
      if(url.origin===origin)return route.continue()
      errors.push('External request '+url.href)
      return route.abort()
    })
    const page=await context.newPage()
    const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
    page.on('pageerror',e=>errors.push(e.message))
    page.on('response',r=>{if(!r.ok()&&r.status()!==304)errors.push(r.url()+' '+r.status())})
    await page.goto(origin+'/flight.html'+query)
    await page.locator('#begin').waitFor()
    const flight=await read()
    assert.equal(flight.driver,'WebAssembly')
    if(tag==='low')assert.equal(flight.backend,'WebGL 2')
    await page.screenshot({path:out+'/'+tag+'-home.png'})
    await page.locator('#explore').click()
    await page.locator('#lab').waitFor()
    const lab=await read()
    assert.equal(lab.mode,'assembly')
    if(tag==='low')assert.equal(lab.backend,'WebGL 2','Explore vehicle changed the requested renderer')
    await page.screenshot({path:out+'/'+tag+'-lab.png'})
    await page.goBack()
    await page.locator('#begin').click()
    await page.locator('#primary').click()
    await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.boarded)
    await page.screenshot({path:out+'/'+tag+'-board.png'})
    assert.deepEqual(errors,[])
    console.log(tag,flight.backend,lab.backend,'opened offline, explored vehicle, returned and boarded')
    await context.close()
  }
}finally{await browser.close()}
