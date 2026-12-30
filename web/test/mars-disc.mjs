import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {openBrowser} from './browser.mjs'
const base=process.env.BASE??'http://127.0.0.1:4185'
const dir=process.env.ART??'../artifacts/mars-disc'
await mkdir(dir,{recursive:true})
const browser=await openBrowser()
try{
  for(const tag of ['gl','gpu']){
    const page=await browser.newPage({viewport:{width:780,height:780}})
    const errors=[]
    page.on('pageerror',e=>errors.push(String(e)))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    await page.route('**/measure?*',route=>route.fulfill({contentType:'text/html',body:'<body></body>'}))
    await page.goto(base+'/measure?mute&'+(tag==='gl'?'backend=gl&quality=low':'backend=gpu&quality=high'))
    const report=await page.evaluate(async()=>(await import('/test/mars-disc.ts')).inspect())
    await page.locator('canvas').screenshot({path:dir+'/'+tag+'.png'})
    await page.close()
    assert.deepEqual(errors,[])
    assert.equal(report.backend,tag==='gl'?'WebGL 2':'WebGPU')
    await writeFile(dir+'/'+tag+'.json',JSON.stringify(report,null,2))
    const geodetic=Math.atan(Math.tan(report.latitude*Math.PI/180)*(3396.19/3376.2)**2)*180/Math.PI
    console.log(tag,report.longitude,geodetic,report.range,report.phase,report.north,report.south)
    assert.ok(Math.hypot(...report.centre.slice(0,2))<1e-4)
    assert.ok(Math.abs(360-report.longitude-211.876651)<.01)
    assert.ok(Math.abs(geodetic-17.483290)<.01)
    assert.ok(Math.abs(report.range/299792458-16.95121514*60)<.02)
    assert.equal(report.colourWidth,tag==='gl'?1440:5760)
    assert.equal(report.colourWidth,report.width)
    // Raw MOLA radius in the north and south pole cells, metres.
    assert.ok(Math.abs(report.north-3376219)<100)
    assert.ok(Math.abs(report.south-3382303)<100)
  }
}finally{await browser.close()}
