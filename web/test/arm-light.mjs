// Drive a real boarding. The two lighting states must preserve the pilot and lens.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {openBrowser} from './browser.mjs'
const base=process.env.BASE??'http://127.0.0.1:4326'
const out=process.env.ART??'../artifacts/arm-review'
const compare=process.env.COMPARE==='1'
await mkdir(out,{recursive:true})
const browser=await openBrowser()
const states=new Map()
try{
 for(const [tag,q] of [['gpu','high'],['gl','low&backend=gl']]){
  if(process.env.ONLY&&process.env.ONLY!==tag)continue
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  const rows=[],errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  page.on('console',msg=>{if(msg.type()==='error'||/shader error|validation error/i.test(msg.text())){
    errors.push(msg.text());console.error(msg.text().slice(0,260))
  }})
  const step=(ticks=0)=>page.evaluate(async t=>{
    await window.advanceTime(t*50)
    return JSON.parse(window.render_game_to_text())
  },ticks)
  const key=async k=>{await page.keyboard.press(k);return step()}
  const move=async(k,ticks)=>{
    await page.keyboard.down(k);await step(ticks);await page.keyboard.up(k);return step()
  }
  const snap=async(name,pair=false)=>{
    const r=await step()
    const {state,mode,eye,optics,resolution}=r
    assert.deepEqual(resolution,[1280,720])
    assert.equal(r.backend,tag==='gpu'?'WebGPU':'WebGL 2')
    const hash=createHash('sha256').update(JSON.stringify(state)).digest('hex')
    const pose={name,mode,eye,optics,resolution,tick:state.tick,hash}
    if(states.has(name))assert.deepEqual(pose,states.get(name))
    else states.set(name,pose)
    rows.push({...pose,feet:state.access.feet,travel:state.access.travel,
      inner:state.access.inner,outer:state.access.outer,lighting:r.lighting,memory:r.memory})
    await page.screenshot({path:out+'/'+tag+'-'+name+'.png'})
    if(compare&&pair){
      assert.equal(r.lighting.bloom,false)
      await page.evaluate(()=>window.sitaraIndirect(false))
      const off=await step()
      assert.deepEqual(off.state,state)
      assert.deepEqual([off.eye,off.optics,off.resolution],[eye,optics,resolution])
      assert.deepEqual(off.lighting,{...r.lighting,indirect:false})
      await page.screenshot({path:out+'/'+tag+'-'+name+'-off.png'})
      await page.evaluate(()=>window.sitaraIndirect(true))
      assert.deepEqual((await step()).lighting,r.lighting)
    }
    await writeFile(out+'/'+tag+'.json',JSON.stringify(rows,null,1))
    assert.deepEqual(errors,[])
    return r
  }
  await page.goto(base+'/flight.html?arm=1&mute&manual&probe&quality='+q)
  await page.click('#begin')
  await page.waitForSelector('#forward',{timeout:12000})
  await key('u')
  const arm=await snap('arm',true)
  assert.equal(arm.state.access.zone,'arm')
  assert.equal(arm.state.tick,'709')
  await move('a',5);await snap('side',true)
  await move('d',5);await key('t');await snap('tower')
  await key('t');await move('w',49);assert.equal((await snap('hatch')).state.access.zone,'hatch')
  await key('o');await step(40);await snap('outer')
  await step(40);await snap('open',true)
  await key('f');await snap('start')
  for(const t of [8,16,24,32]){await step(8);await snap('through'+t)}
  await step(6);await snap('seat')
  await key('t');await snap('back',true)
  await key('b');await key('o')
  for(const t of [20,30,40,60,80]){
    await step(t===30||t===40?10:20)
    await snap('door'+t,t===20||t===80)
  }
  await key('t');await key('u')
  const end=await snap('ready')
  assert.equal(end.state.access.sealed,true)
  assert.equal(end.mode,'seat')
  assert.equal(end.state.access.restraints,7)
  assert.ok(end.cabin.active)
  console.log(tag,rows.length,'views',end.state.tick,arm.state.access.feet)
  await page.close()
 }
}finally{await browser.close()}
