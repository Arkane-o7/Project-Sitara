// Operate the boat through the ordinary recovery UI. No injected positions.
import {chromium} from 'playwright'
import check from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
const base=process.env.BASE??'http://127.0.0.1:4173'
const out=process.env.ART??'../artifacts/rescue/web'
const ticks=[246001,246480,246591,248500,249305,249660,249662,249701,249791,250052,
  250178,250195,250278,250573,256000,270500,272118,272119,272334,273535,
  274285,274785,275425,275471,275651,275830,275831,277735,280495,280576,280683,280703,280723,
  280860,280935,280963,281023,281083,281155,281223,281423,281523,281723,282023,282223]
const orders=new Map([[246001,[4]],[246480,[0]],[249662,[0]],[250278,[0]],
  [272119,[0]],[272334,[0]],[275471,[2,0]],[275831,[0]],[280576,[0]],[280683,[0]],
  [280723,[1]],[281223,[0]],[281723,[2]]])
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
      check.equal(state.tick,'246000')
      check.equal(backend,query.includes('backend=gl')?'WebGL 2':'WebGPU')
      let last=246000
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
          if(target>=272119){
            check.equal(view.shot.subject,target>=280576?'egress':target>=275471&&target<275831?'gate':'well')
          }
          check.equal(sea.craft[2],Math.max(0,s.recovery.boat.motion.surge))
        }
        if([246591,248500].includes(target)){
          const {surge,heave,trimDeg}=s.recovery.boat.motion
          check.ok(surge>8&&heave>.04&&trimDeg>3)
          check.ok(fabric.triangles[1]>700)
        }
        if(target===249660)check.equal(s.recovery.boat.motion.trimDeg,0)
        if(target>=246480)check.ok(rescue.some(r=>r.id==='REC.Boat'))
        if(target>=249662&&target<250278)check.ok(rescue.some(r=>r.id==='REC.Swimmer'))
        if(target>=250278&&target<272119)check.equal(view.lines.length,1)
        if(target>=272334&&target<275471)check.equal(view.lines.length,5)
        if(target>=250195)check.equal(s.recovery.tow.fill,1)
        if(target>=280576) {
          check.ok(rescue.some(p=>p.id==='REC.Landing'))
          check.equal(rescue.filter(p=>p.id.startsWith('REC.Suit')).length,3)
          if(target===281023)check.equal(s.recovery.egress.crew[1].onCapsule,.5)
          if(target===281523)check.equal(s.recovery.egress.crew[0].onCapsule,.5)
          if(target===282023)check.equal(s.recovery.egress.crew[2].onCapsule,.5)
          if(target===282223)check.equal(s.recovery.egress.received,7)
        }
        check.deepEqual(errors,[])
        await shot(target)
        if(!touch&&(target===246480||target===246591)) {
          await key('u')
          const angles=target===246480?[['idle-bow',445]]:[['broadside',166],['bow',480]]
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
        if(!touch&&(target===274285||target===275830||target===282223)){
          await key('u')
          for(const [label,index] of target===282223?[['suit-front',14],['suit-side',15]]:target===274285?[['gallery',13]]:[['aerial',11],['quarter',12]]){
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
