// Operate the same public controls as a player. The manual clock freezes
// input timing. Neither a camera injection nor a precomputed flight is used.
import {openBrowser} from './browser.mjs'
import {mkdir,readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

const base=process.env.BASE??'http://127.0.0.1:4173'
const out=process.env.ART??'../artifacts/verify/visit'
const browser=await openBrowser()
await mkdir(out,{recursive:true})
const p9=JSON.parse(await readFile(new URL('../../assets/earth/first-cameras.json',import.meta.url),'utf8'))['C56-P9']
const names=['siteHall','siteCurve','siteApproach','siteTower','siteFrame','siteDuct','sitePark']
const near=(a,b,e=.00001)=>a.every((x,i)=>Math.abs(x-b[i])<e)
const error=[]
try{
 for(const [tag,width,height,touch] of [['gpu',1280,720],['gl',1024,576],['small',320,568,true],
                                       ['phone',393,852,true],['side',844,390,true]]){
  const page=await browser.newPage({viewport:{width,height},hasTouch:!!touch})
  page.on('pageerror',e=>error.push(e.message))
  page.on('console',m=>{if(m.type()==='error')error.push(m.text().slice(0,300))})
  const step=(elapsed=0)=>page.evaluate(async ms=>{
    await window.advanceTime(ms)
    return JSON.parse(window.render_game_to_text())
  },elapsed)
  const key=async name=>{await page.keyboard.press(name);return step()}
  const shoot=name=>page.screenshot({path:out+'/'+tag+'-'+name+'.png'})
  const select=async name=>{await page.selectOption('#camera',name);return step()}
  const press=async selector=>{
    const target=page.locator(selector)
    if(touch)await target.tap()
    else await target.click()
    return step()
  }
  try{
    await page.goto(base+'/flight.html?manual&probe&mute'+(tag==='gpu'?'':'&quality=low&backend=gl'))
    await page.waitForFunction(()=>typeof window.advanceTime==='function')
    const start=await press('#begin')
    assert.equal(start.state.boarded,false)
    await shoot('before')
    const hall=touch?await select(names[0]):await key('f')
    function audit(scene,index){
      assert.equal(scene.mode,names[index])
      assert.deepEqual(scene.state,start.state)
      assert.deepEqual(scene.events,start.events)
      assert.equal(scene.directed,false)
      assert.ok(scene.optics.vertical>20&&scene.optics.vertical<116,scene.optics.vertical)
      assert.ok(Math.hypot(...scene.eye)>900)
    }
    async function observe(scene,i){
      audit(scene,i)
      assert.match(await page.innerText('#task'),/First Pad/i)
      assert.equal(await page.isVisible('#walk'),false)
      assert.equal(await page.inputValue('#camera'),names[i])
      assert.ok(await page.isVisible('#firstBack'))
      await shoot(names[i])
      const faults=await page.evaluate(()=>{
        const faults=[]
        for(const id of ['primary','firstBack','camera','task','hint']){
          const el=document.getElementById(id)
          const r=el.getBoundingClientRect()
          if(r.width<20||r.bottom>innerHeight+.5||r.top<0||r.right>innerWidth+.5||
             r.left<0||!el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))faults.push(id)
          if(['primary','firstBack','camera'].includes(id)&&r.height<40)faults.push(id+' under 40 px')
        }
        return faults
      })
      assert.deepEqual(faults,[],tag+' UI '+faults.join(', '))
    }
    await observe(hall,0)
    const path=await page.evaluate(()=>{
      const r=document.getElementById('procedure').getBoundingClientRect()
      const upper=document.querySelector(innerWidth<=600&&innerHeight>innerWidth?'#instruments':'.clock')
      return {top:upper.getBoundingClientRect().bottom/innerHeight,bottom:r.top/innerHeight}
    })
    assert.ok(path.bottom>.61,tag+' sightline ends at '+path.bottom)
    // Original C56 P9 roof and pavement limits through the *rendered*
    // player FOV. The window must lie between the real HUD edges.
    const project=y=>.5-hall.optics.shift[1]+(y-p9.size[1]/2)/
      (2*p9.focal*Math.tan(hall.optics.vertical*Math.PI/360))
    const top=project(225),bottom=project(916)
    assert.ok(top>=path.top+.008&&bottom<=path.bottom-.008,JSON.stringify({tag,path,top,bottom}))
    const changed=await key('ArrowRight')
    assert.ok(near(changed.eye,hall.eye)&&!near(changed.optics.forward,hall.optics.forward))
    const zoomed=await key('=')
    assert.ok(zoomed.optics.vertical<hall.optics.vertical)
    const reset=await key('Home')
    assert.ok(near(reset.optics.forward,hall.optics.forward)&&reset.optics.vertical===hall.optics.vertical)
    const x=Math.floor(width/2),y=Math.round(height*(path.top+path.bottom)/2)
    if(touch){
      const cdp=await page.context().newCDPSession(page)
      const touchEvent=(type,...offsets)=>cdp.send('Input.dispatchTouchEvent',{
        type,touchPoints:offsets.map((offset,id)=>({x:x+offset,y,id}))
      })
      await touchEvent('touchStart',0)
      await touchEvent('touchMove',42)
      await touchEvent('touchEnd')
      const dragged=await step()
      assert.ok(!near(dragged.optics.forward,hall.optics.forward))
      await touchEvent('touchStart',-25,25)
      await touchEvent('touchMove',-40,40)
      await touchEvent('touchEnd')
      assert.ok((await step()).optics.vertical<dragged.optics.vertical)
      await cdp.detach()
      await key('Home')
      if(tag==='phone'){
        await page.setViewportSize({width:height,height:width})
        await page.waitForFunction(()=>innerWidth>innerHeight)
        await step()
        const rotated=await step()
        audit(rotated,0)
        assert.ok(near(rotated.eye,hall.eye)&&rotated.optics.vertical!==hall.optics.vertical)
        await page.setViewportSize({width,height})
        await page.waitForFunction(()=>innerWidth<innerHeight)
        await step()
        const restored=await step()
        assert.ok(near(restored.optics.shift,hall.optics.shift),JSON.stringify([restored.optics,hall.optics]))
      }
    }else{
      await page.mouse.move(x,y)
      await page.mouse.down()
      await page.mouse.move(x+45,y-8,{steps:3})
      await page.mouse.up()
      const dragged=await step()
      assert.ok(!near(dragged.optics.forward,hall.optics.forward))
      assert.ok(near(dragged.eye,hall.eye))
      await key('Home')
    }
    const curve=touch?await press('#primary'):await key('Enter')
    await observe(curve,1)
    const approach=touch?await press('#primary'):await key('f')
    await observe(approach,2)
    assert.ok(!near(curve.eye,approach.eye))
    const tower=touch?await press('#primary'):await key('Enter')
    await observe(tower,3)
    const side=touch?await press('#primary'):await key('f')
    await observe(side,4)
    assert.ok(!near(side.eye,tower.eye))
    const duct=touch?await press('#primary'):await key('f')
    await observe(duct,5)
    const parked=touch?await press('#primary'):await key('Enter')
    await observe(parked,6)
    assert.ok(!near(parked.eye,duct.eye))
    const distance=Math.hypot(...duct.mst.map((v,k)=>v-side.mst[k]))
    assert.ok(Math.abs(distance-166.30)<.001,distance)
    assert.ok(near(duct.mst,parked.mst))
    const loop=touch?await press('#primary'):await key('f')
    audit(loop,0)
    assert.ok(near(loop.eye,hall.eye))
    assert.ok(near(loop.mst,side.mst))
    const park=await select(names[6])
    audit(park,6)
    assert.ok(near(park.mst,parked.mst))
    const back=touch?await press('#firstBack'):await key('c')
    assert.equal(back.mode,'director')
    assert.ok(near(start.mst,back.mst))
    assert.deepEqual(start.state,back.state)
    assert.ok(near(start.eye,back.eye))
    assert.deepEqual(back.optics,start.optics)
    assert.ok(!await page.isVisible('#firstBack'))
    const direct=await select(names[1])
    audit(direct,1)
    const map=await key('4')
    assert.equal(map.mode,'map')
    assert.ok(map.map?.plan)
    const resumed=await key('4')
    audit(resumed,1)
    assert.deepEqual(resumed.optics,direct.optics)
    const again=await key('c')
    assert.ok(near(start.eye,again.eye))
    const boarded=await press('#primary')
    assert.ok(boarded.state.boarded)
    for(const name of names)assert.ok(await page.locator('#camera option[value='+name+']').isDisabled())
    assert.ok(!names.includes((await key('f')).mode))
    assert.deepEqual(error,[])
    console.log(tag,'seven camera stations, keyboard and pointer aim, return, boarding gate verified')
  }finally{await page.close()}
 }
}finally{await browser.close()}
