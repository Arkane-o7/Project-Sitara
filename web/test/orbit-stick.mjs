// An orbital turn through the actual phase picker, keyboard and touch.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {checkLayout} from './pilot-layout.mjs'
import {openBrowser} from './browser.mjs'
const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/verify/orbit-stick'
await mkdir(out,{recursive:true})
const rates=q=>Math.hypot(...q)*180/Math.PI
const angle=(a,b)=>Math.acos(Math.min(1,Math.abs(a.reduce((v,n,i)=>v+n*b[i],0))))*360/Math.PI
const browser=await openBrowser()
try{
  for(const [tag,w,h] of [['gl',1280,720],['gpu',1440,900],['mid',820,580],['phone',393,852],['small',320,568],['side',667,375],['short',568,320]]){
    if(process.env.ONLY&&!process.env.ONLY.split(',').includes(tag))continue
    const touch=w<=800,errors=[],rows=[]
    const page=await browser.newPage({viewport:{width:w,height:h},hasTouch:touch,isMobile:touch,reducedMotion:'reduce'})
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    page.setDefaultTimeout(13000)
    const frame=(ms=0)=>page.evaluate(async n=>{
      await window.advanceTime(n)
      return JSON.parse(window.render_game_to_text()).state
    },ms)
    const key=async k=>{await page.keyboard.press(k);return frame()}
    const node=id=>page.locator('#'+id)
    const tap=async id=>{await node(id)[touch?'tap':'click']();return frame()}
    const shot=async name=>{
      const s=await frame(),a=s.steering
      console.log(tag,name,s.tick,s.rate,a.mode,a.stick,rates(s.omega).toFixed(3),a.jets,a.spentKg.toFixed(4))
      rows.push({name,s})
      await writeFile(out+'/'+tag+'.json',JSON.stringify(rows))
      await page.screenshot({path:out+'/'+tag+'-'+name+'.png'})
      await checkLayout(page,tag+' '+name)
      const bounds=await page.evaluate(()=>{
        const wing=JSON.parse(window.render_game_to_text()).wings
        const left=Math.min(...wing.map(w=>w.min[0]))*.5+.5
        const right=Math.max(...wing.map(w=>w.max[0]))*.5+.5
        const top=.5-Math.max(...wing.map(w=>w.max[1]))*.5
        const bottom=.5-Math.min(...wing.map(w=>w.min[1]))*.5
        const r={left:left*innerWidth,right:right*innerWidth,top:top*innerHeight,bottom:bottom*innerHeight}
        const overlaps=['procedure','launchReadings','caption','cue','rateNote'].filter(id=>{
          const b=document.getElementById(id).getBoundingClientRect()
          return b.width&&b.height&&r.bottom>b.top&&r.top<b.bottom&&r.left<b.right&&r.right>b.left
        })
        return {r,overlaps,size:wing.length}
      })
      assert.equal(bounds.size,12)
      assert.deepEqual(bounds.overlaps,[],JSON.stringify(bounds))
      assert.ok(bounds.r.left>=0&&bounds.r.right<=w&&bounds.r.top>=0&&bounds.r.bottom<=h)
      if(a.mode==='hold'){
        assert.equal(await node('slewError').textContent(),a.errorDeg.toFixed(2)+'°')
        assert.equal(await node('slewRate').textContent(),rates(s.omega).toFixed(2)+'°/s')
        assert.equal(await node('slewUsed').textContent(),a.spentKg.toFixed(3)+' kg')
        assert.equal(await node('slewJets').textContent(),String(a.jets))
      }
      assert.deepEqual(errors,[])
      return s
    }
    try{
      await page.goto(base+'/flight.html?manual&probe&mute'+(tag==='gpu'?'':'&backend=gl&quality=low'))
      await page.waitForFunction(()=>window.render_game_to_text&&document.querySelector('#loading').hidden)
      await (touch?tap('chooseStart'):key('p'))
      await node('phasePicker').waitFor()
      assert.match(await node('phaseName').innerText(),/First orbit/)
      if(touch)await node('phaseFly').tap()
      else await page.keyboard.press('Enter')
      await page.waitForFunction(()=>!document.querySelector('#phasePicker').open&&document.querySelector('#loading').hidden)
      const start=await shot('ready')
      assert.equal(start.phase,'orbit')
      assert.equal(start.steering.mode,'drift')
      assert.ok(await node('authority').isVisible(),'Enable hand flying in orbit')
      await (touch?tap('authority'):key('r'))
      const hold=await shot('hold')
      assert.equal(hold.steering.mode,'hold')
      assert.equal(hold.rate,1)
      assert.ok(await node('planOrbit').isVisible(),'Keep the burn planner reachable during Hold')
      assert.deepEqual(hold.q,start.q)
      assert.ok(await node('navFrame').isVisible())
      const cdp=touch?await page.context().newCDPSession(page):null
      const press=async k=>{
        if(!cdp)return page.keyboard.down(k)
        const b=await page.locator('[data-axis="'+k+'"]').boundingBox()
        await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:b.x+b.width/2,y:b.y+b.height/2}]})
      }
      const release=k=>cdp?cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]}):page.keyboard.up(k)
      await press('w')
      assert.deepEqual((await frame()).steering.stick,[1,0,0])
      // Resolve pulses on the simulation clock, even when the renderer
      // would normally skip intermediate ticks during fast play.
      let elapsed=0,lit=false,dark=false
      while(elapsed<4000&&!(lit&&dark)){
        const f=await frame(50)
        elapsed+=50
        const fx=await page.evaluate(()=>JSON.parse(window.render_game_to_text()).plume)
        assert.equal(fx.attitude,10*f.steering.jets,'Two layers at each of five pulse stations')
        assert.equal(fx.counts[4],0,'Steering uses no main engine flame')
        assert.equal(f.steering.jets>0,f.steering.flow>0)
        assert.equal(f.parts[4].flow,f.steering.flow)
        if(!lit&&f.steering.jets){
          lit=true
          const pulse=await shot('pulse')
          assert.deepEqual(pulse,f)
        }else if(lit&&!f.steering.jets)dark=true
      }
      assert.ok(lit&&dark,'Expected both steering impulse and unlit coast')
      await frame(4000-elapsed)
      const moving=await shot('moving')
      assert.ok(Math.abs(angle(moving.steering.target,start.q)-6)<.0001)
      assert.ok(angle(moving.q,start.q)>2&&angle(moving.q,start.q)<5)
      assert.ok(moving.steering.spentKg>0)
      await release('w')
      const released=await frame()
      assert.deepEqual(released.steering.stick,[0,0,0])
      assert.deepEqual(released.q,moving.q)
      await frame(20000)
      const locked=await shot('locked')
      assert.ok(locked.steering.locked&&locked.steering.errorDeg<.5)
      assert.ok(locked.steering.spentKg>moving.steering.spentKg)
      await key('F2')
      assert.ok(await node('piloting').isHidden())
      await key('Escape')
      assert.deepEqual(await frame(),locked)
      assert.ok(await node('authority').isVisible(),'Restore controls before the next tick')
      await (touch?tap('authority'):key('r'))
      const drift=await shot('coast')
      assert.equal(drift.steering.mode,'drift')
      assert.ok(await node('stickKeys').isHidden())
      // A mode hand-off moves the same spacecraft. The rear marker must
      // report motion behind the module, never a second forward target.
      await (touch?tap('guideOpen'):key('g'))
      const reverse=page.locator('#guideOptions button').filter({hasText:'Retrograde'})
      await reverse[touch?'tap':'click']()
      const request=await frame()
      assert.equal(request.steering.mode,'retro')
      assert.deepEqual(request.q,drift.q)
      await (touch?tap('guideCamera'):key('z'))
      await (touch?tap('guideBack'):key('g'))
      await frame(180000)
      const retro=await shot('retro')
      assert.ok(retro.steering.locked)
      assert.ok(!retro.firing&&retro.steering.spentKg>drift.steering.spentKg)
      assert.equal(await node('navPath').textContent(),'Aft')
      assert.equal(await node('navMarker').getAttribute('stroke-dasharray'),'4 5')
      assert.ok(Number(await node('navOffset').textContent())>170)
      assert.ok(await node('returnOpen').isVisible())
    }finally{await page.close()}
  }
}finally{await browser.close()}
