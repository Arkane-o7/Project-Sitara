import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {openBrowser} from './browser.mjs'

const base=process.env.BASE??'http://127.0.0.1:4185'
const dir=process.env.ART??'../artifacts/trial-fit'
await mkdir(dir,{recursive:true})
const browser=await openBrowser(),records=[]
try{
  for(const low of [true,false]){
    const page=await browser.newPage({viewport:{width:1440,height:774}})
    const errors=[]
    page.on('pageerror',e=>errors.push(String(e)))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    await page.route('**/measure?*',r=>r.fulfill({contentType:'text/html',body:'<body></body>'}))
    const id=low?'gl':'gpu'
    await page.goto(base+'/measure?mute&'+(low?'backend=gl&quality=low':'backend=gpu&quality=high'))
    const data=await page.evaluate(async()=>(await import('/test/trial-fit.ts')).inspect())
    await page.locator('canvas').screenshot({path:dir+'/'+id+'-views.png'})
    await writeFile(dir+'/'+id+'.json',JSON.stringify(data,null,2))
    await page.close()
    assert.deepEqual(errors,[])
    assert.equal(data.backend,low?'WebGL 2':'WebGPU')
    records.push(data.results)
    console.log(JSON.stringify(data))
  }
  for(const recordsAtLevel of records)for(const r of recordsAtLevel){
    const pad=r.year===2018
    assert.ok(Math.abs(r.height-(pad?14:34.954))<.01)
    assert.ok(Math.abs(r.shroud-(pad?3.7:4.05))<.005)
    assert.ok(Math.abs(r.heat-(pad?2.92:3.1))<.005)
    assert.ok(Math.abs(r.top-(pad?2.74:2.97))<.005)
    if(!pad)assert.ok(Math.abs(r.booster-2.1)<.005)
    assert.ok(r.stowed>1.46&&r.opened<.23)
    assert.ok(r.hems.length===4&&r.hems.every(d=>Math.abs(d-31)<.01))
    assert.equal(r.blocked,0,'Capsule extraction obstructed')
  }
  for(let i=0;i<2;i++)assert.ok(records[0][i].tris<records[1][i].tris)
}finally{await browser.close()}
