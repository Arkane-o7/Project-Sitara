// Exercise the ordinary insertion practice, seated and external controls,
// a manual thrust vector and a full unpowered lap. No injected flight state.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdir,writeFile} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'
import {checkLayout} from './pilot-layout.mjs'
import {observeStation,checkCaps} from './station.mjs'

const base=process.env.BASE??'http://127.0.0.1:4185'
const dir=process.env.ART??'../artifacts/verify/insertion-stick'
const sizes={gl:[1280,720],gpu:[1920,1080],mid:[1024,576],tablet:[768,1024],
  phone:[393,852],small:[320,568],side:[667,375],short:[568,320]}
const path=['prepare 12','work 60357','adopt','cmd 60357 5 1 1 12 1',
  'advance 61257 0','cmd 61257 6 1 5 61 2','cmd 61257 7 1 1 59 100','advance 61357 0',
  'cmd 61357 8 1 1 59 0','advance 62000 0','advance 65793 0','cmd 65793 9 1 5 61 3','advance 180000 0']
const ref=execFileSync(process.env.NATIVE_PILOT??'../build/native/pilot',[],{
  input:path.join('\n')+'\n',encoding:'utf8'
}).trim().split('\n').map((line,i)=>{
  const r=JSON.parse(line)
  assert.equal(r.result,0,path[i]+' '+r.message)
  return r.state
})
assert.equal(ref.at(-1).phase,'orbit')
await mkdir(dir,{recursive:true})
const browser=await openBrowser()
try{
  for(const tag of process.env.ONLY?.split(',')??Object.keys(sizes)){
    const [width,height]=sizes[tag],touch=width<800
    const errors=[],samples=[]
    const page=await browser.newPage({viewport:{width,height},hasTouch:touch,reducedMotion:'reduce'})
    page.setDefaultTimeout(12000)
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    await observeStation(page)
    const frame=tick=>page.evaluate(async tick=>{
      const read=()=>JSON.parse(window.render_game_to_text())
      await window.advanceTime(0)
      const delta=tick===undefined?0:tick-Number(read().state.tick)
      if(delta<0)throw Error('Unexpected overshoot')
      if(delta)await window.advanceTime(delta*50)
      const {state:f,mode,backend,capture}=read()
      return {f,mode,backend,capture,labels:window.bank?.text}
    },tick)
    const key=async k=>{await page.keyboard.press(k);return frame()}
    const click=async selector=>{await page.locator(selector)[touch?'tap':'click']();return frame()}
    const cap=order=>click('#bezel button[data-order="'+order+'"]:visible')
    const shot=name=>page.screenshot({path:dir+'/'+tag+'-'+name+'.jpg',quality:92})
    const ready=()=>page.waitForFunction(()=>window.render_game_to_text&&document.querySelector('#loading').hidden)
    const check=async(name,i)=>{
      const {f,mode,backend}=await frame()
      console.log(tag,name,f.tick,f.phase,mode,f.authority)
      await shot(name)
      assert.deepEqual(f,ref[i])
      if(f.insertion){
        await checkLayout(page,tag+' '+name)
        if(mode==='seat')await checkCaps(page,name)
        assert.ok(await page.locator('#authority').isVisible(),'Missing service steering')
        assert.ok(await page.locator('#stageMode').isHidden(),'Spent stages cannot be selected')
        assert.equal(await page.locator('#burnFire').isVisible(),f.insertion.manual)
        if(f.authority){
          assert.ok(await page.locator('[data-axis=w]').isEnabled())
          assert.equal(await page.locator('#pilotGuide').textContent(),(100*f.insertion.along).toFixed(1)+'%')
        }
      }
      const {tick,phase,authority,pilot,insertion,steering,thrust,perigee,apogee,mass}=f
      samples.push({name,backend,mode,tick,phase,authority,pilot,insertion,
        jets:steering.jets,kg:steering.spentKg,thrust,perigee,apogee,mass})
      await writeFile(dir+'/'+tag+'.json',JSON.stringify(samples,null,2))
      return f
    }
    try{
      await page.goto(base+'/flight.html?manual&probe&mute&practice=burn'+(tag==='gpu'?'':'&backend=gl&quality=low'))
      await ready()
      await page.locator('#phaseFly').waitFor()
      await click('#phaseFly')
      await ready()
      await check('aim',2)
      if(touch)await click('#authority')
      else await key('r')
      await check('assist',3)
      await key('x')
      await frame(61257)
      await check('coast',4)
      await cap('serviceStart')
      await check('fire',5)
      const data=await cap('data')
      assert.ok(data.labels.includes('ALT km'))
      const guide=await cap('guide')
      assert.ok(guide.labels.includes('01   GUIDANCE'))
      assert.ok(guide.labels.some(t=>t.includes('RCS')),'Need service indication on guidance')
      assert.deepEqual(guide.f,ref[5])
      const input=await page.context().newCDPSession(page)
      if(touch){
        const {x,y,width:w,height:h}=await page.locator('[data-axis=w]').boundingBox()
        await input.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x+w/2,y:y+h/2,id:1}]})
      }else await page.keyboard.down('w')
      await frame()
      await frame(61357)
      const turn=await check('pitch',7)
      assert.ok(turn.pilot.pitch<turn.pilot.actualPitch&&turn.pilot.actualPitch<-.5)
      if(touch)await input.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
      else await page.keyboard.up('w')
      await frame()
      await frame(62000)
      await check('centred',9)
      await cap('burn')
      await frame(65793)
      await check('target',10)
      await cap('serviceCut')
      await check('off',11)
      await frame(180000)
      const done=await check('orbit',12)
      assert.ok(done.turns>=1&&done.inBand)
      assert.deepEqual(errors,[])
    }catch(e){await shot('error');console.error(errors);throw e}
    finally{await page.close()}
  }
}finally{await browser.close()}
