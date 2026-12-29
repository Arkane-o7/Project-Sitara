// Altitude and directional light near the horizon. Mask the central stack
// using the actual camera, body axis and active centre of mass.
import {openBrowser} from './browser.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {Vector3} from 'three'
import assert from 'node:assert/strict'
const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/verify/ascent-dawn'
const width=1024,height=576
const vec=a=>new Vector3(...a)
function sample(frame,pixels){
  const {optics,eye,cm}=frame
  const forward=vec(optics.forward),up=vec(optics.upward)
  const right=forward.clone().cross(up)
  const focal=.5*height/Math.tan(optics.vertical*Math.PI/360)
  assert.deepEqual(optics.shift,[0,0])
  const project=p=>{
    p.sub(vec(eye))
    const scale=focal/p.dot(forward)
    return new Vector3(width/2+scale*p.dot(right),height/2-scale*p.dot(up),0)
  }
  const axis=vec(cm).normalize()
  const middle=project(new Vector3())
  const dir=project(axis.clone().multiplyScalar(1)).sub(middle)
  const cross=new Vector3(-dir.y,dir.x,0).normalize().multiplyScalar(focal/vec(eye).length())
  function patch(offset){
    const values=[],channels=[0,0,0]
    for(let y=-8;y<=8;y+=.12){
      const pos=project(axis.clone().multiplyScalar(y))
      for(let x=offset-1.15;x<=offset+1.15;x+=.10){
        const {x:u,y:v}=pos.clone().addScaledVector(cross,x)
        const k=3*(Math.floor(v)*width+Math.floor(u))
        assert.ok(k>=0&&k<pixels.length)
        const r=pixels[k],g=pixels[k+1],b=pixels[k+2]
        values.push(.2126*r+.7152*g+.0722*b)
        channels[0]+=r
        channels[1]+=g
        channels[2]+=b
      }
    }
    const round=x=>Math.round(x*100)/100
    values.sort((a,b)=>a-b)
    const q=t=>round(values[Math.floor(values.length*t)])
    return {p10:q(.1),p50:q(.5),p90:q(.9),p98:q(.98),rgb:channels.map(x=>round(x/values.length))}
  }
  return {centre:middle.toArray(),hull:patch(0),port:patch(-11),starboard:patch(11)}
}
await mkdir(out,{recursive:true})
const br=await openBrowser()
const flights=new Map()
try{
  for(const tag of ['gl','gpu']){
    if(process.env.ONLY&&tag!==process.env.ONLY)continue
    const page=await br.newPage({viewport:{width,height},reducedMotion:'reduce'})
    const errors=[],rows=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',e=>{if(e.type()==='error'||/shader error|validation error/i.test(e.text()))errors.push(e.text())})
    const frame=t=>page.evaluate(async t=>{
      const read=()=>JSON.parse(window.render_game_to_text())
      await window.advanceTime(Math.round((t-read().state.met)*20)*50)
      return read()
    },t)
    await page.goto(base+'/flight.html?manual&mute&probe&fly=1'+(tag==='gl'?'&quality=low&backend=gl':''))
    await page.waitForFunction(()=>window.render_game_to_text&&document.querySelector('#loading').hidden)
    await page.keyboard.press('u')
    for(const t of [40,80,100,110,120,124,124.4,124.45,124.5,124.55,124.6,125,127,130,133,135,138,145,155,170]){
      const r=await frame(t),s=r.state
      assert.equal(s.met,t)
      assert.equal(r.mode,'chase')
      assert.equal(r.backend,tag==='gl'?'WebGL 2':'WebGPU')
      if(flights.has(t))assert.deepEqual(s,flights.get(t))
      else flights.set(t,s)
      const path=out+'/'+tag+'-'+t+'.png'
      await page.screenshot({path})
      const pixels=execFileSync('magick',[path,'-depth','8','rgb:-'],{maxBuffer:4e6})
      assert.equal(pixels.length,width*height*3)
      const data=sample(r,pixels)
      const p=vec(s.r),el=Math.asin(p.normalize().dot(vec(s.sun)))
      const delta=el+Math.acos(s.radius/(s.radius+s.altitude))
      const row={t,tick:s.tick,h:s.altitude,sunlit:s.sunlit,el,delta,exposure:r.lighting.exposure,
        beam:r.lighting.beam,...data}
      rows.push(row)
      console.log(tag,t,s.sunlit,row.exposure,row.hull.p50,row.hull.p90,row.hull.rgb)
      assert.deepEqual(errors,[])
    }
    await writeFile(out+'/'+tag+'.json',JSON.stringify(rows,null,2))
    const at=t=>rows.find(x=>x.t===t)
    assert.equal(at(124.4).sunlit,false)
    assert.equal(at(124.45).sunlit,true)
    const step=Math.abs(at(124.45).hull.p50-at(124.4).hull.p50)
    assert.ok(step<5,'Solar centre crossing flashed by '+step)
    assert.deepEqual(at(110).beam,[0,0,0])
    const [red,green,blue]=at(130).beam
    assert.ok(red>green&&green>blue&&blue>0)
    assert.ok(at(170).beam[1]>.92)
    assert.ok(at(40).exposure===1&&at(170).exposure===1)
    assert.ok(at(110).hull.p50>=32&&at(124).hull.p50>=25,'Shadow detail lost at '+tag)
    // A seek must reproduce the original exposure independently of the last view.
    await page.keyboard.press('F8')
    await page.evaluate(()=>window.advanceTime(0))
    await page.fill('#playhead',at(124.4).tick)
    const restored=await page.evaluate(async()=>{
      await window.advanceTime(0)
      return JSON.parse(window.render_game_to_text())
    })
    assert.deepEqual(restored.state,flights.get(124.4))
    assert.deepEqual(restored.lighting.beam,at(124.4).beam)
    assert.equal(restored.lighting.exposure,at(124.4).exposure)
    assert.deepEqual(errors,[])
    await page.close()
  }
}finally{await br.close()}
