// Operate the boat through the ordinary recovery UI. No injected positions.
import {openBrowser} from './browser.mjs'
import {execFileSync} from 'node:child_process'
import {checkQuiet,recorder} from './motion-capture.mjs'
import check from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
const base=process.env.BASE??'http://127.0.0.1:4173'
const out=process.env.ART??'../artifacts/rescue/web'
const ticks=[246000,246479,246590,248500,249539,249894,249896,249935,250025,250286,
  250412,250429,250524,250819,256000,271906,273524,273525,273740,274941,
  275704,276204,276852,276898,277078,277257,277258,279162,281922,282003,282110,282130,282150,
  282287,282362,282390,282450,282510,282582,282650,282850,282950,283150,283450,283650]
const orders=new Map([[246000,[4]],[246479,[0]],[249896,[0]],[250524,[0]],
  [273525,[0]],[273740,[0]],[276898,[2,0]],[277258,[0]],[282003,[0]],[282110,[0]],
  [282150,[1]],[282650,[0]],[283150,[2]]])
await mkdir(out,{recursive:true})
const browser=await openBrowser()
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
    const reel=process.argv.includes('--movie')&&tag==='gpu'?recorder(page,out+'/Sitara-Recovery'):null
    let recorded=0
    const spans=new Map([[249539,94],[276204,80],[282582,66],[283450,92],[283650,94]])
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
        const frames=reel?spans.get(target)??0:0
        check.ok(target-last>=frames)
        await frame((target-last-frames)*50)
        if(frames&&reel){
          // Use the same live commands. Capture the final approach to
          // each mark before operating any controls at the mark.
          if(await panel.isVisible())await key('n')
          await key('u')
          await frame()
          check.equal(await page.locator('#hud').isVisible(),false)
          for(let n=0;n<frames;n++){
            if(n%20===0)checkQuiet()
            const view=await frame(50)
            check.equal(Number(view.state.tick),target-frames+n+1)
            check.deepEqual(view.resolution,[1280,720])
            await reel.frame()
            recorded++
          }
          await key('u')
          await frame()
        }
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
          if(target>=273525){
            check.equal(view.shot.subject,target>=282003?'egress':target>=276898&&target<277258?'gate':'well')
          }
          check.equal(sea.craft[2],Math.max(0,s.recovery.boat.motion.surge))
        }
        if([246590,248500].includes(target)){
          const {surge,heave,trimDeg}=s.recovery.boat.motion
          check.ok(surge>8&&heave>.04&&trimDeg>3)
          check.ok(fabric.triangles[1]>700)
        }
        if(target===249894)check.equal(s.recovery.boat.motion.trimDeg,0)
        if(target>=246479)check.ok(rescue.some(r=>r.id==='REC.Boat'))
        if(target>=249896&&target<250524)check.ok(rescue.some(r=>r.id==='REC.Swimmer'))
        if(target>=250524&&target<273525)check.equal(view.lines.length,1)
        if(target>=273740&&target<276898)check.equal(view.lines.length,5)
        if(target>=250429)check.equal(s.recovery.tow.fill,1)
        if(target>=282003) {
          check.ok(rescue.some(p=>p.id==='REC.Landing'))
          for(const piece of ['Suit','ThighL','ThighR','BootL','BootR','KneeL','KneeR','Head','ForeL','ForeR']){
            for(let i=1;i<=3;i++)check.ok(rescue.some(p=>p.id==='REC.'+piece+i),piece+' missing at '+target)
          }
          if(target===282450)check.equal(s.recovery.egress.crew[1].onCapsule,.5)
          if(target===282950)check.equal(s.recovery.egress.crew[0].onCapsule,.5)
          if(target===283450)check.equal(s.recovery.egress.crew[2].onCapsule,.5)
          if(target===283650)check.equal(s.recovery.egress.received,7)
        }
        check.deepEqual(errors,[])
        await shot(target)
        if(!touch&&(target===277258||target===281922)){
          // An exposed basin should lose the turquoise water even if a
          // sub-millimetre film remains in the C++ well. Sample the same
          // left-hand patch as the water drains, away from the platform.
          const rgb=execFileSync('magick',[out+'/'+tag+'-'+target+'.png','-resize','640x360!',
            '-crop','80x30+88+170','+repage','-depth','8','rgb:-'])
          check.equal(rgb.length,7200)
          let delta=0
          for(let i=0;i<rgb.length;i+=3)delta+=rgb[i+1]-rgb[i]
          if(target===277258)check.ok(delta/2400>26,'Flooded well lost its water')
          else check.ok(s.recovery.well.depth<.001&&delta/2400<20,'Water stretched over an exposed floor')
        }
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
        if(!touch&&(target===275704||target===277257||target===283650)){
          await key('u')
          for(const [label,index] of target===283650?[['suit-front',14],['suit-side',15]]:target===275704?[['gallery',13]]:[['aerial',11],['quarter',12]]){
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
    finally{await reel?.close();await page.close()}
    await reel?.publish(recorded)
  }
}finally{await browser.close()}
