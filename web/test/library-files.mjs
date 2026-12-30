import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {play} from './workshop-pilot.mjs'

await play(async({page,frame,tap,shot,wait,ready,tag})=>{
  await page.goto(page.url()+'&parts')
  await ready()
  const settle=async()=>{
    await wait(()=>!document.querySelector('#panel').open&&JSON.parse(window.render_game_to_text()).bay?.pending===false)
    return frame()
  }
  const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('sitara.hangar.1')).craft)
  const files=[]
  const all=[['needle','Needle'],['mixed','Kite'],['relay','Relay'],['swift','Swift'],['cargo','Cargo']]
  await settle()
  for(const [key,name] of all){
    await tap('#blueprints')
    await tap('#example-'+key)
    const craft=await settle()
    assert.equal(craft.bay.draft.name,name)
    await tap('#blueprints')
    await tap('#rocketActions button:first-child')
    assert.equal((await saved())[0].name,name)
    assert.match(await page.locator('#libraryMessage').innerText({timeout:1200}),new RegExp(name+' saved'))
    const pending=page.waitForEvent('download')
    await tap('#saveBlueprint')
    const download=await pending
    assert.equal(download.suggestedFilename(),name+'.sitara.json')
    const buffer=await readFile(await download.path())
    const design=JSON.parse(buffer).rocket
    assert.deepEqual(design,(await saved())[0])
    await download.delete()
    files.push({file:{name:name+'.sitara.json',mimeType:'application/json',buffer},craft})
    await tap('#closePanel')
    await settle()
  }
  await page.reload()
  await ready()
  await settle()
  assert.equal((await saved()).length,5)
  await tap('#blueprints')
  await wait(()=>document.querySelector('#rocketPreview')?.dataset.design==='Cargo')
  await shot('stored')
  for(const {file,craft} of files){
    await page.locator('#blueprintFile').setInputFiles(file)
    const imported=await settle()
    assert.deepEqual(imported.state,craft.state)
    assert.deepEqual(imported.bay.draft,{...craft.bay.draft,name:craft.bay.draft.name+' 2'})
    await tap('#blueprints')
  }
  await tap('#closePanel')
  await settle()
  await tap('#handLaunch')
  await wait(()=>JSON.parse(window.render_game_to_text()).playing)
  await page.keyboard.press('Space')
  const {state}=await frame(6000)
  assert.ok(state.tick>=119&&state.height>60)
  await shot('flight')
  console.log(tag,'all five saved, exported, imported and compared to worker originals. Imported Cargo launched to',state.height)
})
