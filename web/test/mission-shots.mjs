// Open each public cinematic bookmark, start through the visible chooser,
// restore the controls and check the native state at the handoff.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {openBrowser} from './browser.mjs'
import {Quaternion,Vector3} from 'three'

const base=process.env.BASE??'http://127.0.0.1:4350'
const out=process.env.ART??'../artifacts/mission-shots'
await mkdir(out,{recursive:true})
const browser=await openBrowser()
const matches=new Map()
try{
  for(const [tag,params] of [['gpu','high'],['gl','low&backend=gl']]){
    const page=await browser.newPage({viewport:{width:1280,height:720},hasTouch:tag==='gl'})
    page.setDefaultTimeout(60000)
    const errors=[],cost=[]
    page.on('console',m=>{if(m.type()==='error'||/validation error|shader error/i.test(m.text()))errors.push(m.text())})
    page.on('pageerror',e=>errors.push(e.message))
    const advance=(ticks=0)=>page.evaluate(async n=>{
      await window.advanceTime(n*50)
      return JSON.parse(window.render_game_to_text())
    },ticks)
    for(const [id,name,at,steps] of [
      [6,'splashdown',245999,[16,130]],[1,'orbit',176595,[0]],
      [2,'entry',5088110,[5029]],[5,'descent',239938,[3000]],
      [3,'night',5106282,[112]],[4,'tow',5136220,[0]],[7,'recovery',5146158,[0]]
    ]){
      if(process.env.SCENE&&name!==process.env.SCENE)continue
      const t0=performance.now()
      await page.goto(base+'/flight.html?shot='+name+'&manual&mute&probe&quality='+params)
      const dialog=page.locator('#phasePicker')
      await dialog.waitFor({state:'visible',timeout:18000})
      assert.equal(await page.locator('#phaseList button:nth-child('+id+')').getAttribute('aria-pressed'),'true')
      const t1=performance.now()
      await page.click('#phaseFly')
      await dialog.waitFor({state:'hidden'})
      await page.waitForFunction(()=>document.querySelector('#loading').hidden)
      const initial=await advance(),t2=performance.now()
      assert.equal(Number(initial.state.tick),at)
      assert.equal(initial.backend,tag==='gpu'?'WebGPU':'WebGL 2')
      assert.equal(initial.directed,true)
      assert.deepEqual(initial.resolution,[1280,720])
      let delta=0
      for(const stop of steps){
        const v=await advance(stop-delta)
        delta=stop
        const tick=at+stop
        assert.equal(Number(v.state.tick),tick)
        if(matches.has(tick))assert.deepEqual(v.state,matches.get(tick))
        else matches.set(tick,v.state)
        if(name==='orbit'){
          // At the first sunset the Sun is almost dead astern. The directed
          // camera should see the lit service end as well as the Earth.
          const [w,x,y,z]=v.state.site
          const sun=new Vector3(...v.state.sun).applyQuaternion(new Quaternion(x,y,z,w).invert())
          const facing=-new Vector3(sun.x,sun.z,-sun.y).dot(new Vector3(...v.optics.forward))
          console.log(tag,'orbital key cosine',facing)
          assert.ok(facing>.36&&facing<.93,'lost the sunlit quarter of the orbital stack')
        }
        assert.equal(await page.locator('#hud').isVisible(),false)
        assert.equal(await page.locator('#returnPanel').isVisible(),false)
        assert.deepEqual(errors,[])
        const path=out+'/'+tag+'-'+name+'-'+stop+'.png'
        await page.screenshot({path})
        if(name==='splashdown'&&stop===16){
          // Clear strip left of the rigging. At the default exposure the
          // original gradient spans 5–7 green codes. The over-dense trial
          // spans 43 on Low and leaves bright streaks under the chutes.
          const strip=execFileSync('magick',[path,'-crop','365x25+30+100','+repage','-depth','8','rgb:-'])
          assert.equal(strip.length,365*25*3)
          const green=strip.filter((_,i)=>i%3===1)
          const span=Math.max(...green)-Math.min(...green)
          console.log(tag,'marine haze range',span)
          assert.ok(span>=9&&span<35,'Check marine bank density and exposure')
        }
        if(name==='descent'){
          const rgb=execFileSync('magick',[path,'-crop','340x90+52+606','+repage','-depth','8','rgb:-'])
          assert.equal(rgb.length,340*90*3)
          let high=0
          for(let i=4;i<rgb.length;i+=3)high+=Math.abs(rgb[i]-rgb[i-3])
          console.log(tag,'sea adjacent contrast',high/(340*90))
          assert.ok(high/(340*90)<5,'Screen-door pattern across the sea')
        }
      }
      const hold=await advance()
      if(process.env.PACE&&['splashdown','entry','orbit','recovery'].includes(name)){
        const intervals=await page.evaluate(async()=>{
          const series=[]
          for(let i=0;i<=120;i++){
            const t=await new Promise(r=>requestAnimationFrame(r))
            await window.advanceTime(0)
            if(i>=20)series.push(t)
          }
          return series.slice(1).map((x,i)=>x-series[i]).sort((a,b)=>a-b)
        })
        cost.push({name,intervals,ms:[49,94,98].map(i=>intervals[i]),load:t1-t0,prepare:t2-t1,
          resolution:hold.resolution,memory:hold.memory})
      }
      // A touch on the canvas already releases the director on pointerdown.
      if(tag==='gl')await page.touchscreen.tap(640,360)
      else{
        await page.keyboard.press('u')
        await page.keyboard.press('p')
      }
      const restored=await advance()
      assert.equal(await page.locator('#hud').isVisible(),true)
      assert.equal(restored.directed,false)
      assert.deepEqual(restored.state,hold.state)
      assert.deepEqual(errors,[])
      console.log(tag,name,hold.state.tick,hold.mode,'live controls restored')
    }
    await writeFile(out+'/'+tag+'.json',JSON.stringify(cost,null,2))
    await page.close()
  }
}finally{await browser.close()}
