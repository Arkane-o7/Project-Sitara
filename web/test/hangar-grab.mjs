import assert from 'node:assert/strict'
import {play} from './workshop-pilot.mjs'

await play(async({tag,touch,page,frame,shot,wait,ready,press,tap})=>{
  await page.goto(page.url()+'&parts')
  await ready()
  const settle=async()=>wait(()=>JSON.parse(window.render_game_to_text()).bay?.pending===false)
  const bay=async()=>{await settle();return (await frame()).bay}
  const zone=async key=>(await bay()).ports.find(v=>v.id===key)
  const show=async side=>{
    const id=side==='tray'?'#showParts':'#showStack'
    if(await page.isVisible(id))await tap(id)
  }
  const view=await page.locator('#bayViewport').boundingBox()
  const centre={x:view.x+view.width*.5,y:view.y+view.height*.5}
  const side={x:view.x+view.width*.085,y:centre.y}
  async function grab(key){
    if(typeof key==='string'){
      await show('tray')
      const part=page.locator('#kit-'+key)
      if(!await part.isVisible())await tap('#category-'+key.split('-')[0])
      await part.scrollIntoViewIfNeeded()
      const rect=await part.boundingBox()
      key={x:rect.x+18,y:rect.y+rect.height/2}
    }
    await page.mouse.move(key.x,key.y)
    await page.mouse.down()
  }
  const move=async(p,label)=>{
    await page.mouse.move(p.x,p.y,{steps:5})
    return label?await shot(label):await frame()
  }
  const release=async()=>{await page.mouse.up();return await bay()}
  const fit=async(key,target,at='base',label)=>{
    const before=await bay(),dest=target?(await zone(target))[at]:centre
    await grab(key)
    const s=await move(dest,label)
    assert.ok(s.bay.carry?.snap&&s.scene.placement?.snapped,'missing live fit '+key+' '+JSON.stringify(s.bay.carry))
    assert.deepEqual(s.bay.draft,before.draft,'inspection changed blueprint')
    assert.ok(s.scene.placement.meshes>0)
    assert.equal(s.scene.placement.exposedShells,0,'separated hardware visible on the stand')
    const after=await release()
    assert.ok(!after.carry)
    assert.notDeepEqual(after.draft,before.draft,'release did not install '+key)
    return after
  }
  const start=await bay()
  assert.equal(start.draft.payload,-1)
  await fit('payload-0',null,'base','first')
  const probe=await bay()
  await grab('tank-3')
  const free=await move(side,'loose')
  assert.ok(free.scene.placement?.meshes>0&&!free.bay.carry.snap)
  await press('Escape')
  assert.deepEqual((await release()).draft,probe.draft,'Escape lost a component')
  await fit('tank-3','payload','base','tank')
  await fit('engine-1','tank-0-0','base','bell')
  assert.deepEqual((await frame()).state.fuel,[22000])
  await fit('tank-2','tank-0-0','top','insert')
  const pair=await bay()
  assert.deepEqual(pair.draft.stages[0].tanks.map(t=>t.id),[3,2])
  await grab((await zone('tank-0-1')).mid)
  const loose=await move(side,'picked')
  assert.equal(loose.bay.carry.source,'tank-0-1')
  assert.equal(loose.scene.azimuth,free.scene.azimuth,'moving a part turned the camera')
  await move((await zone('tank-0-0')).base)
  const swapped=await release()
  assert.deepEqual(swapped.draft.stages[0].tanks.map(t=>t.id),[2,3])
  await press('Control+z')
  assert.deepEqual((await bay()).draft,pair.draft)
  await show('tray')
  await grab((await zone('tank-0-1')).mid)
  const tray=await page.locator('#tray').boundingBox()
  await move({x:tray.x+tray.width*.55,y:tray.y+tray.height*.72},'return')
  const single=await release()
  assert.deepEqual(single.draft.stages[0].tanks.map(t=>t.id),[3])
  await page.keyboard.down('Alt')
  await grab((await zone('tank-0-0')).mid)
  await move((await zone('tank-0-0')).top,'copy')
  const copied=await release()
  await page.keyboard.up('Alt')
  assert.deepEqual(copied.draft.stages[0].tanks.map(t=>t.id),[3,3])
  assert.deepEqual((await frame()).state.fuel,[44000])
  const complete=await shot('built')
  await page.reload()
  await ready()
  assert.deepEqual((await bay()).draft,complete.bay.draft)
  await tap('#handLaunch')
  await wait(()=>JSON.parse(window.render_game_to_text()).paused)
  await press('Space')
  const airborne=await frame(3000)
  assert.ok(!airborne.bay&&!airborne.scene.placement&&airborne.state.height>complete.state.height)
  console.log(tag,'live pickup, preview, cancel, insert, move, return, copy, save, launch',airborne.state.height)
})
