import assert from 'node:assert/strict'
import {play} from './workshop-pilot.mjs'
await play(async({tag,page,tap,wait,frame,shot,press})=>{
  const bay=async()=>{
    await wait(()=>JSON.parse(window.render_game_to_text()).bay?.pending===false)
    return (await frame()).bay
  }
  await tap('#bayOpen')
  const before=await bay()
  const port=async key=>(await bay()).ports.find(v=>v.id===key).mid
  const move=async(from,to,keys=[],label='stage')=>{
    if(typeof from==='string')from=await port(from)
    if(typeof to==='string')to=await port(to)
    for(const key of keys)await page.keyboard.down(key)
    await page.mouse.move(from.x,from.y)
    await page.mouse.down()
    await page.mouse.move(to.x,to.y,{steps:5})
    const preview=await shot(label)
    await page.mouse.up()
    for(const key of keys)await page.keyboard.up(key)
    return {preview,after:await bay()}
  }
  const undo=async()=>{await press('Control+z');assert.deepEqual((await bay()).draft,before.draft)}
  const {after,preview}=await move('tank-1-0','tank-0-0',['Shift'])
  assert.equal(preview.bay.carry?.stage,1)
  assert.equal(preview.scene.placement.stage,0)
  assert.ok(!preview.scene.placement.exposedShells)
  assert.deepEqual(after.draft.stages.map(t=>t.motor),[4,1])
  assert.deepEqual(after.draft.stages.map(t=>t.joint),[1,0])
  assert.deepEqual(after.draft.stages.map(t=>t.engines),[1,2])
  assert.deepEqual((await frame()).state.fuel,[32000,110000])
  await undo()
  const clone=await move('tank-1-0','tank-0-0',['Shift','Alt'],'clone')
  assert.deepEqual(clone.after.draft.stages.map(t=>t.motor),[4,1,4])
  assert.deepEqual(clone.after.draft.stages.map(t=>t.joint),[1,1,0])
  assert.deepEqual((await frame()).state.fuel,[32000,110000,32000])
  await undo()
  if(await page.isVisible('#showStack'))await tap('#showStack')
  const handle=page.locator('#unit-mount-1')
  await handle.scrollIntoViewIfNeeded()
  const bar=await handle.boundingBox()
  const swapped=await move({x:bar.x+12,y:bar.y+12},'tank-0-0',[],'grip')
  assert.deepEqual(swapped.after.draft,after.draft)
  await undo()
  const engines=await move('engine-1','engine-0',[],'engines')
  assert.deepEqual(engines.after.draft.stages.map(t=>t.motor),[4,1])
  assert.equal(engines.after.valid,false)
  assert.ok(await page.isDisabled('#handLaunch'))
  await undo()
  assert.deepEqual((await frame()).state.fuel,[110000,32000])
  console.log(tag,'stage move, clone, tree handle and engine swap preserved separation, count and propellant')
})
