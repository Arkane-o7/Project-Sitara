import assert from 'node:assert/strict'
import {play} from './workshop-pilot.mjs'
await play(async({page,ready,frame,tap,wait,shot,tag,width,height})=>{
  const settle=async()=>wait(()=>JSON.parse(window.render_game_to_text()).bay?.pending===false)
  await page.goto(page.url()+'&parts')
  await ready()
  await settle()
  const empty=await shot('start')
  assert.equal(empty.goal,3)
  assert.equal(empty.bay.draft.payload,-1)
  assert.equal(empty.bay.ports.length,0)
  assert.ok(await page.isDisabled('#handLaunch')&&await page.isDisabled('#launch'))
  assert.ok(await page.isVisible('#bayExample'))
  for(const selector of ['#bayExample','#bayNew','#partTree','#tray']){
    const box=await page.locator(selector).boundingBox()
    if(!box)continue
    assert.ok(box.x>=-.5&&box.x+box.width<=width+.5&&box.y>=0&&box.y+box.height<=height+.5,tag+' clipped '+selector+' '+JSON.stringify(box))
  }
  await tap('#bayExample')
  await settle()
  const before=await shot('front')
  assert.ok(before.bay.valid&&before.bay.ports.length===7)
  assert.equal(before.scene.hall.height,96)
  const rect=await page.locator('#bayViewport').boundingBox()
  const {tip,base}=before.scene.assembly
  assert.ok(rect.y<=tip&&base<=rect.y+rect.height,tag+' incorrect fit '+JSON.stringify({tip,base,rect}))
  const x=rect.x+rect.width*.68,y=rect.y+rect.height*.38
  for(const [label,delta] of [['east',Math.PI/2],['rear',Math.PI],['west',Math.PI*1.5],['back',Math.PI*2]]){
    await page.mouse.move(x,y)
    await page.mouse.down({button:'right'})
    await page.mouse.move(x-Math.PI/2/.009,y,{steps:4})
    await page.mouse.up({button:'right'})
    const s=await shot(label)
    assert.ok(Math.abs(s.scene.azimuth-before.scene.azimuth-delta)<.08,tag+' '+label+' camera failed to orbit')
    assert.ok(s.scene.hall.walls>=2)
    assert.deepEqual(s.bay.draft,before.bay.draft)
  }
  await tap('#bayNew')
  await settle()
  assert.equal((await frame()).bay.ports.length,0)
  await tap('#bayUndo')
  await settle()
  assert.deepEqual((await frame()).bay.draft,before.bay.draft)
  await page.reload()
  await ready()
  await settle()
  assert.deepEqual((await frame()).bay.draft,before.bay.draft)
  console.log(tag,'empty, load, all four views, undo and reload',Math.round(base-tip),'px',before.scene.calls,'draws')
})
