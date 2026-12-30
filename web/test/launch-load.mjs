// Hold one real model request while inspecting the launch instructions.
// Once released, let the player clock run. Count actual WebGPU submissions.
import {openBrowser} from './browser.mjs'
import {keyboardDefaults,assign,writeKeys} from '../src/keyboard.ts'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/verify/launch-load'
await mkdir(out,{recursive:true})
const browser=await openBrowser()
try{
  for(const [tag,width,height] of [['gpu',1280,720],['gl',1024,640],['lowgpu',393,852],['short',568,320],['touch',320,568]]){
    if(process.env.ONLY&&!process.env.ONLY.split(',').includes(tag))continue
    const touch=tag==='touch'||tag==='short'||tag==='lowgpu'
    const webgpu=tag==='gpu'||tag==='lowgpu'
    const page=await browser.newPage({viewport:{width,height},hasTouch:touch,reducedMotion:'reduce'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error'||/shader error|validation error/i.test(m.text()))errors.push(m.text())})
    const keys=tag==='gl'?assign(keyboardDefaults(),'forward','a'):keyboardDefaults()
    if(tag==='short')keys.letters=false
    let saved
    assert(writeKeys(keys,{setItem:(k,v)=>{saved=[k,v]}}))
    await page.addInitScript(([k,v])=>{
      localStorage.setItem(k,v)
      window.queued=0
      const proto=window.GPUDevice?.prototype
      if(proto){
        const original=proto.createRenderPipelineAsync
        proto.createRenderPipelineAsync=function(...args){
          window.queued++
          return original.apply(this,args)
        }
      }
    },saved)
    let resume
    const wait=new Promise(resolve=>{resume=resolve})
    let requested=false,arrived
    const recovery=new Promise(resolve=>{arrived=resolve})
    await page.route(/\/recovery(-low)?\.glb(\?.*)?$/,async route=>{
      requested=true
      arrived()
      await wait
      await route.continue()
    })
    try{
      const tier=tag==='gpu'?'high':webgpu?'low':'low&backend=gl'
      await page.goto(base+'/flight.html?mute&quality='+tier,{waitUntil:'domcontentloaded'})
      await page.locator('#fly').click()
      const guide=page.locator('#launchGuide')
      await guide.waitFor({timeout:4000})
      const result=await page.evaluate(()=>{
        const loading=document.querySelector('#loading')
        const keys=[...document.querySelectorAll('#launchGuide kbd')].map(n=>n.textContent)
        const groups=[...document.querySelectorAll('#launchGuide dd')].map(n=>n.getBoundingClientRect())
        const separation=groups.slice(1).map((r,i)=>r.left-groups[i].right)
        const text=document.querySelector('#loadingMessage')
        window.labels=[text.textContent]
        new MutationObserver(()=>window.labels.push(text.textContent)).observe(text,{childList:true})
        return {keys,separation,overflow:loading.scrollWidth>innerWidth||loading.scrollHeight>innerHeight,
          control:getComputedStyle(document.querySelector('#hud')).visibility}
      })
      assert.equal(result.overflow,false)
      assert(Math.min(...result.separation)>16)
      assert.equal(result.control,'hidden')
      assert.deepEqual(result.keys,touch?['↑','↓','←','→','↶','↷']:tag==='gl'?['A','S','W','D','Q','E']:['W','S','A','D','Q','E'])
      // The pilot now has priority over scenery. A screenshot can complete
      // before the recovery request starts. Keep the response on hold and
      // require the guide to stay exposed right up to release.
      await Promise.race([recovery,page.waitForTimeout(4000)])
      assert(requested)
      assert.ok(await guide.isVisible())
      assert.equal(await page.locator('#cancelStart').isVisible(),true)
      await page.screenshot({path:out+'/'+tag+'-guide.png'})
      assert(requested)
      resume()
      await page.waitForFunction(()=>document.querySelector('#loading').hidden)
      const read=()=>page.evaluate(()=>{
        const {state,mode,backend}=JSON.parse(window.render_game_to_text())
        return {tick:Number(state.tick),mode,backend,authority:state.authority,phase:state.phase,
          countdown:state.countdown,queued:window.queued,labels:window.labels}
      })
      const report=await read()
      assert.equal(report.backend,webgpu?'WebGPU':'WebGL 2')
      assert.equal(report.authority,1)
      assert.equal(report.mode,'chase')
      assert.equal(report.phase,'countdown')
      assert(report.countdown>=4.75)
      assert(await guide.isHidden())
      assert.deepEqual(errors,[])
      assert(report.labels.some(label=>label.includes('cockpit')))
      assert(report.labels.some(label=>label.includes('crew view')))
      assert(report.labels.some(label=>label.includes('launch pad')))
      if(webgpu)assert(report.queued>0)
      await page.screenshot({path:out+'/'+tag+'-ready.png'})
      await writeFile(out+'/'+tag+'.json',JSON.stringify({result,report}))
      console.log(tag,report.tick,report.countdown,report.queued,report.labels.join(' '))
    }finally{resume();await page.close()}
  }
}finally{await browser.close()}
