// Run against an extracted package, with no clock overrides or development bridge.
import {openBrowser} from './browser.mjs'
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'

const origin=process.env.BASE??'http://127.0.0.1:4179'
assert.match(origin,/^http:\/\/127\.0\.0\.1:\d+$/)
const out=process.env.ART??'../artifacts/package/checks/browser'
await mkdir(out,{recursive:true})
const index=process.env.INDEX?JSON.parse(await readFile(process.env.INDEX,'utf8')):null
if(index){
  // The port stays fixed for saves. Detect testing the wrong extracted
  // version, including releases sharing a model but changing only the UI.
  for(const name of ['flight.html',...('hangar.html' in index.site?['hangar.html']:[]),'index.html','pilot.wasm','shore.bin',...Object.keys(index.site).filter(k=>k.endsWith('.js'))]){
    const response=await fetch(origin+'/'+name,{redirect:'error'})
    assert.equal(response.status,200,name)
    const bytes=new Uint8Array(await response.arrayBuffer())
    assert.equal(createHash('sha256').update(bytes).digest('hex'),index.site[name],'Wrong server version for '+name)
  }
}
const browser=await openBrowser()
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
    if(index)assert.equal(flight.state.model,index.model)
    const startup=await page.evaluate(()=>({
      // Time to an observed, visible Begin button. Includes test polling.
      readyMs:performance.now(),
      resources:performance.getEntriesByType('resource').length,
      bodyBytes:performance.getEntriesByType('resource').reduce((sum,r)=>sum+r.encodedBodySize,0)
    }))
    if(tag==='low')assert.equal(flight.backend,'WebGL 2')
    await page.screenshot({path:out+'/'+tag+'-home.png'})
    if(index?.site['hangar.html']){
      await page.locator('#hangarOpen').click()
      await page.locator('#launch').waitFor()
      await page.waitForFunction(()=>typeof window.render_game_to_text==='function'&&JSON.parse(window.render_game_to_text()).bay?.pending===false)
      const empty=await read()
      assert.equal(empty.bay.draft.payload,-1)
      assert.ok(empty.scene.hall.open)
      await page.click('#bayExample')
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).bay?.valid)
      const shop=await read()
      assert.equal(shop.state.phase,'ready')
      assert.ok(shop.bay?.valid&&shop.state.parts,'Build rocket should open a usable parts bay')
      assert.equal(shop.scene.backend,flight.backend,'Hangar lost the selected renderer')
      await page.locator('#launch').click()
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.time>2)
      const flying=await read()
      assert.ok(flying.state.height>shop.state.height&&flying.state.thrust>0)
      await page.screenshot({path:out+'/'+tag+'-custom.png'})
      await page.locator('#home').click()
      await page.locator('#begin').waitFor()
    }
    if(await page.isVisible('#homeTools'))await page.locator('#homeTools').click()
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
    const result={browser:browser.version(),model:flight.state.model,backend:flight.backend,
      resolution:flight.resolution,lab:lab.backend,...startup}
    await writeFile(out+'/'+tag+'-start.json',JSON.stringify(result,null,2)+'\n')
    console.log('Visible Begin after',Math.round(startup.readyMs),'ms',flight.resolution,flight.state.model.slice(0,12))
    console.log(tag,flight.backend,lab.backend,'opened offline, explored vehicle, returned and boarded')
    await context.close()
  }
}finally{await browser.close()}
