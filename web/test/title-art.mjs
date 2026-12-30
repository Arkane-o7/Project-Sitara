import {openBrowser} from './browser.mjs'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const dir=process.env.ART,base=process.env.BASE??'http://127.0.0.1:4526'
const browser=await openBrowser()
await mkdir(dir)
try{
  for(const backend of (process.env.ONLY??'gpu,gl').split(',')){
    const high=backend==='gpu'
    const page=await browser.newPage({viewport:high?{width:1920,height:1080}:{width:1280,height:720}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error'||/shader error|validation error/i.test(m.text()))errors.push(m.text().slice(0,165))})
    const drive=ms=>page.evaluate(async ms=>{
      await window.advanceTime(ms)
      const report=JSON.parse(window.render_game_to_text())
      return {state:report.state?.tick??report.tick,art:report.opening?.art??report.art}
    },ms)
    for(const name of ['flight','signal']){
      await page.goto(base+'/'+name+'.html?manual&probe&mute&quality='+(high?'high':'low')+'&backend='+backend)
      await page.waitForFunction(()=>window.render_game_to_text&&document.querySelector('#loading').hidden,null,{timeout:65000})
      const shot=label=>page.screenshot({path:dir+'/'+backend+'-'+name+'-'+label+'.jpg',quality:96,animations:'disabled'})
      const f=await drive(0)
      await shot('open')
      assert.equal(f.art?.crew?.length,3)
      assert.ok(f.art.triangles[0]>(high?95000:33000),'insufficient foreground detail')
      assert.ok(f.art.triangles[1]>30000&&f.art.triangles[2]>30000,'supporting suits')
      assert.equal(f.art.shadows,high)
      const start=performance.now()
      for(let n=0;n<24;n++){
        const s=await drive(500)
        if(n%6===0)await shot('pose-'+n)
        assert.deepEqual(s.state,f.state)
      }
      console.log(backend,name,f.art.triangles,((performance.now()-start)/24).toFixed(2),'ms/step incl. screenshots')
      assert.deepEqual(errors,[])
    }
    await page.close()
  }
}finally{await browser.close()}
