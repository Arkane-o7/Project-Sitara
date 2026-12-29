// Start from the phase chooser. Send pilot commands through ordinary UI.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {envelope} from './capsule-envelope.mjs'
import {openBrowser} from './browser.mjs'
const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/verify/entry-pilot'
await mkdir(out,{recursive:true})
const browser=await openBrowser()
try{
  for(const [tag,width,height] of [['gl',1280,720],['gpu',1440,900],['mid',820,580],['phone',393,852],['small',320,568],['side',667,375],['short',568,320]]){
    if(process.env.ONLY&&!process.env.ONLY.split(',').includes(tag))continue
    const touch=width<800,errors=[],rows=[]
    const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,reducedMotion:'reduce'})
    page.setDefaultTimeout(90000)
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    const frame=(ms=0)=>page.evaluate(async t=>{
      await window.advanceTime(t)
      return JSON.parse(window.render_game_to_text()).state
    },ms)
    const node=id=>page.locator('#'+id)
    const key=async k=>{await page.keyboard.press(k);return frame()}
    const tap=async id=>{await node(id)[touch?'tap':'click']({timeout:5000});return frame()}
    const shot=async name=>{
      const s=await frame()
      console.log(tag,name,s.tick,s.phase,s.rate,s.entry.bankDemandDeg,s.entry.bankDeg,s.entry.heatWm2.toFixed(0),s.proper.toFixed(2))
      rows.push({name,s})
      await writeFile(out+'/'+tag+'.json',JSON.stringify(rows))
      await page.screenshot({path:out+'/'+tag+'-'+name+'.png'})
      assert.deepEqual(errors,[])
      if(s.phase==='entry'){
        const layout=await page.evaluate(()=>{
          const issues=[]
          const elements=[...document.querySelectorAll(
            '#hud header :is(#menu,#showSystems,#showRadio,#captureOpen,#met,#rate,#pause),#instruments,#procedure,#hud>#caption,#cue,#rateNote,#camera,#log,#inspect,#missionControl')]
            .filter(el=>el.offsetWidth&&el.offsetHeight&&el.getClientRects().length)
          for(const [i,a] of elements.entries()){
            const r=a.getBoundingClientRect()
            if(r.left<-.1||r.top<-.1||r.right>innerWidth+.1||r.bottom>innerHeight+.1)issues.push(a.id+' clipped')
            for(const b of elements.slice(i+1)){
              const z=b.getBoundingClientRect(),x=Math.min(r.right,z.right)-Math.max(r.left,z.left),y=Math.min(r.bottom,z.bottom)-Math.max(r.top,z.top)
              if(x>.5&&y>.5)issues.push(a.id+' and '+b.id+' overlap '+Math.round(x)+'×'+Math.round(y))
            }
          }
          const zone=document.querySelector('#bankCompactZone').getBoundingClientRect()
          const task=new Range()
          task.selectNodeContents(document.querySelector('#task'))
          if(zone.width&&task.getBoundingClientRect().right>zone.left-2)issues.push('entry heading overlaps zone')
          for(const el of document.querySelectorAll('#procedure button,#channels dt,#channels dd,#bankOutcomes')){
            const r=el.getBoundingClientRect()
            if(!r.width||!r.height)continue
            if(el.scrollWidth>el.clientWidth+1)issues.push((el.id||el.innerText)+' overflow')
            if(el.tagName==='BUTTON'){
              if(r.width<44||r.height<44)issues.push(el.id+' small')
              if(!el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)))issues.push(el.id+' covered')
            }
          }
          return issues
        })
        assert.deepEqual(layout,[],tag+' '+name+' '+layout)
        const projection=await page.evaluate(()=>{
          const rect=id=>document.getElementById(id).getBoundingClientRect()
          return {frame:JSON.parse(window.render_game_to_text()),a:rect('instruments'),b:rect('procedure'),caption:rect('caption')}
        })
        const [x0,x1,y0,y1]=envelope(projection.frame,width,height)
        const {a,b,caption}=projection
        const clearance=width<height?[x0,width-x1,y0-a.bottom,b.top-y1]:[x0-a.right,b.left-x1,y0,height-y1]
        if(caption.width)clearance.push(Math.max(caption.left-x1,x0-caption.right,caption.top-y1,y0-caption.bottom))
        assert.ok(Math.min(...clearance)>=4,tag+' '+name+' envelope '+clearance)
        const p=projection.frame.landing
        assert.ok(p&&p.hold,'Missing estimate for holding the current bank')
        assert.equal(p.tick,s.tick)
        assert.equal(p.goalDeg,s.entry.bankDemandDeg)
        assert.equal(p.bankDeg,s.entry.bankDeg)
        const w=s.home.window
        const centre=pt=>{
          const a=pt.latitude*Math.PI/180,b=pt.longitude*Math.PI/180
          return [Math.cos(b)*Math.cos(a),Math.sin(b)*Math.cos(a),Math.sin(a)]
        }
        const goal=centre({latitude:w.targetLat,longitude:w.targetLon})
        const miss=pt=>{
          const dot=centre(pt).reduce((sum,n,i)=>sum+n*goal[i],0)
          return 6378136.6*Math.acos(Math.min(1,dot))
        }
        const summary=await node('bankForecast').innerText()
        for(const [k,v] of [['hold',p.hold],['level',p.level]]){
          if(k==='level'&&!s.entry.canBank){assert.equal(v,null);continue}
          assert.ok(v&&Math.abs(v.miss-miss(v))<.001)
          assert.ok(summary.includes(String(Math.round(v.miss/1000))),k+' '+summary)
        }
        const label=p.hold.miss>w.radius?'outside':'inside'
        assert.equal(await node('bankForecast').getAttribute('data-zone'),label)
        if(name==='order'){
          assert.ok(p.hold.miss>w.radius&&p.level.miss<w.radius)
          assert.equal(label,'outside')
        }
        if(name==='level')assert.deepEqual(p.hold,p.level)
        if(['gl','gpu'].includes(tag)){
          const cursor=await node('bankImpact').evaluate(e=>[+e.getAttribute('cx'),+e.getAttribute('cy')])
          const ring=Number(await node('bankZone').getAttribute('r'))
          assert.ok(ring>0&&Math.abs(Math.hypot(...cursor)/ring-p.hold.miss/w.radius)<1e-6)
          assert.ok(await node('bankPlot').isVisible())
          if(name==='order')assert.ok(cursor[0]<0&&cursor[1]<0)
        }
        const values=await node('channels').locator('dd').allTextContents()
        const numbers=values.map(v=>parseFloat(v.replaceAll(',','')))
        for(const [i,x,eps] of [[0,s.altitude/1000,.0051],[1,Math.hypot(...s.relative),.51],
          [2,s.vertical,.51],[3,s.proper/9.80665,.0051],[4,s.entry.heatWm2/1000,.051],[5,s.entry.remaining*100,.051]])
          assert.ok(Math.abs(x-numbers[i])<eps,JSON.stringify({i,x,values}))
        const arrow=await node('bankPointer').getAttribute('transform')
        assert.equal(arrow,'rotate('+(-s.entry.bankDeg)+')')
        assert.equal(await node('bankGoal').getAttribute('transform'),'rotate('+(-s.entry.bankDemandDeg)+')')
        assert.equal(await node('bankActions').isVisible(),s.entry.canBank)
      }
      return s
    }
    try{
      await page.goto(base+'/flight.html?manual&probe&mute'+(tag==='gpu'?'':'&backend=gl&quality=low'))
      await page.waitForFunction(()=>window.render_game_to_text&&document.querySelector('#loading').hidden)
      await (touch?tap('chooseStart'):key('p'))
      await node('phasePicker').waitFor()
      if(touch)await page.locator('#phaseList button').nth(1).tap()
      else await key('2')
      assert.match(await node('phaseName').innerText(),/Atmospheric entry/)
      if(touch)await node('phaseFly').tap()
      else await page.keyboard.press('Enter')
      await page.waitForFunction(()=>!document.querySelector('#phasePicker').open&&document.querySelector('#loading').hidden)
      const start=await shot('interface')
      assert.equal(start.phase,'entry')
      assert.ok(start.entry.canBank)
      assert.ok(await node('entryBank').isVisible(),'Pilot needs direct bank control in the live view')
      const sign=['gpu','small','side'].includes(tag)?-1:1
      const turn=()=>touch?tap(sign>0?'bankLeft':'bankRight'):key(sign>0?'q':'e')
      const level=()=>touch?tap('bankLevel'):key('r')
      const first=await turn()
      assert.equal(first.requested,1)
      assert.ok(Math.abs(first.entry.bankDemandDeg-sign*15)<1e-10)
      assert.equal(first.entry.bankDeg,start.entry.bankDeg)
      assert.deepEqual(first.q,start.q)
      await turn()
      await turn()
      const order=await shot('order')
      assert.ok(Math.abs(order.entry.bankDemandDeg-sign*45)<1e-10)
      assert.deepEqual(order.q,start.q)
      await frame(150000)
      const roll=await shot('blackout')
      assert.ok(roll.entry.blackout)
      assert.ok(Math.abs(roll.entry.bankDeg-sign*45)<.6)
      // Left is the cross product of the radial direction and air velocity.
      const r=roll.r,v=roll.relative,e=roll.entry
      const left=[[1,2],[2,0],[0,1]].map(([i,j])=>r[i]*v[j]-r[j]*v[i])
      const ratio=left.reduce((a,n,i)=>a+n*e.force[i],0)/Math.hypot(...left)/e.lift
      assert.ok(Math.abs(ratio-sign*Math.SQRT1_2)<.02)
      await (touch?tap('captureOpen'):key('F2'))
      await node('photoMode').waitFor()
      assert.ok(!await node('bankLeft').isVisible())
      await (touch?tap('photoBack'):key('Escape'))
      assert.deepEqual(await frame(),roll)
      await frame(100000)
      await shot('hot')
      if(['gl','gpu'].includes(tag)){
        await frame(200000)
        const locked=await shot('closed')
        assert.ok(locked.entry.active&&!locked.entry.canBank)
        const copy=await key('q')
        assert.deepEqual(copy,locked)
        await frame(550000)
        const water=await shot('water')
        assert.equal(water.phase,'afloat')
        assert.ok(water.sea.strike&&water.entry.maxG>3.5&&water.entry.maxG<3.7)
        assert.ok(!await node('entryBank').isVisible())
      }else{
        await (touch?tap('pause'):key('Space'))
        assert.ok((await frame()).paused&&await node('bankLeft').isDisabled())
        await (touch?tap('pause'):key('Space'))
        await level()
        const reset=await shot('level')
        assert.equal(reset.entry.bankDemandDeg,0)
        assert.ok(Math.abs(reset.entry.bankDeg)>40)
        await frame(95000)
        assert.ok(Math.abs((await frame()).entry.bankDeg)<.6)
      }
    }finally{await page.close()}
  }
}finally{await browser.close()}
