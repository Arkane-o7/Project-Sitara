import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {play} from './workshop-pilot.mjs'

await play(async({page,press,ready,tap,wait,frame,shot,tag})=>{
  const settle=async()=>{
    await wait(()=>!document.querySelector('#panel').open&&JSON.parse(window.render_game_to_text()).bay?.pending===false)
    return frame()
  }
  await page.goto(page.url()+'&parts')
  await ready()
  await settle()
  await tap('#kit-payload-0')
  const draft=(await settle()).bay.draft
  await tap('#blueprints')
  assert.ok(await page.isVisible('#example-needle'),'A first rocket to take apart')
  assert.ok(await page.isDisabled('#saveBlueprint'))
  await shot('starters')
  assert.ok((await page.locator('#contents button').first().boundingBox()).height<=64,'save label must fit')
  assert.ok(await page.locator('#panel').evaluate(el=>el.scrollWidth<=el.clientWidth+1))
  await tap('#example-needle')
  assert.equal((await settle()).state.mass,1129)
  await tap('#bayUndo')
  assert.deepEqual((await settle()).bay.draft,draft)
  for(const [name,mass] of [['cargo',836445.45],['relay',45890.2],['mixed',18754.81],['swift',11656.6]]){
    await tap('#blueprints')
    await tap('#example-'+name)
    const craft=await settle()
    assert.ok(Math.abs(craft.state.mass-mass)<.01)
    assert.equal(await page.inputValue('#bayGoal'),'3')
  }
  const swift=await frame()
  await tap('#baySave')
  await tap('#blueprints')
  const downloading=page.waitForEvent('download')
  await tap('#saveBlueprint')
  const download=await downloading
  assert.equal(download.suggestedFilename(),'Swift.sitara.json')
  const buffer=await readFile(await download.path())
  const body=JSON.parse(buffer)
  assert.equal(body.version,1)
  assert.equal(body.rocket.stages[0].engines,9)
  await download.delete()
  await tap('#example-needle')
  const needle=await settle()
  await tap('#blueprints')
  const upload=async file=>page.locator('#blueprintFile').setInputFiles({name:'my.sitara.json',mimeType:'application/json',buffer:file})
  for(const f of [Buffer.from('{'),Buffer.from(JSON.stringify({...body,version:20})),Buffer.alloc(36000),
                  Buffer.from(JSON.stringify({...body,rocket:{...body.rocket,strap:9}}))]){
    await upload(f)
    await wait(()=>!!document.querySelector('#blueprintError')?.textContent)
    assert.deepEqual((await frame()).bay.draft,needle.bay.draft)
  }
  await upload(buffer)
  const incoming=await settle()
  assert.deepEqual(incoming.state,swift.state)
  assert.equal(incoming.bay.draft.name,'Swift 2')
  await page.reload()
  await ready()
  assert.deepEqual((await settle()).bay.draft,incoming.bay.draft)
  await tap('#handLaunch')
  await wait(()=>JSON.parse(window.render_game_to_text()).paused)
  await press('Space')
  const flight=await frame(4000)
  assert.ok(flight.state.height-swift.state.height>70)
  console.log(tag,'five starter designs measured, undo draft, export, reject malformed file, restore and fly',flight.state.height)
})
