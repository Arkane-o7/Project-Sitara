// Measure actual camera movement relative to the surviving crew module.
// Sample before and after each release, including on the release step.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
const base=process.env.BASE||'http://127.0.0.1:4173'
const dir=process.env.ART||'../artifacts/director/manual'
await mkdir(dir,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true})
const norm=v=>Math.hypot(...v)
const sub=(a,b)=>a.map((n,i)=>n-b[i])
const angle=(a,b)=>2*Math.asin(Math.min(1,norm(sub(a,b))*.5))*180/Math.PI
try{
  const cases=[['gpu','',1280,720],['gl','&backend=gl&quality=low',1024,768],['touch','&quality=low',393,852]]
  for(const [tag,flags,width,height] of cases){
    const page=await browser.newPage({viewport:{width,height},hasTouch:tag==='touch'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    await page.goto(base+'/flight.html?manual&probe'+flags)
    const at=async tick=>page.evaluate(async tick=>{
      const state=()=>JSON.parse(window.render_game_to_text())
      await window.advanceTime((tick-Number(state().state.tick))*50)
      const {state:s,optics,mode,eye,cm}=state()
      return {tick:Number(s.tick),mode,eye,cm,optics,phase:s.phase,attached:s.attached}
    },tick)
    for(const sel of ['#begin','#primary','#primary','#primary']){
      await page.locator(sel).click()
      await at(0)
    }
    await page.selectOption('#camera','chase')
    const samples=[]
    for(const [tick,mask] of [[3920,3],[4659,64],[7240,4],[17568,8]]){
      let prior
      const span=tick===3920?6:229
      for(let offset=-2;offset<=span;offset++){
        const row=await at(tick+offset)
        assert.equal(row.tick,tick+offset)
        assert.equal(row.mode,'chase')
        if(offset===-1||offset===0)assert.equal(row.attached&mask,offset<0?mask:0)
        row.relative=sub(row.eye,row.cm)
        if(prior&&row.tick===prior.tick+1){
          row.step=norm(sub(row.relative,prior.relative))
          row.lens=Math.abs(row.optics.vertical-prior.optics.vertical)
          row.pan=angle(row.optics.forward,prior.optics.forward)
          row.roll=angle(row.optics.upward,prior.optics.upward)
        }
        if(offset===-1||offset===0||offset===120||offset===220)
          await page.screenshot({path:dir+'/'+tag+'-'+row.tick+'.png'})
        samples.push(row)
        prior=row
      }
    }
    await writeFile(dir+'/'+tag+'.json',JSON.stringify(samples))
    for(const field of ['step','lens','pan','roll']){
      const worst=samples.reduce((a,b)=>(a[field]||0)>(b[field]||0)?a:b)
      console.log(tag,field,worst[field],worst.tick)
      assert.ok(worst[field]<(field==='step'?1:.3),field+' discontinuity at '+worst.tick)
    }
    assert.deepEqual(errors,[])
    await page.close()
  }
}finally{await browser.close()}
