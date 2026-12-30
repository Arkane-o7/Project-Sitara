// Seat-only control loop, including a recoverable underburn. Compare it
// with the actual C++ pilot using the same timed control changes.
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'
import {checkLayout} from './pilot-layout.mjs'
import {observeStation,checkCaps} from './station.mjs'

const base=process.env.BASE??'http://127.0.0.1:4185'
const dir=process.env.ART??'../artifacts/bezel-burn'
const commands=[
  'cmd 0 1 1 1 1 0','cmd 0 2 1 1 2 0','cmd 0 3 1 3 3 0','cmd 0 4 1 1 12 1',
  'advance 16000 0','cmd 16000 5 1 2 64 1','advance 17109 0','advance 17509 0',
  'cmd 17509 6 1 2 64 2','advance 20000 0','cmd 20000 7 1 5 61 1',
  'advance 61257 0','cmd 61257 8 1 5 61 2','advance 62000 0','advance 65793 0',
  'cmd 65793 9 1 5 61 3','advance 178142 0'
]
function native(lines){
  const result=execFileSync(process.env.NATIVE_PILOT??'../build/native/pilot',[],
    {input:lines.join('\n')+'\n',encoding:'utf8'})
  const replies=result.trim().split('\n').map(l=>JSON.parse(l))
  assert.equal(replies.length,lines.length)
  for(const r of replies)assert.equal(r.result,0)
  return replies.map(r=>r.state)
}
const ref=native(commands)
const short=native([...commands.slice(0,14),'cmd 62000 9 1 5 61 3']).at(-1)
const sizes={gl:[1280,720],gpu:[1440,900],touch:[360,740],phone:[393,852],mid:[1024,576],
  small:[320,568],side:[667,375],tablet:[768,1024],compact:[430,776]}
await mkdir(dir,{recursive:true})
const browser=await openBrowser()
try{
  for(const tag of process.env.ONLY?.split(',')??Object.keys(sizes)){
    const [width,height]=sizes[tag]
    const touch=width<800
    const page=await browser.newPage({viewport:{width,height},hasTouch:touch,reducedMotion:'reduce'})
    const errors=[],samples=[]
    page.setDefaultTimeout(15000)
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    await observeStation(page)
    const frame=tick=>page.evaluate(async tick=>{
      const read=()=>JSON.parse(window.render_game_to_text())
      await window.advanceTime(0)
      if(tick){
        const n=tick-Number(read().state.tick)
        if(n<0)throw Error('Unexpected overshoot')
        if(n)await window.advanceTime(n*50)
      }
      const {state:f,mode,replay,cabin,backend}=read()
      return {f,mode,replay,cabin,backend,labels:window.bank?.text}
    },tick)
    const key=async k=>{await page.keyboard.press(k);return frame()}
    const click=async el=>{await el[touch?'tap':'click']();return frame()}
    const cap=order=>page.locator('#bezel button[data-order="'+order+'"]:visible')
    const press=order=>click(cap(order))
    const shot=name=>page.screenshot({path:dir+'/'+tag+'-'+name+'.jpg',quality:90})
    const entry=async name=>{
      const s=await frame()
      const {f,backend,labels}=s
      const buttons=await page.locator('#bezel button:visible').evaluateAll(bs=>bs.map(b=>b.dataset.order))
      const cue=await page.locator('#guideReadout').textContent()
      samples.push({name,tick:f.tick,branch:f.branch,backend,buttons,labels,cue,engine:f.upper??f.insertion,
        thrust:f.thrust,perigee:f.perigee,apogee:f.apogee})
      await writeFile(dir+'/'+tag+'.json',JSON.stringify(samples,null,2))
      await shot(name)
      await checkLayout(page,name)
      await checkCaps(page,name)
      return {...s,buttons,cue}
    }
    const check=async(name,idx,order,branch=1)=>{
      const {f,mode,backend,labels,buttons,cue,cabin}=await entry(name)
      assert.equal(mode,'seat')
      assert.equal(backend,tag==='gpu'?'WebGPU':'WebGL 2')
      if(branch===1)assert.deepEqual(f,ref[idx])
      else{
        assert.equal(f.branch,branch)
        for(const field of ['tick','phase','r','v','mass','thrust','perigee','apogee','insertion'])
          assert.deepEqual(f[field],ref[idx][field],name+' '+field)
      }
      const b=f.upper??f.insertion
      if(!b){
        assert.ok(!buttons.includes('burnMode')&&!buttons.includes('serviceCut'))
        assert.ok(!labels.some(t=>/01   (C32-G|INSERT|SERVICE)/.test(t)))
        return f
      }
      assert.ok(buttons.includes('burnMode'),name+' missing manual engine switch on the seat')
      assert.equal(cabin.painted,Number(f.tick))
      assert.ok(labels.includes('01   '+(f.upper?'C32-G':f.phase==='transfer'?'INSERT':'SERVICE')))
      const speed=(Math.abs(b.deltaV)<.005?'0.00':b.deltaV.toFixed(2)).replace('-','−')
      assert.ok(labels.includes(speed)&&labels.includes(b.manual?'MANUAL':'AUTO'))
      assert.equal(await page.locator('#burnSpeed').innerText(),speed)
      const time=await page.locator('#burnClock').innerText()
      assert.ok(labels.includes(time)&&cue.includes(time)&&cue.includes(speed),cue+' '+labels)
      assert.equal(buttons.find(t=>['upperCut','serviceStart','serviceCut'].includes(t)),order)
      return f
    }
    const ready=()=>page.waitForFunction(()=>window.advanceTime&&window.render_game_to_text&&document.querySelector('#loading').hidden)
    await page.goto(base+'/flight.html?manual&probe&mute&practice=upper'+(tag==='gpu'?'':'&quality=low&backend=gl'))
    await ready()
    await page.locator('#phaseFly').waitFor()
    await click(page.locator('#phaseFly'))
    await ready()
    await key('x')
    const start=await check('upper',6,'upperCut')
    const data=await press('data')
    assert.deepEqual(data.f,start)
    assert.ok(data.labels.includes('ALT km'))
    const guide=await key('8')
    assert.ok(guide.labels.includes('01   GUIDANCE'))
    assert.deepEqual(guide.f,start)
    assert.deepEqual((await press('burn')).f,start)
    await frame(17509)
    await check('cue',7,'upperCut')
    await press('upperCut')
    await check('cut',8)
    await frame(20000)
    await check('coast',9)
    await press('burnMode')
    await check('armed',10,'serviceStart')
    await frame(61257)
    await check('light',11,'serviceStart')
    await press('serviceStart')
    await check('locked',12)
    await frame(62000)
    const raised=await check('raising',13,'serviceCut')
    assert.ok(raised.perigee>ref[12].perigee&&raised.mass<ref[12].mass)
    let branch=1,parent
    const saved=async(suffix='')=>page.evaluate(s=>localStorage.getItem('sitara.rehearsal.1'+s),suffix)
    if(tag==='gl'||tag==='touch'){
      const miss=await press('serviceCut')
      assert.deepEqual(miss.f,short)
      assert.equal(short.cause,'insertion-outside-band')
      await entry('miss')
      await key('F5')
      parent=await saved()
      assert.ok(parent)
      assert.deepEqual(native(['restore '+parent])[0],short)
      const review=await click(page.locator('#reviewTurn'))
      assert.ok(review.replay&&review.f.phase==='transfer')
      assert.equal(await cap('serviceStart').count(),0)
      await click(page.locator('#fork'))
      await click(page.getByRole('button',{name:'Fly from here',exact:true}))
      await ready()
      const retry=await frame()
      assert.equal(await saved('.parent'),parent)
      assert.equal(retry.mode,'seat','Restart a seated burn in the cockpit')
      assert.ok(retry.f.insertion.manual&&retry.f.branch===2)
      branch=2
      await frame(61257)
      await check('retry',11,'serviceStart',branch)
      await press('serviceStart')
      await check('relight',12,undefined,branch)
    }
    await frame(65793)
    await check('zero',14,'serviceCut',branch)
    await press('serviceCut')
    await check('qualify',15,undefined,branch)
    await frame(178142)
    const done=await check('orbit',16,undefined,branch)
    assert.ok(done.phase==='orbit'&&done.turns>=1)
    if(tag==='small'){
      const hand=await press('authority')
      assert.equal(hand.f.steering.mode,'hold')
      await entry('hand')
      await press('authority')
      await entry('free')
    }
    if(parent){
      await key('F5')
      assert.equal(await saved('.parent'),parent)
      assert.deepEqual(native(['restore '+await saved()])[0],done)
    }
    assert.deepEqual(errors,[])
    console.log(tag,'branch',branch,'seated cutoff, service burn and orbit',done.coastMin,done.coastMax)
    await page.close()
  }
}finally{await browser.close()}
