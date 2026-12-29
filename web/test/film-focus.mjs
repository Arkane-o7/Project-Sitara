// Compare raw preview pixels from the same lens, flight and camera pose.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {openBrowser} from './browser.mjs'
const out=process.env.ART??'../artifacts/film-focus'
const base=process.env.BASE??'http://127.0.0.1:4185'
const browser=await openBrowser()
await mkdir(out,{recursive:true})
try{
  for(const tier of ['gpu','gl']){
    if(process.env.ONLY&&process.env.ONLY!==tier)continue
    const page=await browser.newPage({viewport:{width:1440,height:900},acceptDownloads:true})
    const errors=[]
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
    page.on('console',e=>{if(e.type()==='error'||/shader error|validation error/i.test(e.text())){
      errors.push(e.text());console.error(e.text().slice(0,500))
    }})
    const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
    const input=async(id,num)=>{
      const box=page.locator('#film'+id)
      await box.fill(String(num),{timeout:4500})
      await box.press('Enter')
    }
    const wait=t=>page.waitForFunction(t=>window.render_game_to_text&&JSON.parse(window.render_game_to_text()).presented===String(t),t,{timeout:22000})
    const seek=async t=>{await input('Tick',t);await wait(t)}
    const still=async name=>{
      const next=page.waitForEvent('download',{timeout:10000})
      await page.click('#filmStill')
      const path=out+'/'+tier+'-'+name+'.png'
      await (await next).saveAs(path)
      const gray=execFileSync('magick',[path,'-colorspace','Gray','-depth','8','gray:-'],{maxBuffer:4e6})
      const {width:w,height:h}=await page.locator('canvas').evaluate(c=>({width:c.width,height:c.height}))
      assert.equal(gray.length,w*h)
      let edge=0,energy=0,n=0
      for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
        const i=x+y*w
        edge+=Math.abs(gray[i+1]+gray[i-1]+gray[i+w]+gray[i-w]-4*gray[i])
        energy+=gray[i]
        n++
      }
      return {edge:edge/n,luma:energy/n,gray}
    }
    await page.goto(base+'/flight.html?film=launch&probe&mute&'+(tier==='gl'?'backend=gl&quality=low':'quality=high'))
    await wait(1200)
    const start=await read()
    await input('Focal',50)
    await page.click('#filmFocusFields summary')
    const deep=await still('deep')
    await input('Exposure',-1)
    const deepDark=await still('deep-dark')
    console.log(tier,'deep exposure',deep.luma,deepDark.luma)
    assert(deepDark.luma<deep.luma*.85,'Exposure must also work at deep focus')
    await page.click('#filmUndo')
    await page.selectOption('#filmIris','2',{timeout:4500})
    await input('Focus',80)
    const sharp=await still('far')
    await page.click('#keyPose')
    await input('Focus',3)
    const soft=await still('near')
    assert.deepEqual((await read()).state,start.state)
    assert(sharp.edge>soft.edge*1.5,tier+' focus contrast '+sharp.edge+' / '+soft.edge)
    await page.click('#filmUndo')
    assert.equal((await read()).film.focus,80)
    const restored=await still('undo')
    assert(sharp.gray.equals(restored.gray),'undo must restore initial focus')
    await seek(1240)
    await input('Focus',3)
    await page.click('#keyPose')
    await seek(1220)
    const mid=await read()
    assert(Math.abs(mid.film.focus-2/(1/3+1/80))<1e-6)
    const key=await still('mid')
    await page.click('#filmSave')
    await page.reload()
    await wait(1200)
    await page.click('#filmLibrary')
    await page.locator('#filmProjects [data-open]').first().click()
    await wait(1220)
    const opened=await still('opened')
    assert(key.gray.equals(opened.gray),'reconstructed image must match')
    await page.click('#filmFocusFields summary')
    await input('Exposure',-1)
    const dark=await still('dark')
    assert(dark.luma<opened.luma*.85)
    await page.click('#filmUndo')
    await page.selectOption('#filmSensor','24')
    assert((await read()).optics.vertical<mid.optics.vertical)
    await page.click('#filmUndo')
    assert.deepEqual((await read()).optics,mid.optics)
    await page.screenshot({path:out+'/'+tier+'-panel.png'})
    assert.deepEqual(errors,[])
    const proof={deep:deep.luma,deepDark:deepDark.luma,sharp:sharp.edge,soft:soft.edge,luma:opened.luma,dark:dark.luma,mid:mid.film.focus}
    await writeFile(out+'/'+tier+'.json',JSON.stringify(proof))
    console.log(tier,JSON.stringify(proof))
    await page.close()
  }
}finally{await browser.close()}
