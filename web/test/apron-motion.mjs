// Watch the same anchor before and after the live rollout. The mobile
// pedestal must follow the pilot even when the camera stays on the apron.
import {openBrowser} from './browser.mjs'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
const base=process.env.BASE??'http://127.0.0.1:4329'
const out=process.env.ART??'../artifacts/apron-roll'
await mkdir(out,{recursive:true})
const br=await openBrowser()
try{
 for(const [tag,q] of [['gpu','high'],['gl','low&backend=gl']]){
  const p=await br.newPage({viewport:{width:1280,height:720}})
  const errors=[],trace=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await p.goto(base+'/flight.html?manual&mute&probe&exposure=1&bloom=0&quality='+q)
  await p.locator('#home').waitFor({timeout:60000})
  if(await p.isVisible('#homeTools'))await p.locator('#homeTools').click()
  await p.locator('#prepareLaunch').click()
  await p.locator('#phaseList button:nth-child(2)').click()
  await p.locator('#phaseFly').click()
  const step=async t=>p.evaluate(async t=>{
    const read=()=>JSON.parse(window.render_game_to_text())
    await window.advanceTime(t?(t-Number(read().state.tick))*50:0)
    return read()
  },t)
  await step()
  await p.keyboard.press('u')
  await p.evaluate(()=>window.sitaraSurvey(36))
  async function shot(name,t){
    const {state,lighting,backend}=await step(t)
    const [x,y,z]=lighting.table
    const [e,n,h]=state.yard.poses.find(p=>p.id==='MOUNT').offset
    assert.ok(Math.hypot(x-e,y-h,z+n)<1e-7)
    if(t)assert.equal(+state.tick,t)
    assert.equal(backend,tag==='gpu'?'WebGPU':'WebGL 2')
    await p.screenshot({path:out+'/'+tag+'-'+name+'.png'})
    trace.push({name,tick:state.tick,table:lighting.table})
    assert.deepEqual(errors,[])
    return Math.hypot(x,y,z)
  }
  assert.ok(await shot('empty')>500)
  await p.keyboard.press('d')
  assert.equal((await step()).state.yard.automatic,true)
  assert.ok(await shot('approach',277250)>100)
  assert.ok(await shot('raised',306710)>.09)
  assert.ok(await shot('seated',307310)<1e-6)
  assert.ok(await shot('released',339900)<1e-6)
  await writeFile(out+'/'+tag+'.json',JSON.stringify(trace))
  console.log(tag,trace)
  await p.close()
 }
}finally{await br.close()}
