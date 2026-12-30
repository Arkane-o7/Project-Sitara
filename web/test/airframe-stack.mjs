import assert from 'node:assert/strict'
import {play} from './workshop-pilot.mjs'

await play(async({tag,page,tap,wait,frame,shot,ready,start,resume,press,width,height,touch})=>{
  const settle=async()=>wait(()=>JSON.parse(window.render_game_to_text()).bay?.pending===false)
  const expose=async side=>{
    const control=side==='tray'?'#showParts':'#showStack'
    if(await page.isVisible(control))await tap(control)
  }
  const add=async key=>{
    await expose('tray')
    if(!await page.isVisible('#kit-'+key))await tap('#category-'+key.split('-')[0])
    await tap('#kit-'+key)
    await settle()
  }
  const click=async key=>{
    await expose('tree')
    await tap(key)
    await settle()
  }
  const enter=async()=>{
    if(!await page.isVisible('#bay'))await tap('#bayOpen')
    await settle()
  }
  const valid=async ok=>assert.equal((await frame()).bay.valid,ok)
  const bounds=async()=>{
    const errors=await page.evaluate(()=>{
      const failed=[]
      for(const id of ['bayNew','craftName','baySave','simpleSetup','bayUndo','bayRedo','launch','handLaunch','bayViewport','bar']){
        const el=document.getElementById(id),box=el.getBoundingClientRect()
        if(!box.width||!box.height||box.top<-.5||box.left<-.5||box.right>innerWidth+.5||box.bottom>innerHeight+.5)
          failed.push([id,'overflow',box.toJSON()])
        if(el.tagName==='BUTTON'&&el.scrollWidth>el.clientWidth+1)failed.push([id,'clipped'])
      }
      const r=document.getElementById('bayViewport').getBoundingClientRect()
      const ports=JSON.parse(window.render_game_to_text()).bay.ports
      for(const p of ports){
        if(p.top.y<r.top-3||p.base.y>r.bottom+3)failed.push([p.id,'out of view',p.top.y,p.base.y,r.toJSON()])
      }
      return failed
    })
    assert.deepEqual(errors,[])
  }
  await enter()
  await bounds()
  await tap('#bayNew')
  await add('payload-0')
  await add('tank-4')
  await add('engine-1')
  await valid(false)
  assert.match(await page.innerText('#status'),/mismatched/)
  assert.ok(await page.isDisabled('#launch'))
  assert.equal(await page.innerText('#mass'),'—')
  await shot('invalid')
  await page.reload()
  await ready()
  await enter()
  assert.equal((await frame()).bay.draft.stages[0].motor,1)
  await valid(false)
  await add('engine-4')
  await valid(true)
  await add('joint-1')
  await valid(false)
  await add('tank-2')
  await add('tank-2')
  await add('engine-1')
  await click('#cluster-engine-2')
  await valid(true)
  await add('booster-1')
  const original=await shot('assembled')
  assert.equal(original.state.mass,2*(203000+26360)+110000+2*4110+2*780+400+420+32000+4600+1600)
  assert.deepEqual(original.state.fuel,[110000,32000])
  assert.equal(original.state.stages[0].tanks.length,2)
  assert.ok(await page.isEnabled('#launch'))
  await bounds()
  const node=original.bay.ports.find(x=>x.id==='tank-0-0').mid
  if(touch)await page.touchscreen.tap(node.x,node.y)
  else await page.mouse.click(node.x,node.y)
  assert.equal((await frame()).bay.chosen,'tank-0-0','3D pick')
  await page.fill('#tankLoad','50')
  await wait(()=>JSON.parse(window.render_game_to_text()).state?.fuel[0]===82500)
  await click('#unit-tank-0-0')
  await page.getByRole('button',{name:'↑ Up',exact:true}).click()
  await settle()
  const reversed=(await frame()).state
  assert.deepEqual(reversed.stages[0].tanks.map(x=>x.fuel),[55000,27500])
  await tap('#bayUndo')
  await settle()
  assert.notEqual((await frame()).state.centre,reversed.centre)
  await tap('#bayUndo')
  await settle()
  assert.deepEqual((await frame()).state,original.state)
  await tap('#baySave')
  await start()
  await frame(25000)
  const ascent=await shot('power')
  assert.ok(ascent.state.thrust>0&&ascent.state.boosterThrust>0)
  await frame(113000)
  const split=await shot('split')
  assert.equal(split.state.solids,0)
  assert.equal(split.state.debris.length,2)
  const orbit=await frame(712000)
  assert.ok(orbit.state.inserted&&orbit.state.periapsis>150000)
  await press('Space')
  assert.deepEqual((await resume()).state,orbit.state)
  console.log(tag,width,height,'two tanks and real picks, two stages restored at',orbit.state.tick,orbit.state.periapsis)
})
