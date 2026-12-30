// Record the clocked cabin passage while sampling the live rendered joints.
// The browser is headless and muted externally. No audio is read from the OS.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {Quaternion,Vector3} from 'three'
import {checkQuiet} from './motion-capture.mjs'
import {openBrowser} from './browser.mjs'

const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/verify/mobility-live'
await mkdir(out,{recursive:true})
const rotation=([w,x,y,z])=>new Quaternion(x,z,-y,w)
const vector=([x,y,z])=>new Vector3(x,z,-y)
// Check absolute joint directions as well as distances. A reflected or
// incorrectly rotated arm can have the right radius about the module.
function checkRig({state:s,rescue}){
  const ship=rotation(s.site).invert().multiply(rotation(s.q))
  for(const p of s.mobility.poses){
    const obj=rescue.find(o=>o.id===p.id)
    const q=ship.clone().multiply(rotation(p.q))
    const r=vector(p.r).sub(vector(s.com)).applyQuaternion(ship)
    assert.ok(r.distanceTo(new Vector3(...obj.position))<1e-7,p.id+' centre')
    assert.ok(q.angleTo(new Quaternion(...obj.rotation))<1e-6,p.id+' orientation')
  }
}
const browser=await openBrowser()
try{
 for(const tag of ['gl','gpu']){
  if(process.env.ONLY&&!process.env.ONLY.split(',').includes(tag))continue
  checkQuiet()
  const errors=[]
  const page=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'})
  page.setDefaultTimeout(40000)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',e=>{if(e.type()==='error'||/validation error/i.test(e.text()))errors.push(e.text())})
  const view=async()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
  const press=key=>page.keyboard.press(key)
  try{
    await page.goto(base+'/flight.html?practice=orbit&probe&meter&isolated'+(tag==='gl'?'&backend=gl&quality=low':'&quality=high'))
    await page.locator('#phaseFly').click()
    await page.locator('#unbuckle').waitFor()
    await press('1')
    await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.requested===1)
    await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).audio?.ready)
    await press('b')
    await page.locator('#floatPush').waitFor()
    // Inputs can update the panel before the first rendered cabin frame.
    await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.mobility?.activity==='grip')
    const entry=await view()
    assert.equal(entry.mode,'cabin')
    checkRig(entry)
    assert.equal(entry.driver,'WebAssembly')
    assert.equal(entry.backend,tag==='gl'?'WebGL 2':'WebGPU')
    await press('F3')
    await page.locator('#recordStop').waitFor()
    await press('h')
    await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.mobility?.goal==='right')
    const rows=await page.evaluate(async()=>{
      const rows=[]
      const start=performance.now()
      while(performance.now()-start<24000){
        const at=await new Promise(r=>requestAnimationFrame(r))
        const f=JSON.parse(window.render_game_to_text()),s=f.state,m=s.mobility
        if(!m)throw Error('Unexpected restraint lock')
        let error=0
        for(const p of m.poses){
          const mesh=f.rescue.find(v=>v.id===p.id)
          const actual=Math.hypot(...mesh.position)
          const expected=Math.hypot(...p.r.map((x,i)=>x-s.com[i]))
          error=Math.max(error,Math.abs(actual-expected))
        }
        const shown=document.querySelector('#floatSpeed').textContent
        rows.push({at,tick:Number(s.tick),speed:m.speed,shown,error,x:m.hip[0],lift:m.lift,
          goal:m.goal,activity:m.activity,mode:f.mode,video:f.capture.video})
        if(m.goal==='manual'&&m.hip[0]===.62&&m.speed===0)break
      }
      return rows
    })
    const reached=await view()
    checkRig(reached)
    assert.equal(reached.state.mobility.activity,'grip')
    const stop=page.waitForEvent('download',{timeout:15000})
    await press('F3')
    const item=await stop
    assert.match(item.suggestedFilename(),/^Sitara-.*\.webm$/)
    const path=out+'/'+tag+'-crossing.webm'
    await item.saveAs(path)
    await item.delete()
    await press('b')
    await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).state.mobility?.goal==='seat')
    const sample=await view()
    assert.equal(sample.capture.video,false)
    assert.equal(sample.state.rate,1)
    await writeFile(out+'/'+tag+'.json',JSON.stringify(rows))
    const d=rows.slice(1).map((r,i)=>r.at-rows[i].at).sort((a,b)=>a-b)
    const wall=rows.at(-1).at-rows[0].at
    const simTime=50*(rows.at(-1).tick-rows[0].tick)
    const worst=Math.max(...rows.map(r=>r.error))
    const metrics={frames:rows.length,wall,simTime,median:d[Math.floor(d.length*.5)],p95:d[Math.floor(d.length*.95)],worst}
    console.log(tag,JSON.stringify(metrics))
    assert.ok(worst<1e-7)
    assert.ok(rows.every(r=>r.mode==='cabin'&&r.video&&r.shown===(100*r.speed).toFixed(1)+' cm/s'))
    assert.ok(rows.some(r=>r.activity==='drift'&&r.lift<.49)&&rows.some(r=>r.x>0&&r.activity==='drift'))
    assert.ok(rows.some(r=>r.activity==='catch')&&rows.at(-1).x===.62&&rows.at(-1).speed===0)
    assert.ok(Math.abs(wall-simTime)<Math.max(210,wall*.06))
    checkQuiet()
    const packets=JSON.parse(execFileSync('ffprobe',['-v','error','-show_packets','-show_entries','packet=codec_type,pts_time','-of','json',path])).packets
    const stats={}
    for(const kind of ['audio','video']){
      const t=packets.filter(p=>p.codec_type===kind).map(p=>+p.pts_time)
      const gaps=t.slice(1).map((x,i)=>x-t[i])
      stats[kind]={start:t[0],end:t.at(-1),count:t.length,gap:Math.max(...gaps)}
      assert.ok(t.at(-1)-t[0]>13&&gaps.every(d=>d>0))
    }
    console.log(tag,JSON.stringify(stats))
    for(const k of ['start','end'])assert.ok(Math.abs(stats.video[k]-stats.audio[k])<.25)
    assert.ok(stats.video.gap<.3&&stats.audio.gap<.15)
    assert.deepEqual(errors,[])
  }finally{await page.close()}
 }
}finally{await browser.close()}
