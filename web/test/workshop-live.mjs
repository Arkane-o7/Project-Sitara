// Real RAF flight and microphone. No manual timing flag or synthetic clock.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'
const base=process.env.BASE??'http://127.0.0.1:4185'
const dir=process.env.ART??'../artifacts/workshop-live'
await mkdir(dir,{recursive:true})
const browser=await openBrowser()
try{
  for(const tag of process.env.ONLY?.split(',')??['gl','gpu']){
    const page=await browser.newPage({viewport:{width:1280,height:720}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.stack))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
    const key=k=>page.keyboard.press(k)
    const save=async id=>{
      const data=await read()
      await page.screenshot({path:dir+'/'+tag+'-'+id+'.png'})
      await writeFile(dir+'/'+tag+'-'+id+'.json',JSON.stringify(data))
      console.log(tag,id,data.mode,data.state.time,data.state.height,data.state.pitch,data.sound.ready,data.sound.pose[14])
      return data
    }
    try{
      await page.goto(base+'/hangar.html?probe&meter&backend='+(tag==='gl'?'gl&quality=low':'gpu&quality=high'))
      await page.waitForFunction(()=>typeof window.render_game_to_text==='function')
      await page.click('#launch')
      await page.waitForFunction(()=>{
        const d=JSON.parse(window.render_game_to_text())
        return d.playing&&d.state.tick>1&&d.sound.ready
      })
      await key('F3')
      assert.ok((await read()).recording)
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.time>2)
      await key('v')
      const ground=await save('tower')
      assert.equal(ground.mode,'track')
      await page.keyboard.down('w')
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.pitch<87)
      await page.keyboard.up('w')
      const tilted=await save('tilt')
      assert.ok(!tilted.state.assisted)
      await key('v')
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.time>6)
      const mount=await save('mounted')
      assert.equal(mount.mode,'mounted')
      await key('g')
      await key('v')
      await key('4')
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.time>7.4)
      const [file]=await Promise.all([page.waitForEvent('download'),key('F3')])
      await file.saveAs(dir+'/'+tag+'-flight.webm')
      await key('Space')
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).paused)
      const paused=await save('pause')
      assert.equal(paused.mode,'chase')
      assert.equal(paused.state.assisted,true)
      await key('Space')
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.time>8.2)
      await key('3')
      await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.time>137)
      await key('1')
      const split=await save('split')
      assert.equal(split.state.solids,0)
      assert.equal(split.state.debris.length,2)
      assert.deepEqual(errors,[])
    }catch(e){
      console.error(errors)
      await page.screenshot({path:dir+'/'+tag+'-failed.png'})
      throw e
    }finally{await page.close()}
  }
}finally{await browser.close()}
