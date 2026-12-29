// Real worker snapshots. Independent rotating frame and store checks.
import assert from 'node:assert/strict'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {checkLayout} from './pilot-layout.mjs'
import {openBrowser} from './browser.mjs'

const out=process.env.ART??'../artifacts/verify/instruments'
const base=process.env.BASE??'http://127.0.0.1:4185'
const data=async n=>JSON.parse(await readFile('../missions/gaganyaan/'+n+'.json','utf8'))
const omega=2*Math.PI/(await data('environment')).fields.sidereal_day.value
const reserve=(await data('vehicle')).fields.ejection_load.value
const goal=(await data('reference')).game_acceptance
await mkdir(out,{recursive:true})
const browser=await openBrowser()
try{
  for(const [tag,w,h] of [['gl',1280,720],['gpu',1440,900],['phone',393,852],['small',320,568],['side',667,375],['short',568,320]]){
    if(process.env.ONLY&&!process.env.ONLY.split(',').includes(tag))continue
    const compact=w<800,photo=[],errors=[]
    const page=await browser.newPage({hasTouch:compact,viewport:{width:w,height:h},reducedMotion:'reduce'})
    page.setDefaultTimeout(7000)
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    const frame=async(ms=0)=>page.evaluate(async ms=>{
      await window.advanceTime(ms)
      return JSON.parse(window.render_game_to_text())
    },ms)
    const button=async key=>{await page.keyboard.press(key);return frame()}
    const card=page.locator('#launchReadings')
    const text=async id=>page.locator('#'+id).innerText()
    const measure=async(name,want,tol=.051)=>{
      const label=await text(name)
      const value=Number(label.replaceAll(',','').replace('−','-').replace(/^\+/,''))
      assert.ok(label&&Math.abs(value-want)<=tol,name+' '+label+' expected '+want)
    }
    const shot=async n=>{
      const state=await frame()
      await page.screenshot({path:out+'/'+tag+'-'+n+'.png'})
      await checkLayout(page,tag+' '+n)
      const zone=await card.boundingBox()
      assert.ok(zone&&zone.x>=0&&zone.y>=0&&zone.x+zone.width<=w+.1&&zone.y+zone.height<h,n+' '+JSON.stringify(zone))
      for(const sel of ['#hud header','#procedure','#hud footer','#caption','#timeline']){
        const b=await page.locator(sel).boundingBox()
        if(!b)continue
        assert.ok(b.x>=zone.x+zone.width||b.x+b.width<=zone.x||b.y>=zone.y+zone.height||b.y+b.height<=zone.y,
          [tag,n,sel,JSON.stringify([b,zone])].join(' '))
      }
      const clipped=await card.locator('button,dd,dt,.readoutState,.readTop,.readTable,.bankList,.bank,.readGoal').evaluateAll(nodes=>nodes
        .filter(node=>node.clientWidth&&node.scrollWidth>node.clientWidth+1)
        .map(node=>[node.textContent,node.scrollWidth,node.clientWidth]))
      assert.deepEqual(clipped,[],tag+' '+n+' clipped '+JSON.stringify(clipped))
      const spill=await card.evaluate(node=>node.scrollWidth-node.clientWidth)
      assert(spill<2,n+' panel spills by '+spill+' px')
      photo.push({name:n,met:state.state.met,zone,panel:await card.innerText()})
    }
    const checkMotion=async s=>{
      const {r,v}=s
      const ground=[v[0]+omega*r[1],v[1]-omega*r[0],v[2]]
      const up=v.reduce((total,x,i)=>total+x*r[i],0)/Math.hypot(...r)
      const horizontal=Math.sqrt(Math.max(0,ground.reduce((sum,x)=>sum+x*x,0)-up*up))
      await measure('readClimb',up)
      await measure('readGround',horizontal)
      await measure('readInertial',Math.hypot(...v))
      await measure('readThrust',s.thrust/1000)
    }
    const select=async n=>{
      if(compact)await page.locator('#readNext').tap()
      else if(n===1)await page.locator('#readSection1').click()
      else await button(String(5+n))
      const report=await frame()
      assert.equal(await card.getAttribute('data-view'),['flight','fuel','orbit','nav'][n])
      return report.state
    }
    const route=base+'/flight.html?probe&manual&fly=1&mute'+(tag==='gpu'?'':'&quality=low&backend=gl')
    await page.goto(route)
    await page.waitForFunction(()=>window.render_game_to_text&&document.querySelector('#loading').hidden)
    const pad=(await frame()).state
    assert.equal(await card.count(),1,'Give the pilot a flight instrument panel')
    await checkMotion(pad)
    assert.ok(pad.speed>400&&Math.abs(pad.vertical)<.001)
    await shot('ready')
    const live=(await frame(45000)).state
    assert.equal(live.met,40)
    await checkMotion(live)
    await shot('rising')
    const fuel=await select(1)
    assert.deepEqual(fuel,live)
    const tank=async (i,s)=>{
      const selected=s.parts.filter(p=>[['HS.1','HS.2'],['LC'],['CY'],['SM']][i].includes(p.id)&&p.attached)
      if(!selected.length){
        assert.equal(await text('bankState'+i),'Away')
        return
      }
      const mass=selected.reduce((sum,a)=>sum+a.propellant-(i===0?reserve:0),0)
      await measure('bankKg'+i,mass,.501)
      const fraction=mass/selected.reduce((sum,a)=>sum+a.initial-(i===0?reserve:0),0)
      const read=Number(await page.locator('#bankLevel'+i).getAttribute('value'))
      assert.ok(Math.abs(fraction-read)<1e-5)
    }
    await page.keyboard.down('d')
    assert.equal((await frame(100)).state.pilot.stick[1],1)
    await page.keyboard.up('d')
    await button('v')
    const overlap=(await frame(69900)).state
    assert.equal(overlap.met,110)
    assert.equal(overlap.firing,7)
    for(let i=0;i<4;i++)await tank(i,overlap)
    assert.equal(await text('bankState0'),'Firing')
    assert.equal(await text('bankState1'),'Firing')
    await shot('overlap')
    const gate=(await frame(26000)).state
    await tank(0,gate)
    assert.equal(await text('bankState0'),'Spent')
    assert.equal(gate.pilot.ready,'boosters')
    await shot('ready-stage')
    if(compact)await page.locator('#stageNow').tap()
    const split=(await (compact?frame():button('Enter'))).state
    assert.equal(split.attached&3,0)
    await tank(0,split)
    await button('v')
    const orb=await select(2)
    await measure('readHigh',orb.apogee/1000)
    assert.ok(orb.intersects)
    assert.match(await text('orbitVerdict'),/Earth|surface/i)
    assert.ok((await text('orbitGoal')).includes([goal.minimum_apsis_altitude_m/1000,goal.maximum_apsis_altitude_m/1000].join('–')))
    await shot('arc')
    await button('4')
    assert.ok(await card.isHidden())
    await button('4')
    assert.ok(await card.isVisible())
    await button('x')
    assert.ok(await card.isHidden())
    await button('x')
    await select(3)
    await shot('nav')
    await select(0)
    await checkMotion((await frame()).state)
    assert.deepEqual(errors,[])
    await writeFile(out+'/'+tag+'.json',JSON.stringify(photo))
    console.log(tag,'surface and inertial frame, dual firing, dry reserve, gate, release, orbit target and camera return')
    await page.close()
  }
}finally{await browser.close()}
