import assert from 'node:assert/strict'
import {openBrowser} from './browser.mjs'
import {mkdir,writeFile} from 'node:fs/promises'

const dir=process.env.ART??'../artifacts/fitting'
const base=process.env.BASE??'http://127.0.0.1:4173'
await mkdir(dir,{recursive:true})
const browser=await openBrowser()
try{
  for(const [name,q] of [['gpu',''],['gl','&quality=low&backend=gl']]){
    if(process.env.ONLY&&process.env.ONLY!==name)continue
    const page=await browser.newPage({viewport:{width:1280,height:900}})
    const errors=[],states=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
    async function advance(ms=0){
      return page.evaluate(async ms=>{await window.advanceTime(ms);return JSON.parse(window.render_game_to_text())},ms)
    }
    async function press(key){
      await page.keyboard.press(key)
      return advance()
    }
    async function shot(label){
      const f=await advance()
      states.push({label,eye:f.eye,lens:f.fitting.lens,tick:f.state.tick,crew:f.state.crew,
                   prep:f.state.prep,backend:f.backend,view:f.fitting})
      await page.screenshot({path:dir+'/'+name+'-'+label+'.png'})
    }
    await page.goto(base+'/flight.html?manual=1&probe=1'+q)
    await page.click('#begin',{timeout:18000})
    await advance()
    await press('a')
    await press('u')
    await shot('liner')
    await press('d')
    await advance(10100)
    await shot('blind')
    await advance(10200)
    await shot('hands')
    await advance(2650)
    await shot('rings')
    await advance(29300)
    await shot('fill')
    await press('c')
    await shot('dial')
    await press('c')
    await shot('side')
    await press('c')
    await shot('whole')
    await press('c')
    await press('q')
    await shot('second')
    await press('q')
    await shot('third')
    const complete=await advance(61000)
    assert(complete.state.prep.ready)
    assert(complete.state.prep.crew.every(s=>s.step==='portable'&&s.visor<-1.2))
    await shot('raised')
    assert.deepEqual(errors,[])
    await writeFile(dir+'/'+name+'.json',JSON.stringify(states))
    console.log(name,states.length,'fitting and calibration frames')
    await page.close()
  }
} finally {await browser.close()}
