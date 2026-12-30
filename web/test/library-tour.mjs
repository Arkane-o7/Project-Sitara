import assert from 'node:assert/strict'
import {play} from './workshop-pilot.mjs'

await play(async({page,tap,press,frame,shot,tag})=>{
  const open=()=>tap('#blueprints')
  const selected=page.locator('#rocketPreview')
  const find=page.locator('#findRocket')
  const bench=await frame()
  const store=()=>page.evaluate(()=>localStorage.getItem('sitara.hangar.1'))
  const saved=await store()
  const workers=new Set()
  page.on('worker',w=>{workers.add(w);w.on('close',()=>workers.delete(w))})
  const rendered=async(name,angle=0)=>{
    await page.waitForFunction(({name,angle})=>{
      const o=document.querySelector('#rocketPreview')
      return o?.dataset.design===name&&o.dataset.angle===String(angle)&&o.getAttribute('aria-busy')==='false'
    },{name,angle},{timeout:7000})
    return selected.evaluate(root=>{
      const c=root.querySelector('canvas')
      const w=c.width,h=c.height,data=c.getContext('2d').getImageData(0,0,w,h).data
      let left=w,right=0,top=h,bottom=0,count=0,sum=0
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        const k=(y*w+x)*4
        if(data[k+3]<170)continue
        count++
        sum+=data[k]+data[k+1]+data[k+2]
        left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y)
      }
      return {left,right,top,bottom,count,sum,w,h,mass:Number(root.dataset.mass)}
    })
  }
  await open()
  await find.press('ArrowDown')
  await rendered('Needle')
  await press('ArrowDown')
  assert.match(await page.evaluate(()=>document.activeElement.textContent),/Swift/,'Arrow keys browse the next rocket')
  await rendered('Swift')
  await press('ArrowUp')
  await rendered('Needle')
  await press('End')
  await rendered('Aarambh 01')
  await press('Home')
  await rendered('Needle')
  await press('ArrowUp')
  assert.equal(await page.evaluate(()=>document.activeElement.id),'findRocket')
  await page.keyboard.type('survey?')
  assert.ok(await page.locator('#noRocket').isVisible())
  await find.fill('')
  const choices=page.locator('.rocketItem button:first-child')
  assert.equal(await choices.count(),17)
  const times=[]
  for(let i=0;i<await choices.count();i++){
    const choice=choices.nth(i)
    const name=await choice.locator('span').innerText()
    const then=performance.now()
    await choice.focus()
    const art=await rendered(name)
    times.push(Math.round(performance.now()-then))
    assert.ok(art.mass>0&&art.count>450&&art.top>0&&art.bottom<art.h-1&&art.left>0&&art.right<art.w-1,JSON.stringify({name,art}))
    assert.ok((art.bottom-art.top)/art.h>.55,name+' too small in preview')
  }
  await find.fill('cargo')
  const first=await rendered('Cargo')
  let previous=first
  for(let i=1;i<=4;i++){
    await tap('#previewTurn')
    const angle=await rendered('Cargo',i%4)
    assert.notEqual(angle.sum,previous.sum)
    assert.equal(first.mass,angle.mass)
    previous=angle
    await shot('angle-'+i)
  }
  assert.deepEqual(first,previous)
  await find.fill('?')
  assert.ok(await page.locator('#noRocket').isVisible())
  await find.fill('')
  await page.locator('#example-relay').hover()
  await rendered('Relay')
  await tap('#closePanel')
  await frame()
  for(let i=0;i<3;i++){
    await open()
    await find.fill('lab')
    await tap('#closePanel')
    await frame()
  }
  await page.waitForFunction(()=>!document.querySelector('#panel').open)
  await page.waitForTimeout(180)
  assert.equal(workers.size,0,'All preview workers released')
  assert.equal(await store(),saved)
  assert.deepEqual((await frame()).state,bench.state)
  await open()
  await find.fill('orbit mars')
  await find.press('ArrowDown')
  assert.match(await page.evaluate(()=>document.activeElement.textContent),/Lohit/)
  await press('Escape')
  assert.deepEqual((await frame()).state,bench.state)
  console.log(tag,'17 designs, 4 orientations, render ms',JSON.stringify(times),'preview workers released, store unchanged')
})
