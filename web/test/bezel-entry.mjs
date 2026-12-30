// Fly the final approach using the switches below the crew display.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'
import {checkLayout} from './pilot-layout.mjs'
import {observeStation,checkCaps} from './station.mjs'

const base=process.env.BASE??'http://127.0.0.1:4185'
const dir=process.env.ART??'../artifacts/bezel-entry'
const save=process.env.SMOKE!=='1'
const sizes={gl:[1280,720],gpu:[1440,900],phone:[393,852],small:[320,568],
  mid:[820,580],side:[667,375],short:[568,320],wide:[844,390],tablet:[768,1024]}
if(save)await mkdir(dir,{recursive:true})
const browser=await openBrowser()
try{
  for(const tag of process.env.ONLY?.split(',')??Object.keys(sizes)){
    const [width,height]=sizes[tag],touch=width<900
    const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,reducedMotion:'reduce'})
    const errors=[],rows=[]
    page.setDefaultTimeout(60000)
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    await observeStation(page)
    const frame=(ms=0)=>page.evaluate(async ms=>{
      await window.advanceTime(ms)
      const {state:f,mode,cabin,landing,backend}=JSON.parse(window.render_game_to_text())
      const caps=[...document.querySelectorAll('#bezel button')].filter(b=>b.offsetWidth).map(b=>b.dataset.order)
      return {f,mode,cabin,landing,backend,caps,labels:window.bank?.text,aria:document.querySelector('#guideReadout').textContent}
    },ms)
    const key=async k=>{await page.keyboard.press(k);return frame()}
    const click=async el=>{await el[touch?'tap':'click']({timeout:3500});return frame()}
    const cap=key=>page.locator('#bezel button[data-order="'+key+'"]:visible')
    const seat=async(name,row)=>{
      const {f,landing,labels,caps,aria}=row,e=f.entry
      const expected=(d,n=0)=>Math.abs(d).toFixed(n)
      const angle=(d,n=0)=>(+expected(d,n)?d>0?'L ':'R ':'')+expected(d,n)+'°'
      assert.ok(landing?.hold)
      const miss=p=>'≈'+Math.round(p.miss/1000)+' km'
      const values=[(f.altitude/1000).toFixed(1)+' km',(f.proper/9.80665).toFixed(2)+' g',
        Math.round(e.heatWm2/1000)+' kW/m²','SHIELD '+Math.round(e.remaining*100)+'%',
        angle(e.bankDeg,1),miss(landing.hold)]
      if(e.canBank)values.push(angle(e.bankDemandDeg))
      if(e.canBank&&e.bankDemandDeg)values.push('LEVEL',miss(landing.level))
      const index=labels.findIndex(t=>t.startsWith('0'+f.crew+'  '))
      const end=labels.findIndex((t,n)=>n>index&&/^0\d +/.test(t))
      assert.ok(index>=0)
      const readout=labels.slice(index,end<0?undefined:end)
      for(const v of values)assert.ok(readout.includes(v),name+' missing '+v+' in '+readout)
      assert.ok(aria.includes(miss(landing.hold)))
      assert.equal(landing.goalDeg,e.bankDemandDeg)
      assert.equal(landing.branch,f.branch)
      assert.equal(landing.events,f.events)
      assert.ok(Number(f.tick)-Number(landing.tick)>=0&&Number(f.tick)-Number(landing.tick)<40)
      assert.deepEqual(caps,e.canBank?['bankLeft','bankLevel','data','bankRight']:['data'])
      await checkCaps(page,tag+' '+name)
      await checkLayout(page,tag+' '+name)
      const issues=await page.evaluate(()=>{
        const errors=[]
        const box=e=>e.getBoundingClientRect()
        const cabin=box(document.querySelector('#cabin'))
        for(const el of document.querySelectorAll('#rateNote,#showRadio,#procedure,#bezel button')){
          const b=box(el)
          if(!b.height||!b.width)continue
          if(Math.min(cabin.right,b.right)-Math.max(cabin.left,b.left)>.5&&
             Math.min(cabin.bottom,b.bottom)-Math.max(cabin.top,b.top)>.5)
            errors.push('Seat covers '+(el.id||el.dataset.order))
        }
        for(const node of document.querySelectorAll('#cabin button,#bezel button')){
          const b=box(node)
          if(!b.width)continue
          if(b.width<44||b.height<44||!node.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)))
            errors.push((node.id||node.dataset.order)+' inaccessible')
        }
        return errors
      })
      assert.deepEqual(issues,[],tag+' '+name+' '+issues.join(', '))
    }
    const shot=async(name,ms=0)=>{
      const row=await frame(ms)
      rows.push({name,...row})
      const {f,mode,caps,labels}=row
      console.log(tag,name,mode,f.tick,f.phase,f.entry.bankDemandDeg,f.entry.bankDeg,caps,labels?.slice(0,4))
      if(save){
        await writeFile(dir+'/'+tag+'.json',JSON.stringify(rows))
        await page.screenshot({path:dir+'/'+tag+'-'+name+'.png'})
      }
      assert.deepEqual(errors,[])
      return row
    }
    try{
      await page.goto(base+'/flight.html?manual&mute&probe'+(tag==='gpu'?'':'&backend=gl&quality=low'))
      await page.waitForFunction(()=>window.render_game_to_text&&document.querySelector('#loading').hidden)
      await key('p')
      await page.locator('#phasePicker').waitFor()
      await key('2')
      await page.keyboard.press('Enter')
      await page.waitForFunction(()=>!document.querySelector('#phasePicker').open&&document.querySelector('#loading').hidden)
      await key('x')
      const start=await shot('interface')
      assert.equal(start.f.phase,'entry')
      assert.ok(start.f.entry.canBank)
      assert.equal(start.mode,'seat')
      assert.ok(start.labels[0].includes('ENTRY'))
      assert.ok(start.caps.includes('bankLeft'))
      await seat('interface',start)
      assert.ok(await cap('bankLevel').isDisabled())
      const second=await key('Shift+q')
      assert.ok(second.f.crew===2&&second.caps.includes('entry'))
      const other=await click(cap('entry'))
      assert.deepEqual(other.f,second.f)
      await seat('seat 2',other)
      assert.equal((await key('Shift+q')).f.crew,3)
      assert.equal((await key('Shift+q')).f.crew,1)
      const data=await click(cap('data'))
      assert.ok(data.labels.includes('ECI m/s')&&data.caps.includes('entry'))
      const back=await key('8')
      assert.deepEqual(back.f,data.f)
      await seat('seat 1',back)
      const dir=tag==='side'||tag==='mid'?-1:1
      const turn=()=>click(cap(dir===1?'bankLeft':'bankRight'))
      for(let n=1;n<=3;n++){
        const step=await turn()
        assert.ok(Math.abs(step.f.entry.bankDemandDeg-dir*15*n)<1e-8)
        assert.deepEqual(step.f.q,start.f.q)
        assert.equal(step.f.requested,1)
      }
      const order=await frame()
      await seat('order',order)
      assert.ok(order.landing.hold.miss>order.f.home.window.radius&&order.landing.level.miss<order.f.home.window.radius)
      assert.equal(order.f.entry.bankDeg,start.f.entry.bankDeg)
      const off=await key('x')
      assert.equal(off.caps.length,0)
      assert.ok(await page.locator('#bankLevel').isVisible())
      assert.deepEqual((await key('x')).f,order.f)
      const blackout=await shot('blackout',150000)
      await seat('blackout',blackout)
      assert.ok(blackout.f.entry.blackout&&Math.abs(blackout.f.entry.bankDeg-dir*45)<.6)
      assert.match(blackout.labels[0],/BLACKOUT/)
      await key('F2')
      await page.locator('#photoMode').waitFor()
      assert.equal((await frame()).caps.length,0)
      await key('Escape')
      assert.deepEqual((await frame()).f,blackout.f)
      const paused=await key('Space')
      assert.ok(paused.f.paused&&!paused.caps.length)
      assert.deepEqual((await key('r')).f,paused.f)
      await key('Space')
      const level=await click(cap('bankLevel'))
      assert.equal(level.f.entry.bankDemandDeg,0)
      assert.deepEqual(level.f.q,blackout.f.q)
      assert.deepEqual(level.landing.hold,blackout.landing.level)
      await seat('level',level)
      const heat=await frame(95000)
      await seat('hot',heat)
      assert.ok(Math.abs(heat.f.entry.bankDeg)<.6)
      if(!touch){
        const before=await frame(205000)
        assert.ok(before.f.altitude>35000&&before.f.entry.canBank)
        const closed=await shot('closed',25000)
        assert.ok(closed.f.altitude<35000)
        assert.ok(!closed.f.entry.canBank&&closed.f.entry.active)
        await seat('closed',closed)
        assert.deepEqual((await key('q')).f,closed.f)
        const water=await frame(525000)
        assert.equal(water.f.phase,'afloat')
        assert.ok(!water.caps.length&&!water.landing)
        assert.ok(water.f.sea.strike.miss<water.f.home.window.radius)
        console.log(tag,'splash',water.f.sea.strike.miss,water.f.entry.maxG)
      }
      assert.deepEqual(errors,[])
    }finally{await page.close()}
  }
}finally{await browser.close()}
