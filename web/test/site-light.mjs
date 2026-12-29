// Inspect the stationary apron, plume passage and the two independent fades.
// Survey lenses use installed metres. Nothing here writes a pilot state.
import {openBrowser} from './browser.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
const base=process.env.BASE??'http://127.0.0.1:4327'
const out=process.env.ART??'../artifacts/site-review'
const before=!!process.env.BEFORE
await mkdir(out,{recursive:true})
const br=await openBrowser()
const poses=new Map()
try{
 for(const [tag,q] of [['gpu','high'],['gl','low&backend=gl']]){
  if(process.env.ONLY&&process.env.ONLY!==tag)continue
  const p=await br.newPage({viewport:{width:1280,height:720}})
  const errs=[],log=[]
  p.on('pageerror',e=>errs.push(e.message))
  p.on('console',m=>{if(m.type()==='error'||/shader error|validation error/i.test(m.text()))errs.push(m.text())})
  await p.goto(base+'/flight.html?manual&probe&mute&exposure=1&bloom=0&quality='+q)
  const tick=t=>p.evaluate(async t=>{
    const read=()=>JSON.parse(window.render_game_to_text())
    await window.advanceTime(t?(t-Number(read().state.tick))*50:0)
    return read()
  },t)
  const lens=(i,x=0)=>p.evaluate(([i,x])=>window.sitaraSurvey(i,x),[i,x])
  const path=name=>out+'/'+tag+'-'+name+'.png'
  const shot=async name=>{
    const r=await tick()
    assert.equal(r.backend,tag==='gpu'?'WebGPU':'WebGL 2')
    assert.deepEqual(r.resolution,[1280,720])
    assert.equal(r.lighting.exposure,1)
    assert.equal(r.lighting.bloom,false)
    const pose={eye:r.eye,optics:r.optics,tick:r.state.tick}
    if(poses.has(name))assert.deepEqual(poses.get(name),pose)
    else poses.set(name,pose)
    await p.screenshot({path:path(name)})
    assert.deepEqual(errs,[])
    log.push({name,...pose,lighting:r.lighting,plume:r.plume,mode:r.mode})
    await writeFile(out+'/'+tag+'.json',JSON.stringify(log))
    return r
  }
  for(const id of ['begin','primary','primary','primary']){
    await p.click('#'+id)
    await tick()
  }
  await p.keyboard.press('p');await p.keyboard.press('u')
  await p.evaluate(()=>document.activeElement.blur())
  const ref=await tick(1189)
  for(const wet of before?[0]:[0,1]){
    if(!before)await p.evaluate(w=>window.sitaraWet(w),wet)
    const stage=wet?'wet':'dry'
    for(const [i,name] of [[35,'front'],[36,'side'],[37,'walk']]){
      await lens(i)
      const r=await shot(stage+'-'+name)
      assert.deepEqual(r.state,ref.state)
      if(!before)assert.equal(r.lighting.wet,wet)
    }
    for(let k=1;k<=40;k++){
      const dx=2*Math.sin(Math.PI*k/20)
      await lens(37,dx)
      if(k===10||k===30)await shot(stage+'-'+(k===10?'east':'west'))
      await p.evaluate(()=>new Promise(requestAnimationFrame))
    }
  }
  if(!before)await p.evaluate(()=>window.sitaraWet(null))
  await lens(39)
  for(const t of [1198,1203,1213,1239,1288]){
    await tick(t)
    const {plume}=await shot('side-'+t)
    if(!before){
      assert.ok(Math.abs(plume.deck+plume.ducts[0]+plume.ducts[1]-plume.lamp)<.00001)
      assert.equal(plume.ducts[0],plume.ducts[1])
      if(t===1198)assert.equal(plume.lamp,0)
      if(t===1213)assert.ok(plume.ducts[0]>0&&plume.counts[2]>0)
    }
  }
  await lens(-1)
  await shot('boost')
  const still=await tick(1360)
  await shot('all')
  for(const [land,trees,name] of [[false,true,'no-land-fade'],[true,false,'no-tree-fade'],[true,true,'restored']]){
    await p.evaluate(([a,b])=>window.sitaraFades(a,b),[land,trees])
    const r=await shot(name)
    assert.deepEqual(r.state,still.state)
    assert.deepEqual(r.optics,still.optics)
  }
  const pixels=n=>execFileSync('magick',[path(n),'-depth','8','rgb:-'],{maxBuffer:4e6})
  const all=pixels('all')
  for(const name of ['no-land-fade','no-tree-fade','restored']){
    const b=pixels(name)
    let n=0,edges=0
    for(let i=1;i<b.length;i+=3){
      if(Math.abs(all[i]-b[i])>2)n++
      if(i>3&&Math.abs(all[i]-all[i-3])>12&&Math.abs(b[i]-b[i-3])<6)edges++
    }
    console.log(tag,name,'changed green',n,'strong edges removed',edges)
    if(name==='no-tree-fade'&&!before)assert.ok(edges<(tag==='gpu'?4200:1600),'Foliage stipple returned')
    if(name==='restored')assert.ok(all.equals(b))
  }
  for(let k=1;k<=96;k++){
    const yaw=.12*Math.sin(k*Math.PI/48)
    await p.evaluate(y=>{window.sitaraPan(y);return new Promise(requestAnimationFrame)},yaw)
    if([24,48,72,96].includes(k)){
      const r=await shot('pan'+k)
      assert.equal(r.state.tick,'1360')
      if(k%48)assert.notDeepEqual(r.eye,still.eye)
    }
  }
  await tick(2185);await shot('cut')
  if(!before){
    for(const t of [120000,124000,124500,128000]){
      await tick(t)
      const r=await shot('port-'+t)
      assert.equal(r.mode,t===124000||t===124500?'right':'chase')
      if(t===124000){
        await p.locator('canvas[aria-label^="Flight view"]').focus()
        await p.keyboard.press('ArrowLeft')
        const manual=await tick()
        assert.equal(manual.directed,false)
        assert.deepEqual(manual.state,r.state)
        await p.keyboard.press('p');await tick()
      }
    }
    const a=pixels('dry-walk'),b=pixels('wet-walk')
    let n=0
    for(let i=3*1280*490;i<a.length;i+=3)if(Math.abs(a[i]-b[i])>6)n++
    console.log(tag,'changed pavement',n)
    assert.ok(n>4000)
  }
  console.log(tag,log.length,'views')
  await p.close()
 }
}finally{await br.close()}
