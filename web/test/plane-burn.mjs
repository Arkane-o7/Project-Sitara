import {openBrowser} from './browser.mjs'
import {checkLayout} from './pilot-layout.mjs'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'

const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/verify/plane-burn'
const cases=[['gl',1280,720],['gpu',1440,900],['mid',820,580],['phone',393,852],
  ['small',320,568],['side',667,375],['short',568,320]]
const only=process.env.ONLY?.split(',')
if(only)assert.ok(only.length&&only.every(choice=>cases.some(([tag])=>tag===choice)))
const angle=r=>(r*180/Math.PI).toFixed(3)

// Decode each point independently. Project the two positions sampled
// at the same elapsed time onto the proposed ignition plane's pole.
async function checkPlot(page,f,p,coast){
  const plot=await page.evaluate(()=>({
    hi:parseFloat(document.querySelector('#arcUpper').textContent),
    lo:parseFloat(document.querySelector('#arcLower').textContent),
    lines:['#arcPassive','#arcProfile'].map(id=>document.querySelector(id).getAttribute('d'))
  }))
  const [x,y,z]=f.r,[a,b,c]=f.v
  const h=[y*c-z*b,z*a-x*c,x*b-y*a]
  const sample=(path,t)=>{
    let j=7
    while(j+7<path.length&&path[j]<t)j+=7
    const u=(t-path[j-7])/(path[j]-path[j-7])
    return [1,2,3].map(i=>path[j-7+i]*(1-u)+path[j+i]*u)
  }
  assert.equal(plot.lo,-plot.hi)
  const start=Math.abs(p.seconds),stop=Math.min(p.path.at(-7),coast.path.at(-7))
  let peak=0
  for(const [index,line] of plot.lines.entries()){
    const values=[...line.matchAll(/[ML]([\d.]+) ([\d.]+)/g)]
    assert.equal(values.length,141)
    for(const [,sx,sy] of values){
      const t=start+(stop-start)*Number(sx)/420
      const one=sample(coast.path,t),two=sample(p.path,t)
      const distance=h.reduce((sum,k,i)=>sum+k*(two[i]-one[i]),0)/Math.hypot(...h)/1000
      peak=Math.max(peak,Math.abs(distance))
      const shown=plot.hi+(plot.lo-plot.hi)*Number(sy)/80
      assert.ok(Math.abs(shown-(index?distance:0))<(plot.hi-plot.lo)*.0051/80)
    }
  }
  const gap=peak.toFixed(2)+' km'
  assert.equal(await page.locator('#arcPeak').textContent(),'Peak gap '+gap)
  assert.ok((await page.locator('#arcPlot').getAttribute('aria-description')).includes(gap))
}

const browser=await openBrowser()
try{
  await mkdir(out,{recursive:true})
  for(const [tag,width,height] of cases){
    if(only&&!only.includes(tag))continue
    const touch=width<900,minus=['gpu','small','short'].includes(tag)
    const page=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
    const node=id=>page.locator('#'+id)
    const read=(ms=0)=>page.evaluate(async n=>{
      await window.advanceTime(n)
      return JSON.parse(window.render_game_to_text())
    },ms)
    const tap=async id=>{await node(id)[touch?'tap':'click']();return read()}
    const key=async k=>{await page.keyboard.press(k);return read()}
    const shot=async name=>{
      const r=await read()
      await page.screenshot({path:out+'/'+tag+'-'+name+'.png'})
      await checkLayout(page,tag+' '+name)
      const clipped=await page.evaluate(()=>Array.from(document.querySelectorAll('#orbitPanel :is(button,dt,dd),#arcLegend,#arcAdvice,#arcPlot small'))
        .filter(el=>el.clientWidth&&el.scrollWidth>el.clientWidth+1).map(el=>el.id||el.textContent))
      assert.deepEqual(clipped,[])
      assert.deepEqual(errors,[])
      return r
    }
    page.setDefaultTimeout(12000)
    try{
      await page.goto(base+'/flight.html?practice=orbit&manual&probe&mute'+(tag==='gpu'?'':'&backend=gl&quality=low'))
      await page.waitForFunction(()=>window.render_game_to_text&&document.querySelector('#phasePicker').open)
      await node('phaseFly')[touch?'tap':'click']()
      await page.waitForFunction(()=>!document.querySelector('#phasePicker').open&&document.querySelector('#loading').hidden)
      await read()
      const initial=await (touch?tap('planOrbit'):key('v'))
      assert.ok(await node('arcTilt').isVisible(),'the pilot must be able to select a change of plane')
      assert.ok(!initial.map.manoeuvre.plane)
      await (touch?tap('arcTilt'):key('q'))
      const first=await shot('preview')
      assert.deepEqual(initial.state,first.state)
      assert.equal(await node('arcTilt').getAttribute('aria-pressed'),'true')
      assert.equal(await node('arcPro').textContent(),'Normal')
      const plus=first.map.manoeuvre
      assert.ok(plus.plane.inclination>plus.plane.coast)
      assert.equal(await node('arcHigh').textContent(),angle(plus.plane.inclination))
      assert.equal(await node('arcLow').textContent(),angle(plus.plane.tilt))
      await checkPlot(page,first.state,plus,first.map.plan)
      const opposite=await (touch?tap('arcRetro'):key('d'))
      assert.deepEqual(opposite.state,initial.state)
      const minusPath=opposite.map.manoeuvre
      assert.ok(minusPath.plane.inclination<minusPath.plane.coast)
      await checkPlot(page,opposite.state,minusPath,opposite.map.plan)
      const old=await tap('arcTilt')
      assert.ok(!old.map.manoeuvre.plane&&old.map.manoeuvre.seconds===-60)
      await tap('arcTilt')
      if(!minus)await tap('arcPro')
      const expected=minus?minusPath:plus
      await (touch?tap('captureOpen'):key('F2'))
      await node('photoMode').waitFor()
      await node('shotCamera').selectOption('chase')
      assert.deepEqual((await read()).state,first.state)
      await (touch?tap('photoBack'):key('Escape'))
      assert.deepEqual((await read()).map.manoeuvre,expected)
      const execute=()=>touch?tap('arcExecute'):key('Enter')
      await execute()
      const turn=await shot('turn')
      assert.equal(turn.state.steering.mode,minus?'antinormal':'normal')
      assert.equal(turn.map.manoeuvre.gate,'settle')
      assert.ok(!turn.state.thrust&&await node('arcExecute').isDisabled())
      await read(200000)
      const lock=await shot('lock')
      assert.equal(lock.map.manoeuvre.gate,'ready')
      await execute()
      const active=await read(10500)
      assert.ok(active.state.manoeuvre.running&&active.state.thrust===2200&&active.state.rate===1)
      await shot('burn')
      const progress=active.state.manoeuvre.plane
      assert.ok(progress.currentTilt>0&&progress.currentTilt<progress.tilt)
      assert.equal(await node('arcLow').textContent(),angle(progress.currentTilt))
      if(tag==='short'){
        await execute()
      }else{
        await read(49500)
      }
      const result=await shot('finish')
      const m=result.state.manoeuvre
      assert.equal(m.reason,tag==='short'?'pilot':'complete')
      assert.equal(m.plane.actualInclination,result.state.inclination)
      assert.equal(await node('arcLow').textContent(),angle(m.plane.actualTilt))
      assert.equal(await node('arcHighBase').textContent(),angle(m.plane.inclination))
      assert.equal(m.plane.tilt,lock.map.manoeuvre.plane.tilt)
      const next=await tap('arcAgain')
      assert.equal(next.map.manoeuvre.seconds,m.seconds)
      assert.ok(next.map.manoeuvre.plane)
      await tap('arcBack')
      await key('g')
      await node('guide').waitFor()
      assert.equal(await page.locator('#guideOptions [aria-pressed=true]').textContent(),minus?'Anti-normal':'Normal')
      await key('Escape')
      await writeFile(out+'/'+tag+'.json',JSON.stringify({plan:lock.map.manoeuvre,flown:m}))
      assert.deepEqual(errors,[])
      console.log(tag,result.backend,m.reason,m.seconds,'s',angle(m.plane.actualTilt),'deg',m.mainKg,'kg')
    }catch(error){
      console.error(tag,errors)
      await page.screenshot({path:out+'/'+tag+'-problem.png'})
      throw error
    }finally{await page.close()}
  }
}finally{await browser.close()}
