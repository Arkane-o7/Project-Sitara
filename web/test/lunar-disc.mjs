import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {openBrowser} from './browser.mjs'
const base=process.env.BASE??'http://127.0.0.1:4185'
const dir=process.env.ART??'../artifacts/lunar-disc'
await mkdir(dir,{recursive:true})
const browser=await openBrowser()
try{
  for(const tag of ['gl','gpu']){
    const page=await browser.newPage({viewport:{width:730,height:730}})
    const errors=[]
    page.on('pageerror',e=>errors.push(String(e)))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    await page.route('**/measure?*',route=>route.fulfill({contentType:'text/html',body:'<body></body>'}))
    await page.goto(base+'/measure?mute&'+(tag==='gl'?'backend=gl&quality=low':'backend=gpu&quality=high'))
    const report=await page.evaluate(async()=>(await import('/test/lunar-disc.ts')).inspect())
    await page.locator('canvas').screenshot({path:dir+'/'+tag+'.png'})
    await page.close()
    assert.deepEqual(errors,[])
    assert.equal(report.backend,tag==='gl'?'WebGL 2':'WebGPU')
    await writeFile(dir+'/'+tag+'.json',JSON.stringify(report,null,2))
    console.log(tag,report.longitude,report.latitude,report.phase,report.distance)
    assert.ok(Math.hypot(...report.centre.slice(0,2))<.00001)
    // A separately sampled hourly Horizons table, X05 apparent angles.
    assert.ok(Math.abs(report.longitude-7.387011)<.002)
    assert.ok(Math.abs(report.latitude-5.653567)<.002)
    assert.ok(Math.abs(report.phase-.4238978)<.003)
  }
}finally{await browser.close()}
