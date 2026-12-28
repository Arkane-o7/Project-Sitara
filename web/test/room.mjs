// Exercise room cameras, real controller inputs and cabin handoff.
import {openBrowser} from './browser.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/verify/room-web'
const browser=await openBrowser()
await mkdir(out,{recursive:true})
try{
  for(const [tag,w,h,touch] of [['gpu',1280,720,false],['gl',1024,576,false],['phone',393,852,true],
      ['small',320,568,true],['side',844,390,true],['short',568,320,true]]){
    if(process.env.ONLY&&!process.env.ONLY.split(',').includes(tag))continue
    const page=await browser.newPage({viewport:{width:w,height:h},hasTouch:touch,isMobile:touch})
    const errors=[]
    page.on('pageerror',err=>errors.push(err.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    const state=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
    const frame=async(ticks=0)=>{await page.evaluate(dt=>window.advanceTime(dt),ticks*50);return (await state()).state}
    const click=async s=>{await page.locator(s)[touch?'tap':'click']({timeout:3800});return frame()}
    const key=async(k,s)=>{if(touch&&s)return click(s);await page.keyboard.press(k);return frame()}
    async function photo(name) {
      const {room,state:f}=await state()
      const path=out+'/'+tag+'-'+name
      await page.screenshot({path:path+'.png'})
      await writeFile(path+'.json',JSON.stringify({room,state:f})+'\n')
      if(room){
        assert.equal(room.desks,38)
        assert.equal(room.chairs,76)
        assert.ok(room.agents>=24)
        assert.equal(room.tick,f.range.packet?.tick??null)
        assert.equal(room.stale,!f.range.fresh)
        assert.equal(room.link,f.range.contact)
        assert.equal(room.hold,f.hold)
        assert.equal(room.veto,f.range.veto)
        assert.equal(room.belts,f.range.packet?.belts??null)
        assert.equal(room.approved,f.range.approved)
      }
    }
    await page.goto(base+'/flight.html?manual&probe'+(tag==='gpu'?'':'&backend=gl&quality=low'))
    await page.locator('#begin').waitFor({timeout:20000})
    await click('#begin')
    await frame(13)
    await key('k','#missionControl')
    assert.equal((await state()).state.role,2)
    assert.equal(await page.locator('#openRoom').count(),1,'room entrance missing')
    await click('#openRoom')
    await page.locator('#controlHall:not([hidden])').waitFor({timeout:12000})
    await frame(8)
    assert.equal((await state()).room.view,'gallery')
    await photo('gallery')
    await key('p','#poll')
    await frame(55)
    assert.equal((await state()).room.approved,30)
    const place=async name=>{
      await page.locator('#roomPlace').selectOption(name)
      await frame()
      assert.equal((await state()).room.view,name)
      await photo(name)
    }
    await place('director')
    const a=(await state()).room.aim
    await key('ArrowLeft')
    assert.notDeepEqual((await state()).room.aim,a)
    await key('Home','#roomReset')
    assert.deepEqual((await state()).room.aim,a)
    if(!touch){
      await place('aisle')
      await place('wall')
      await place('front')
      await key('u')
      await photo('clean')
      await key('u')
    }
    await key('b','#openRoom')
    assert.equal((await state()).room,null)
    await key('k','#toCrew')
    await frame(15)
    await key('Enter','#primary')
    await frame(6)
    await key('Enter','#primary')
    await frame(14)
    if(touch)await page.locator('#camera').selectOption('seat')
    else await key('x')
    await key('k','#missionControl')
    await key('b','#openRoom')
    await frame(12)
    assert.equal((await state()).room.belts,7)
    await key('p','#poll')
    await frame(54)
    assert.ok((await state()).state.range.cleared)
    await key('Enter','#authorize')
    await frame(415)
    await key('e','#toOther')
    assert.equal((await state()).room.view,'vehicle')
    await frame(45)
    await key('n','#veto')
    await frame(8)
    await photo('veto')
    assert((await state()).room.hold)
    await frame(14)
    await key('r','#review')
    await frame(8)
    await key('d','#toOther')
    assert.equal((await state()).room.view,'director')
    await frame(30)
    await key('p','#poll')
    await frame(54)
    await photo('release')
    await key(' ','#deskPause')
    const stopped=(await state()).state.tick
    await frame(24)
    assert.equal((await state()).state.tick,stopped)
    await key(' ','#deskPause')
    await key('k','#toCrew')
    const cabin=await state()
    assert.equal(cabin.room,null)
    assert.equal(cabin.mode,'seat')
    assert.ok(cabin.state.hold)
    await photo('seat')
    if(!touch){
      await key('k')
      await key('b')
      await frame(43)
      await key('h')
      assert(!(await state()).state.hold)
      await frame(831)
      assert((await state()).state.releaseTick)
      await photo('airborne')
      await frame(13600)
      const blocked=(await state()).room
      assert.equal(blocked.link,false)
      assert.ok(blocked.stale)
      await photo('out')
      await frame(1400)
      const old=await state()
      assert.equal(old.room.tick,blocked.tick)
      assert.equal(old.state.range.plot.length,0)
      assert.notEqual(old.room.met,blocked.met)
      await photo('expired')
    }
    assert.deepEqual(errors,[])
    await page.close()
    console.log(tag,'live room, desk, camera, readiness, restraint, veto, pause and cabin passed')
  }
}finally{await browser.close()}
