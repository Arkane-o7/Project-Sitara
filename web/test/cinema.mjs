// Direct the live flight. The independent C++ command stream has no camera.
import {spawnSync} from 'node:child_process'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {openBrowser} from './browser.mjs'
import {extents} from './visibility.mjs'

const base=process.env.BASE??'http://127.0.0.1:4173',out=process.env.ART??'../artifacts/cinema'
await mkdir(out,{recursive:true})
const times=[0,540,803,960,1120,1199,1200,1213,1241,1270,1290,1300,1322,1359,1360,1400,
  2200,3359,3360,3919,3920,3926,3940,4000,4040,4626,7240,17569,29950,124000,176596]
const commands=[1,2,3].map(i=>'cmd 0 '+i+' 1 1 '+i+' 0').concat(times.map(t=>'advance '+t+' 0'))
const ref=spawnSync(process.env.PILOT??'../build/native/pilot',[],{
  input:commands.join('\n')+'\n',encoding:'utf8',maxBuffer:24000000})
assert.equal(ref.status,0,ref.stderr)
const states=ref.stdout.trim().split('\n').slice(3).map(x=>JSON.parse(x).state)
assert.equal(states.length,times.length)
const br=await openBrowser()
const match=new Map()
try{
 for(const tag of ['gpu','gl']){
  const gpu=tag==='gpu',log=[],errors=[]
  const p=await br.newPage({viewport:{width:1280,height:720},reducedMotion:'no-preference'})
  p.on('console',m=>{if(m.type()==='error'||/shader error|validation error/i.test(m.text()))errors.push(m.text())})
  p.on('pageerror',e=>errors.push(e.message))
  await p.goto(base+'/flight.html?manual&probe&mute&quality='+(gpu?'high':'low&backend=gl'))
  const step=(n=0)=>p.evaluate(async n=>{
    await window.advanceTime(n)
    return JSON.parse(window.render_game_to_text())
  },n)
  for(const id of ['begin','primary','primary','primary']){await p.click('#'+id);await step()}
  await p.keyboard.press('p')
  await p.keyboard.press('u')
  let previous=0
  for(const [i,t] of times.entries()){
    const f=await step(50*(t-previous))
    previous=t
    assert.deepEqual(errors,[])
    assert.equal(f.backend,gpu?'WebGPU':'WebGL 2')
    assert.equal(f.directed,true)
    assert.deepEqual(f.state,states[i])
    assert.deepEqual((await step()).optics,f.optics)
    if(match.has(t))assert.deepEqual([f.mode,f.eye,f.optics],match.get(t))
    else match.set(t,[f.mode,f.eye,f.optics])
    if(!process.env.BEFORE){
      if(t>=1199&&t<=1359){
        const cover=extents(f,1280/720)
        assert(Math.max(...cover)<.96,JSON.stringify({t,cover}))
      }
      if(t===1200)assert.ok(Math.hypot(...f.eye)>1000)
      if(t===1322)assert.ok(Math.hypot(...f.eye)<500)
      if(t===3920)assert.equal(f.mode,'west')
      if(t===124000)assert.equal(f.mode,'right')
      if(t===1241||t===1322)assert.equal(f.lighting.jetLens>0,gpu)
      if(t<1200||t>=3920)assert.equal(f.lighting.jetLens,0)
    }
    if([1120,1199,1200,1241,1290,1322,1400,2200,3920,3940,7240,29950,124000,176596].includes(t))
      await p.screenshot({path:out+'/'+tag+'-'+t+'.jpg',quality:95})
    let timing
    if(t===1322||t===29950){
      timing=await p.evaluate(async()=>{
        const stamps=[]
        for(let i=0;i<80;i++){
          const at=await new Promise(resolve=>requestAnimationFrame(resolve))
          await window.advanceTime(0)
          if(i>=15)stamps.push(at)
        }
        const a=stamps.slice(1).map((x,i)=>x-stamps[i]).sort((a,b)=>a-b)
        return [a[31],a[60]]
      })
      console.log(tag,t,'held median and p95 ms',timing)
    }
    log.push({tick:t,eye:f.eye,mode:f.mode,timing,optics:f.optics,jetLens:f.lighting.jetLens})
  }
  await p.keyboard.press('u')
  await p.keyboard.press('p')
  const final=await step()
  assert(!final.directed)
  assert.deepEqual(final.state,states.at(-1))
  assert.deepEqual(errors,[])
  await writeFile(out+'/'+tag+'.json',JSON.stringify(log))
  console.log(tag,times.length,'native poses and manual handoff')
  await p.close()
 }
}finally{await br.close()}
