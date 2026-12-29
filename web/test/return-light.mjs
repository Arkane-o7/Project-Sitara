// Repeat the same physical views before and after a lighting change.
// Images come from the browser surface with the live HUD switched off.
import {openBrowser} from './browser.mjs'
import {envelope} from './capsule-envelope.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/verify/return-light'
await mkdir(out,{recursive:true})
const browser=await openBrowser()
const width=1024,height=576
const samples=[
  [2,{interface:5088110,heat:5093139,cool:5099270,rig:5104900,splash:5105030,float:5108110}],
  [6,{day:246287}],
]
const originals=new Map()
try{
  for(const tag of ['gl','gpu']){
    if(process.env.ONLY&&!process.env.ONLY.split(',').includes(tag))continue
    const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'})
    page.setDefaultTimeout(60000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    const advance=n=>page.evaluate(async n=>{
      await window.advanceTime(n*50)
      return JSON.parse(window.render_game_to_text())
    },n)
    const rows={}
    for(const [phase,frames] of samples){
      await page.goto(base+'/flight.html?manual&probe&mute'+(tag==='gl'?'&quality=low&backend=gl':'&quality=high'))
      for(const id of ['#chooseStart','#phaseList button:nth-child('+phase+')','#phaseFly'])await page.locator(id).click()
      await page.locator('#loading').waitFor({state:'hidden'})
      if(await page.locator('#returnPanel').isVisible())await page.keyboard.press('n')
      if(phase===2)for(let i=0;i<3;i++)await page.keyboard.press('q')
      await page.keyboard.press('u')
      let view=await advance(0)
      assert.equal(await page.locator('#hud').isVisible(),false)
      assert.equal(view.backend,tag==='gl'?'WebGL 2':'WebGPU')
      for(const [label,t] of Object.entries(frames)){
        view=await advance(t-Number(view.state.tick))
        const {state:s,eye,optics,mode,lighting}=view
        assert.equal(Number(s.tick),t)
        assert.equal(mode,'chase')
        assert.ok(s.moon?.length===3&&s.moonLit>0&&s.moonLit<=1)
        if(phase===2)assert.equal(s.sunlit,false)
        else assert.equal(s.sunlit,true)
        if(label==='splash')assert.equal(s.sea.touch,'5105022')
        if(originals.has(label))assert.deepEqual(originals.get(label),s)
        else originals.set(label,s)
        const path=out+'/'+tag+'-'+label
        const box=envelope(view,width,height)
        rows[label]={box,eye,optics,lighting,state:s}
        const image=await page.screenshot({path:path+'.png'})
        if(['interface','float','day'].includes(label)){
          const frozen=await advance(0)
          assert.deepEqual(frozen.state,s)
          assert.deepEqual(frozen.optics,optics)
          assert.deepEqual(frozen.lighting,lighting)
          assert.ok(image.equals(await page.screenshot()),label+' changed at a held tick')
        }
        console.log(tag,label,t,Math.round(s.altitude),s.moonLit.toFixed(4),lighting.exposure.toFixed(2))
        assert.deepEqual(errors,[])
      }
    }
    await writeFile(out+'/'+tag+'.json',JSON.stringify(rows,null,1))
    await page.close()
  }
}finally{await browser.close()}
