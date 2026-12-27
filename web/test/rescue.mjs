// Operate the boat through the ordinary recovery UI. No injected positions.
import {chromium} from 'playwright'
import check from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
const base=process.env.BASE??'http://127.0.0.1:4173'
const out=process.env.ART??'../artifacts/rescue/web'
const ticks=[246000,246479,246590,248500,249330,249685,249687,249726,249816,250077,
  250203,250220,250305,250600,256000,270500,272381,272382,272598,273800,
  274550,275050,275690,275736,275916,276095,276096,278000,280760,280841,280948,280968,280988,
  281125,281200,281228,281288,281348,281420,281488,281688,281788,281988,282288,282488]
const orders=new Map([[246000,[4]],[246479,[0]],[249687,[0]],[250305,[0]],
  [272382,[0]],[272598,[0]],[275736,[2,0]],[276096,[0]],[280841,[0]],[280948,[0]],
  [280988,[1]],[281488,[0]],[281988,[2]]])
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']})
try{
  for(const [tag,query,width,height] of [
    ['gpu','',1280,720],['gl','&quality=low&backend=gl',1024,576],
    ['touch','&quality=low',393,852],['small','&quality=low&backend=gl',320,568]]){
    if(process.env.ONLY&&!process.env.ONLY.split(',').includes(tag))continue
    const touch=width<820
    const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch})
    page.setDefaultTimeout(90000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    const shot=async n=>page.screenshot({path:out+'/'+tag+'-'+n+'.png'})
    const key=k=>page.keyboard.press(k)
    const frame=(ms=0)=>page.evaluate(async t=>{
      await window.advanceTime(t)
      return JSON.parse(window.render_game_to_text())
    },ms)
    const panel=page.locator('#returnPanel')
    const use=async i=>{
      const {state:s}=await frame()
      check.ok(s.returnDesk.options[i]?.enabled,JSON.stringify([s.tick,i,s.returnDesk.options]))
      const button=page.locator('#returnChoices button').nth(i)
      if(touch)await button.tap()
      else {await button.focus();await key('Enter')}
      const result=await frame()
      check.equal(result.state.sequence,s.sequence+1,s.tick+' '+s.returnDesk.options[i].label)
    }
    try{
      await page.goto(base+'/flight.html?manual&probe&mute'+query)
      await page.waitForFunction(()=>window.render_game_to_text&&document.querySelector('#loading').hidden)
      await key('p')
      await page.locator('#phaseList button:first-child').waitFor({state:'visible'})
      await key('6')
      await key('Enter')
      const {state,backend}=await frame()
      check.equal(state.tick,'245999')
      check.equal(backend,query.includes('backend=gl')?'WebGL 2':'WebGPU')
      let last=245999
      const views=[]
      for(const target of ticks) {
        await frame((target-last)*50)
        if(orders.has(target)) {
          if(!await panel.isVisible())await key('n')
          for(const i of orders.get(target))await use(i)
          if(await panel.isVisible())await key('n')
        }
        const {state:s,sea,fabric,rescue,eye,optics,memory}=await frame()
        check.equal(Number(s.tick),target)
        const view=s.recovery.view
        check.deepEqual(rescue.map(o=>o.id).sort(),view.poses.map(p=>p.id).sort())
        for(const actor of rescue){
          const p=view.poses.find(p=>p.id===actor.id)
          const expected=Math.hypot(...p.r.map((x,i)=>x-s.r[i]))
          check.ok(Math.abs(Math.hypot(...actor.position)-expected)<.0001)
        }
        check.equal(s.role,7)
        for(const part of ['REC.Ship','REC.Gate','REC.Bed'])check.ok(rescue.some(p=>p.id===part))
        if(view.shot){
          const box=await page.locator('#procedure').boundingBox()
          if(box&&!touch)check.ok(box.y>=height*.635,`HUD covers the tow at ${target} on ${tag} (${box.y})`)
          const boat=rescue.find(r=>r.id==='REC.Boat')
          const distance=Math.hypot(...boat.position)
          if(view.shot.subject==='boat'&&distance>100){
            check.ok(Math.abs(sea.origin+s.recovery.boat.motion.heave)<.005,'wave does not meet the boat '+sea.origin)
            check.ok(Math.hypot(...sea.shift.map((v,i)=>v-boat.position[i]))<.0001)
          }
          if(distance<40||view.shot.subject!=='boat')check.ok(Math.hypot(...sea.shift)===0)
          if(target>=272382){
            check.equal(view.shot.subject,target>=280841?'egress':target>=275736&&target<276096?'gate':'well')
          }
          check.equal(sea.craft[2],Math.max(0,s.recovery.boat.motion.surge))
        }
        if([246590,248500].includes(target)){
          const {surge,heave,trimDeg}=s.recovery.boat.motion
          check.ok(surge>8&&heave>.04&&trimDeg>3)
          check.ok(fabric.triangles[1]>700)
        }
        if(target===249685)check.equal(s.recovery.boat.motion.trimDeg,0)
        if(target>=246479)check.ok(rescue.some(r=>r.id==='REC.Boat'))
        if(target>=249687&&target<250305)check.ok(rescue.some(r=>r.id==='REC.Swimmer'))
        if(target>=250305&&target<272382)check.equal(view.lines.length,1)
        if(target>=272598&&target<275736)check.equal(view.lines.length,5)
        if(target>=250220)check.equal(s.recovery.tow.fill,1)
        if(target>=280841) {
          check.ok(rescue.some(p=>p.id==='REC.Landing'))
          check.equal(rescue.filter(p=>p.id.startsWith('REC.Suit')).length,3)
          if(target===281288)check.equal(s.recovery.egress.crew[1].onCapsule,.5)
          if(target===281788)check.equal(s.recovery.egress.crew[0].onCapsule,.5)
          if(target===282288)check.equal(s.recovery.egress.crew[2].onCapsule,.5)
          if(target===282488)check.equal(s.recovery.egress.received,7)
        }
        check.deepEqual(errors,[])
        await shot(target)
        if(!touch&&(target===246479||target===246590)) {
          await key('u')
          const angles=target===246479?[['idle-bow',445]]:[['broadside',166],['bow',480]]
          for(const [label,drag] of angles){
            await page.mouse.move(650,290)
            await page.mouse.down()
            await page.mouse.move(650-drag,330,{steps:9})
            await page.mouse.up()
            await frame()
            await shot(label)
            await key('Home')
          }
          await key('u')
          await frame()
        }
        if(!touch&&(target===274550||target===276095||target===282488)){
          await key('u')
          for(const [label,index] of target===282488?[['suit-front',14],['suit-side',15]]:target===274550?[['gallery',13]]:[['aerial',11],['quarter',12]]){
            await page.evaluate(i=>window.sitaraSurvey(i),index)
            const survey=await frame()
            check.deepEqual(survey.state,s)
            await shot(label)
          }
          await page.evaluate(()=>window.sitaraSurvey(-1))
          await key('u')
          await frame()
        }
        views.push({target,state:s,sea,fabric,rescue,eye,optics,memory})
        last=target
      }
      check.equal(views.at(-1).state.phase,'recovered')
      await writeFile(out+'/'+tag+'.json',JSON.stringify(views))
      console.log(tag,ticks.length,'shots and',views.at(-1).state.sequence,'commands through recovery')
    }catch(e){await shot('failure');console.log('Failed',tag,errors);throw e}
    finally{await page.close()}
  }
}finally{await browser.close()}
