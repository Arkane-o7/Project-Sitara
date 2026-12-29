// Replay a real boarding one pilot step at a time with normal exposure.
// Optional silent recording pipes the frames directly to ffmpeg.
import {openBrowser} from './browser.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import {checkQuiet,recorder} from './motion-capture.mjs'
import assert from 'node:assert/strict'
const base=process.env.BASE??'http://127.0.0.1:4329'
const out=process.env.ART??'../artifacts/arm-motion'
const movie=process.argv.includes('--movie')
await mkdir(out,{recursive:true})
const browser=await openBrowser()
try{
 for(const [tag,quality] of [['gpu','high'],['gl','low&backend=gl']]){
  if(process.env.ONLY&&process.env.ONLY!==tag)continue
  const page=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'no-preference'})
  const errors=[],log=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  const advance=(dt=0)=>page.evaluate(async t=>{
    await window.advanceTime(t)
    const {state:s,eye,lighting,mode,resolution,cabin,backend}=JSON.parse(window.render_game_to_text())
    return {tick:Number(s.tick),feet:s.access.feet,cover:s.access.travel,slide:lighting.slide,passage:lighting.passage,door:s.access.door,sealed:s.access.sealed,
      paused:s.paused,eye,exposure:lighting.exposure,mode,resolution,painted:cabin.painted,backend}
  },dt)
  async function begin(){
    await page.goto(base+'/flight.html?arm=1&manual&probe&mute&quality='+quality)
    await page.click('#begin')
    await page.waitForSelector('#forward')
    await page.keyboard.press('u')
    const f=await advance()
    assert.equal(f.tick,709)
    assert.equal(f.backend,tag==='gpu'?'WebGPU':'WebGL 2')
    assert.deepEqual(f.resolution,[1280,720])
    return f
  }
  const key=async k=>{await page.keyboard.press(k);return advance()}
  const first=await begin()
  const capture=movie&&tag==='gpu'
  const ff=capture?recorder(page,out+'/Sitara-Boarding'):null
  let tick=first.tick
  let closeStart
  const run=async(n,k)=>{
    if(k)await page.keyboard.down(k)
    let f
    for(let i=0;i<n;i++){
      if(!(log.length%20))checkQuiet()
      f=await advance(50)
      assert.equal(f.tick,++tick)
      log.push(f)
      await ff?.frame()
    }
    if(k){await page.keyboard.up(k);await advance()}
    return f
  }
  try{
    await run(10)
    await run(5,'a')
    await run(7)
    const returned=await run(5,'d')
    assert.ok(Math.abs(returned.feet[0]-first.feet[0])<.001)
    await run(49,'w')
    await key('o')
    await run(32)
    const held=await key('Space')
    assert.ok(held.paused)
    assert.deepEqual(await advance(1250),held)
    await key('Space')
    assert.equal((await run(48)).cover,1)
    const start=await key('f')
    const seat=await run(40)
    assert.ok(Math.hypot(...seat.eye.map((x,i)=>x-start.eye[i]))>1)
    await key('t')
    await run(12)
    await key('b');await key('o')
    closeStart=log.length-1
    const seal=await run(80)
    assert.equal(seal.sealed,true)
    assert.ok(seal.exposure>seat.exposure&&seat.exposure>first.exposure)
    await key('t')
    const final=await run(14)
    assert.ok(Math.abs(final.painted-final.tick)<=1)
    assert.deepEqual(errors,[])
    await writeFile(out+'/'+tag+'.json',JSON.stringify(log))
  }finally{await ff?.close()}
  await ff?.publish(log.length)
  // Keep the crew in their seats. Run the pilot's two interlocked covers
  // back through every position and compare the same local light paths.
  await key('t')
  const reverse=[]
  for(const direction of [1,-1]){
    const begin=await key('o')
    assert.equal(begin.door,direction)
    for(let i=1;i<=80;i++){
      if(i%20===0)checkQuiet()
      const f=await advance(50)
      const match=log[closeStart+(direction===1?80-i:i)]
      assert.deepEqual([f.cover,f.slide,f.passage,f.exposure],
        [match.cover,match.slide,match.passage,match.exposure])
      reverse.push(f)
    }
  }
  assert.ok(reverse[79].passage>0&&reverse.at(-1).sealed&&reverse.at(-1).passage===0)
  await writeFile(out+'/'+tag+'-reopen.json',JSON.stringify(reverse))
  // Return over the lift threshold. Reduced motion enters without a fly-through.
  await page.emulateMedia({reducedMotion:'reduce'})
  await begin()
  await key('t')
  await page.keyboard.down('w')
  const lift=await advance(6000)
  await page.keyboard.up('w');await advance()
  assert.ok(lift.feet[1]>11)
  await key('t')
  await page.keyboard.down('w')
  await advance(8100)
  await page.keyboard.up('w');await advance()
  await key('o')
  assert.equal((await advance(4000)).cover,1)
  const immediate=await key('f')
  const settled=await advance(2000)
  assert.equal(immediate.mode,'seat')
  // These poses use different inertial origins 40 ticks apart. Allow
  // sub-nanometre roundoff in the ECI to local quaternion composition.
  const drift=Math.hypot(...immediate.eye.map((x,i)=>x-settled.eye[i]))
  assert.ok(drift<1e-9,'Unexpected camera travel in reduced motion '+drift)
  assert.deepEqual(errors,[])
  console.log(tag,log.length,'ticks, pause, return walk, adaptive seal, reopen and reduced motion passed')
  await page.close()
 }
}finally{await browser.close()}
