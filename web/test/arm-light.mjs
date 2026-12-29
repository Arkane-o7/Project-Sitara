// Drive a real boarding. The two lighting states must preserve the pilot and lens.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {openBrowser} from './browser.mjs'
const base=process.env.BASE??'http://127.0.0.1:4329'
const out=process.env.ART??'../artifacts/arm-review'
const compare=process.env.PATH_ONLY!=='1'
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
      if(['back','door80'].includes(name)){
        await page.evaluate(()=>window.sitaraWorkLights(false))
        assert.equal((await step()).lighting.passage,0)
        await page.screenshot({path:out+'/'+tag+'-'+name+'-dark.png'})
        await page.evaluate(()=>window.sitaraWorkLights(true))
        assert.deepEqual((await step()).lighting,r.lighting)
      }
    }
    await writeFile(out+'/'+tag+'.json',JSON.stringify(rows,null,1))
    assert.deepEqual(errors,[])
    return r
  }
  const cost=[]
  const start=performance.now()
  await page.goto(base+'/flight.html?arm=1&mute&manual&probe&exposure=1&bloom=0&quality='+q)
  await page.click('#begin')
  await page.waitForSelector('#forward',{timeout:12000})
  const readyMs=Math.round(performance.now()-start)
  await key('u')
  const arm=await snap('arm',true)
  assert.equal(arm.state.access.zone,'arm')
  assert.equal(arm.state.tick,'709')
  if(process.env.TIMING)for(const indirect of [false,true]){
    const run=await page.evaluate(async on=>{
      window.sitaraIndirect(on)
      const frame=()=>new Promise(resolve=>requestAnimationFrame(()=>resolve(performance.now())))
      const times=[]
      let last=await frame()
      for(let i=-36;i<120;i++){
        await window.advanceTime(0)
        const now=await frame()
        if(i>=0)times.push(now-last)
        last=now
      }
      return times
    },indirect)
    const sample=await step()
    const sorted=run.slice().sort((a,b)=>a-b)
    const [p50,p95,p99]=[.5,.95,.99].map(p=>+sorted[Math.ceil(p*sorted.length)-1].toFixed(2))
    console.log({tag,indirect,p50,p95,p99,readyMs,bakeMs:sample.lighting.bakeMs,bytes:sample.memory.total})
    cost.push({indirect,p50,p95,p99,readyMs,run,lighting:sample.lighting,memory:sample.memory})
    await writeFile(out+'/'+tag+'-cost.json',JSON.stringify(cost))
  }
  if(compare){
    await page.evaluate(()=>window.sitaraSurvey(38))
    await snap('below',true)
    await page.evaluate(()=>window.sitaraSurvey(-1))
  }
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
  if(compare){
    const pixels=(name,x=0,y=0,w=1280,h=720)=>execFileSync('magick',[
      out+'/'+tag+'-'+name+'.png','-crop',w+'x'+h+'+'+x+'+'+y,'+repage','-depth','8','rgb:-'
    ],{maxBuffer:4e6})
    const change=(name,x,y,w,h,other=name+'-off')=>{
      const a=pixels(name,x,y,w,h),b=pixels(other,x,y,w,h)
      let red=0,blue=0,bright=0
      for(let i=0;i<a.length;i+=3){
        red+=a[i]-b[i];blue+=a[i+2]-b[i+2]
        bright+=a[i]-b[i]>1?1:0
      }
      return {red:red/(w*h),blue:blue/(w*h),bright}
    }
    const rail=change('arm',0,500,259,190)
    const hand=change('arm',745,515,127,74)
    const source=change('arm',328,12,24,13)
    const skin=change('arm',586,206,112,100)
    const recess=change('below',410,15,460,155)
    const open=change('back',330,480,611,126,'back-dark')
    console.log(tag,{rail,hand,source,skin,recess,open})
    assert.ok(rail.bright>1000&&rail.red>rail.blue&&hand.bright>100)
    assert.ok(source.bright===0&&skin.bright===0&&recess.red<rail.red*.4)
    assert.ok(open.red>20)
    assert.ok(pixels('door80').equals(pixels('door80-dark')),'External lamp leaking through seal')
    assert.ok(pixels('door80').equals(pixels('door80-off')),'Indirect through seal')
    const sill=name=>{
      const a=pixels(name,330,500,630,100)
      let n=0
      for(let i=0;i<a.length;i+=3)if(a[i]>183&&a[i]-a[i+2]>30)n++
      return n
    }
    const strip=['back','door20','door30','door40','door80'].map(sill)
    console.log(tag,'sill',strip)
    assert.ok(strip[0]>strip[1]&&strip[1]>strip[2]&&strip[2]>=strip[3]&&strip[4]===0)
  }
  await page.close()
 }
}finally{await browser.close()}
