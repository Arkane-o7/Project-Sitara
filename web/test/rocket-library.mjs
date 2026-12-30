// Browse real designs without replacing the current draft or advancing time.
import assert from 'node:assert/strict'
import {play} from './workshop-pilot.mjs'

await play(async({tag,page,tap,wait,frame,ready,shot,press})=>{
  await page.goto(page.url()+'&parts')
  await ready()
  const settle=async()=>{
    await wait(()=>!document.querySelector('#panel').open&&!JSON.parse(window.render_game_to_text()).bay?.pending)
    return frame()
  }
  const item=id=>page.locator('#'+id)
  const select=async name=>{
    await page.waitForFunction(name=>{
      const stage=document.querySelector('#rocketPreview')
      return stage?.dataset.design===name&&stage.getAttribute('aria-busy')==='false'
    },name,{timeout:10000})
    const data=await page.evaluate(()=>{
      const holder=document.querySelector('#rocketPreview')
      const canvas=holder.querySelector('canvas')
      const {width:w,height:h}=canvas
      const pixels=canvas.getContext('2d').getImageData(0,0,w,h).data
      let total=0,bright=0,top=h,bottom=0,lo=w,hi=0
      for(let i=0;i<pixels.length;i+=4){
        if(pixels[i+3]<128)continue
        const x=i/4%w,y=Math.floor(i/4/w)
        total++;lo=Math.min(lo,x);hi=Math.max(hi,x)
        if(pixels[i]+pixels[i+1]+pixels[i+2]>370)bright++
        top=Math.min(top,y);bottom=Math.max(bottom,y)
      }
      const nodes=[...document.querySelectorAll('#panel,#rocketPicks,#rocketPreview,#rocketActions,.rocketJump,#previewLoad')]
      return {total,bright,top,bottom,lo,hi,w,h,mass:Number(holder.dataset.mass),length:Number(holder.dataset.length),
        clipped:nodes.filter(n=>n.scrollWidth>n.clientWidth+1||n.id!=='rocketPicks'&&n.scrollHeight>n.clientHeight+1).map(n=>n.id||n.className)}
    })
    assert.ok(data.bright>250&&data.total<data.w*data.h*.70,JSON.stringify(data))
    assert.ok(data.hi<data.w-1&&data.lo>0&&data.top>0&&data.bottom<data.h-1,JSON.stringify(data))
    assert.deepEqual(data.clipped,[])
    return data
  }
  const blank=await settle()
  assert.equal(blank.bay.draft.payload,-1)
  await tap('#blueprints')
  await shot('initial')
  const search=item('findRocket')
  assert.ok(await search.isVisible(),'Find a rocket by name or mission')
  assert.equal(await item('saveBlueprint').isEnabled(),false)
  const needle=await select('Needle')
  assert.equal(needle.mass,1129)
  await shot('needle')
  await search.fill('not a design')
  assert.ok(await item('noRocket').isVisible())
  assert.ok(await item('previewLoad').isDisabled())
  await search.fill('cargo')
  const cargo=await select('Cargo')
  assert.ok(Math.abs(cargo.mass-836445.45)<.01)
  assert.ok(cargo.length>needle.length)
  await shot('cargo')
  await search.fill('')
  await tap('#jumpMissions')
  const choice=page.getByRole('button',{name:/Pragati 01/}).first()
  await choice.focus()
  await select('Pragati 01')
  await shot('starters')
  await item('example-swift').focus()
  await item('example-mixed').focus()
  await item('example-relay').focus()
  const relay=await select('Relay')
  assert.ok(Math.abs(relay.mass-45890.2)<.01)
  await press('Escape')
  const back=await settle()
  assert.deepEqual(back.bay.draft,blank.bay.draft)
  assert.deepEqual(back.state,blank.state)
  await tap('#blueprints')
  await search.fill('swift')
  const swift=await select('Swift')
  await tap('#previewLoad')
  const built=await settle()
  assert.equal(built.state.mass,swift.mass)
  assert.equal(built.state.length,swift.length)
  await tap('#baySave')
  await tap('#blueprints')
  assert.ok(await item('jumpSaved').isVisible())
  await select('Swift')
  await shot('saved')
  await search.fill('orbit mars')
  await select('Lohit 01')
  await search.press('Enter')
  await wait(()=>!document.querySelector('#panel').open)
  assert.equal((await frame()).goal,8)
  console.log(tag,'searched, real previews, draft preserved, opened from preview and found Mars',needle.mass,cargo.mass,swift.mass)
})
