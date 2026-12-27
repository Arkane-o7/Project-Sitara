// Follow the same command stream as tests/director.py in the real web client.
import {chromium} from 'playwright'
import {extents} from './visibility.mjs'
import {strict as assert} from 'node:assert'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
const out=process.env.ART||'../artifacts/director/web'
const base=process.env.BASE||'http://127.0.0.1:4173'
const root=process.env.UE||'../artifacts/ue'
const source=JSON.parse(await readFile(root+'/manual/frames.json','utf8'))
const browser=await chromium.launch({channel:'chrome',headless:true})
await mkdir(out,{recursive:true})
try {
  for(const [tag,quality,width,height] of [['gpu','',1280,720],['gl','&quality=low&backend=gl',1024,768],['touch','&quality=low',393,852]]){
    const mobile=tag==='touch'
    const page=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    await page.goto(base+'/flight.html?manual&probe'+quality)
    const at=(t=null)=>page.evaluate(async t=>{
      const get=()=>JSON.parse(window.render_game_to_text())
      await window.advanceTime(t===null?0:(t-Number(get().state.tick))*50)
      return get()
    },t)
    const click=async id=>{await page.locator(id)[mobile?'tap':'click']();return at()}
    const key=async k=>{await page.keyboard.press(k);return at()}
    const choose=async name=>{await page.selectOption('#camera',name);return at()}
    const shot=async n=>page.screenshot({path:out+'/'+tag+'-'+n+'.png'})
    const rows=[],bounds=[]
    for(const id of ['#begin','#primary','#primary','#primary'])await click(id)
    const first=mobile?await choose('cinematic'):await key('p')
    assert.ok(first.directed,'P must enable automatic cuts')
    for(const [index,{tick}] of source.entries()){
      const g=await at(tick)
      assert.equal(Number(g.state.tick),tick)
      assert(g.directed)
      assert.equal(await page.inputValue('#camera'),'cinematic')
      if([0,5,9,11,14,16,17,21,24,26,28,33,36,43,45,48,52].includes(index))await shot(String(index).padStart(2,'0'))
      if(g.mode==='chase'||g.mode==='director')bounds.push({tick,xy:extents(g,width/height)})
      rows.push({mode:g.mode,state:g.state})
      if(index===5){
        const manual=await key('c')
        assert(!manual.directed&&manual.mode==='chase')
        assert.deepEqual(manual.state,g.state)
        const restored=await choose('cinematic')
        assert.equal(restored.mode,g.mode)
        assert.deepEqual(restored.state,g.state)
        assert(!(await key('ArrowRight')).directed)
        await key('p')
        if(mobile)await page.touchscreen.tap(width*.51,height*.39)
        else {
          await page.mouse.move(width*.53,height*.49)
          await page.mouse.down()
          await page.mouse.move(width*.49,height*.52,{steps:4})
          await page.mouse.up()
        }
        assert(!(await at()).directed)
        assert.deepEqual((await choose('cinematic')).state,g.state)
      }
    }
    const path=out+'/'+tag+'.json'
    await writeFile(path,JSON.stringify(rows))
    execFileSync('python3',['../tests/director.py','web',path,root],{stdio:'inherit'})
    const unsafe=bounds.filter(b=>b.xy[0]>.96||b.xy[1]>.96)
    console.log(tag,'peak horizontal and vertical fill',...[0,1].map(i=>Math.max(...bounds.map(b=>b.xy[i]))))
    assert(!unsafe.length,JSON.stringify(unsafe.slice(0,5)))
    const final=await at()
    assert.equal(final.state.phase,'orbit')
    await key('F8')
    await key('Home')
    assert((await at()).directed)
    assert(!(await key('p')).directed)
    assert((await key('F8')).directed)
    assert.deepEqual((await at()).state,final.state)
    const manual=await choose('chase')
    assert(!manual.directed)
    assert.deepEqual(manual.state,final.state)
    console.log(tag,manual.backend,rows.length,'directed frames, manual override and replay restore')
    assert.deepEqual(errors,[])
    await page.close()
  }
}finally{await browser.close()}
