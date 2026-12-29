// Use the Vite development server with the production GLTF loader and finishes.
import assert from 'node:assert/strict'
import {mkdir,readFile} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'

const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/lamp-look'
const browser=await openBrowser()
await mkdir(out,{recursive:true})
try{
 for(const tier of ['gl','gpu']){
  for(const tag of process.env.PRIOR?['before','new']:['new']){
    const page=await browser.newPage({viewport:{width:768,height:480}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    await page.route('**/lamp-look.html*',r=>r.fulfill({contentType:'text/html',body:'<style>body{margin:0}canvas{width:100%;height:100%}</style><canvas></canvas>'}))
    if(tag==='before'){
      const name=tier==='gl'?'recovery-low.glb':'recovery.glb'
      const body=await readFile(process.env.PRIOR+'/'+name)
      await page.route('**/'+name,r=>r.fulfill({body,contentType:'model/gltf-binary'}))
    }
    await page.goto(base+'/lamp-look.html?'+(tier==='gl'?'backend=gl&quality=low':'quality=high'))
    const swimmer=process.env.SUBJECT==='swimmer'
    const backend=await page.evaluate(async diver=>{
      const {inspect}=await import('/test/lamp-look.ts')
      window.review=await inspect(document.querySelector('canvas'),diver)
      return window.review.backend
    },swimmer)
    assert.equal(backend,tier==='gl'?'WebGL 2':'WebGPU')
    const views=swimmer?[
      ['front',0,0,-1,.33],['side',1,0,0,.5],['quarter',.64,.21,-1,.48],
      ['back',-.27,.04,1,1,-.11,.12],['full',0,0,-1,3.39,-.648,0],
      ['arm',.48,.73,-1,1.16,-.013,-.308]
    ]:[
      ['front',0,0,-1,.24],['side',1,0,0,.24],['back',.14,.24,1,.24],
      ['quarter',-.48,.35,-1,.24],['rail',.39,.1,-1,1.2]]
    for(const [n,...v] of views){
      await page.evaluate(v=>window.review.view(...v),v)
      await page.screenshot({path:out+'/'+tier+'-'+tag+'-'+n+'.png'})
      assert.deepEqual(errors,[])
    }
    console.log(tier,tag,backend,views.length,'views')
    await page.close()
  }
 }
}finally{await browser.close()}
