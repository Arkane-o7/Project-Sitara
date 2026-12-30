import assert from 'node:assert/strict'
import {play} from './workshop-pilot.mjs'
await play(async({tag,page,tap,frame,shot,ready,touch,wait})=>{
  if(!touch)return
  await page.goto(page.url()+'&parts')
  await ready()
  const cdp=await page.context().newCDPSession(page)
  const send=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
  const settle=async()=>wait(()=>JSON.parse(window.render_game_to_text()).bay?.pending===false)
  const bay=async()=>{await settle();return (await frame()).bay}
  const rect=await page.locator('#bayViewport').boundingBox()
  async function touchPart(key,port,cancel=false){
    if(await page.isVisible('#showParts'))await tap('#showParts')
    if(!await page.isVisible('#kit-'+key))await tap('#category-'+key.split('-')[0])
    const icon=page.locator('#kit-'+key+' .componentIcon')
    await icon.scrollIntoViewIfNeeded()
    const box=await icon.boundingBox()
    const before=await bay()
    const from={x:box.x+box.width/2,y:box.y+box.height/2}
    const target=port?before.ports.find(x=>x.id===port).base:{x:rect.x+rect.width/2,y:rect.y+rect.height/2}
    await send('touchStart',from)
    for(let k=1;k<=6;k++)await send('touchMove',{x:from.x+(target.x-from.x)*k/6,y:from.y+(target.y-from.y)*k/6})
    // Chromium dispatches contact movement on a frame boundary. Wait for
    // the requested position, independently of whether a fit was found.
    await page.waitForFunction(p=>{
      const hand=JSON.parse(window.render_game_to_text()).scene.placement
      return hand&&Math.hypot(hand.x-p.x,hand.y-p.y)<2
    },target)
    const preview=await shot('fit-'+key)
    assert.ok(preview.bay.carry?.snap&&preview.scene.placement?.snapped,tag+' '+key+' '+JSON.stringify(preview.bay.carry))
    assert.deepEqual(before.draft,preview.bay.draft)
    await send(cancel?'touchCancel':'touchEnd')
    await wait(()=>!JSON.parse(window.render_game_to_text()).bay?.carry)
    const actual=await bay()
    if(cancel)assert.deepEqual(actual.draft,before.draft)
    else assert.notDeepEqual(actual.draft,before.draft)
    assert.ok(!(await frame()).scene.placement)
  }
  await touchPart('payload-0')
  await touchPart('tank-2','payload',true)
  await touchPart('tank-3','payload')
  await touchPart('engine-1','tank-0-0')
  const done=await shot('ready')
  assert.ok(done.bay.valid)
  assert.deepEqual(done.state.fuel,[22000])
  assert.ok(await page.isEnabled('#handLaunch'))
  await cdp.detach()
  console.log(tag,'touch pick, cancel, snap, tank and engine',done.state.mass)
})
