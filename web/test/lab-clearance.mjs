import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {openBrowser} from './browser.mjs'

const base=process.env.BASE??'http://127.0.0.1:4185'
const dir=process.env.ART??'../artifacts/lab-clearance'
await mkdir(dir,{recursive:true})
const browser=await openBrowser(),measurements=[]
try{
  for(const low of [true,false]){
    const id=low?'gl':'gpu'
    const page=await browser.newPage({viewport:{width:1152,height:650}})
    const errors=[]
    page.on('pageerror',e=>errors.push(String(e)))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    await page.route('**/measure?*',route=>route.fulfill({contentType:'text/html',body:'<body></body>'}))
    await page.goto(base+'/measure?mute&'+(low?'backend=gl&quality=low':'backend=gpu&quality=high'))
    const m=await page.evaluate(async()=>(await import('/test/lab-clearance.ts')).measure())
    await page.locator('canvas').screenshot({path:dir+'/'+id+'-views.png'})
    await page.close()
    assert.deepEqual(errors,[])
    console.log(JSON.stringify(m))
    await writeFile(dir+'/'+id+'.json',JSON.stringify(m,null,2))
    assert.equal(m.backend,low?'WebGL 2':'WebGPU')
    measurements.push(m)
  }
  for(const m of measurements){
    assert.ok(Math.abs(m.diameter/3.8-1)<=.005&&Math.abs(m.length/8-1)<=.005)
    assert.ok(m.tris>2000&&m.checked>5000&&m.size[1]>1.65&&m.size[1]<2.11)
    assert.ok(m.side>0&&m.top>0&&m.back>0&&m.close>0,'Suit clearance')
    assert.ok(m.reach<.045&&m.maxPull<.055,'Glove must reach the switch')
  }
  assert.ok(measurements[0].tris<measurements[1].tris)
  for(let i=0;i<3;i++)assert.ok(Math.abs(measurements[0].size[i]-measurements[1].size[i])<.025)
}finally{await browser.close()}
