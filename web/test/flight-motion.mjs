// Sample exactly one 50 ms pilot tick per frame in each shot. Use the
// regular selectors for the two later rehearsals. No edits to flight state.
import {openBrowser} from './browser.mjs'
import {checkQuiet,recorder} from './motion-capture.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

const base=process.env.BASE??'http://127.0.0.1:4329'
const out=process.env.ART??'../artifacts/flight-motion'
await mkdir(out,{recursive:true})
const br=await openBrowser()
const match=new Map()
try{
 for(const [tag,q] of [['gpu','high'],['gl','low&backend=gl']]){
  if(process.env.ONLY&&process.env.ONLY!==tag)continue
  const p=await br.newPage({viewport:{width:1280,height:720}})
  const errors=[],log=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error'||/shader error|validation error/i.test(m.text()))errors.push(m.text())})
  const open=()=>p.goto(base+'/flight.html?manual&probe&mute&quality='+q)
  const advance=target=>p.evaluate(async target=>{
    const read=()=>JSON.parse(window.render_game_to_text())
    const ms=target===undefined?0:50*(target-Number(read().state.tick))
    if(ms<0)throw Error('Cannot rewind a live flight')
    await window.advanceTime(ms)
    const {state:f,backend,resolution,mode,directed,sea,lighting,plume,fabric,eye}=read()
    return {tick:+f.tick,phase:f.phase,eye,r:f.r,mode,directed,backend,resolution,exposure:lighting.exposure,
      wet:lighting.wet,deck:plume.deck,ducts:plume.ducts,flux:plume.lamp,water:sea.visible,lines:fabric.objects}
  },target)
  const capture=process.argv.includes('--both-movies')||process.argv.includes('--movie')&&tag==='gpu'
  const clip=capture?recorder(p,out+'/Sitara-Flight'+(tag==='gl'?'-Low':'')):null
  async function shot(name,t,n,move){
    assert.equal(await p.locator('#hud').isVisible(),false)
    for(let i=0;i<n;i++){
      if(i%20===0)checkQuiet()
      if(move)await move(i)
      const f=await advance(t+i)
      assert.equal(f.tick,t+i)
      assert.equal(f.backend,tag==='gpu'?'WebGPU':'WebGL 2')
      assert.deepEqual(f.resolution,[1280,720])
      assert.equal(f.exposure,f.directed?1.055:1)
      assert.ok(Math.abs(f.deck+f.ducts[0]+f.ducts[1]-f.flux)<1e-5)
      if(f.tick===1213)assert.ok(f.ducts.every(n=>n>0))
      if(f.tick===1288)assert.deepEqual(f.ducts,[0,0])
      if(name==='window')assert.equal(f.mode,'right')
      if(f.tick===245960)assert.ok(f.lines>=2)
      if(f.tick===246040)assert.equal(f.water,true)
      const key=name+i,pose=[f.tick,f.mode,f.r,f.eye]
      if(match.has(key))assert.deepEqual(pose,match.get(key))
      else match.set(key,pose)
      log.push({name,...f})
      if(i===Math.floor(n/2))await p.screenshot({path:out+'/'+tag+'-'+name+'.png'})
      await clip?.frame()
      assert.deepEqual(errors,[])
    }
    console.log(tag,name,t,t+n-1,log.at(-1).mode)
  }
  const key=k=>p.keyboard.press(k)
  try{
    await open()
    for(const id of ['begin','primary','primary','primary']){
      await p.click('#'+id)
      await advance()
    }
    await key('p');await key('u')
    await p.evaluate(()=>document.activeElement.blur())
    // Two passes of the same walking-height tracking move, before liftoff.
    for(const wet of [0,1]){
      await p.evaluate(w=>window.sitaraWet(w),wet)
      await shot(wet?'wet':'dry',wet?1120:1060,60,i=>
        p.evaluate(x=>window.sitaraSurvey(37,x),-1.75+3.5*i/59))
    }
    await p.evaluate(()=>{window.sitaraWet(null);window.sitaraSurvey(39)})
    await shot('side',1180,70)
    await p.evaluate(()=>window.sitaraSurvey(-1))
    await shot('rise',1250,110)
    await shot('canopy',1360,75,i=>p.evaluate(a=>window.sitaraPan(a),.07*Math.sin(2*Math.PI*i/74)))
    await p.evaluate(()=>window.sitaraPan(0))
    await shot('cloud',2070,60)
    await shot('separation',4560,80)
    if(process.argv.includes('--full'))await shot('earth',29950,100)
    await shot('window',124000,60)
    for(const [start,name,t,n] of [[2,'entry',5093099,80],[5,'splash',245944,110]]){
      await open()
      for(const id of ['#chooseStart','#phaseList button:nth-child('+start+')','#phaseFly'])await p.click(id)
      await advance()
      if(await p.locator('#returnPanel').isVisible())await key('n')
      await key('u')
      await advance()
      if(start===5&&process.argv.includes('--full'))await shot('mains',242900,74)
      await shot(name,t,n)
      if(start===5&&process.argv.includes('--full'))await shot('afloat',t+n,90)
    }
    await writeFile(out+'/'+tag+'.json',JSON.stringify(log))
  }finally{await clip?.close()}
  await clip?.publish(log.length)
  await p.close()
 }
}finally{await br.close()}
