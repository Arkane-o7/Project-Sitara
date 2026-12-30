// Inspect the projection of the actual array nodes and the crew envelope.
// Simulated position and attitude stay independent of the player's camera.
import {openBrowser} from './browser.mjs'
import {checkLayout} from './pilot-layout.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {envelope as capsule} from './capsule-envelope.mjs'

const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/verify/transfer-view'
const launch=process.env.LAUNCH==='1'
const screens={gl:[1280,720],gpu:[1920,1080],mid:[1024,576],tablet:[768,1024],
  phone:[393,852],small:[320,568],side:[667,375],short:[568,320],
  square:[820,820],landscape:[844,390],compact:[360,640],thin:[768,546]}
await mkdir(out,{recursive:true})
function envelope(view,w,h){
  const [left,right,top,bottom]=capsule(view,w,h)
  const bounds={id:'CM',left,right,top,bottom}
  assert.equal(view.wings.length,12)
  const leaves=view.wings.map(({id,min,max})=>({id,left:(1+min[0])*w*.5,right:(1+max[0])*w*.5,
    top:(1-max[1])*h*.5,bottom:(1-min[1])*h*.5}))
  const all=[bounds,...leaves],collisions=[]
  for(const b of all){
    if(b.left<0||b.right>w||b.top<0||b.bottom>h)collisions.push(b.id+' outside')
    for(const r of view.hud)if(r.right>b.left&&r.left<b.right&&r.top<b.bottom&&r.bottom>b.top)
      collisions.push(b.id+' '+r.id)
  }
  return {capsule:bounds,scale:(bounds.bottom-bounds.top)/h,collisions,
    span:(Math.max(...all.map(b=>b.right))-Math.min(...all.map(b=>b.left)))/w}
}
const browser=await openBrowser(),issues=[]
try{
  for(const tag of process.env.ONLY?.split(',')??Object.keys(screens)){
    const [width,height]=screens[tag],touch=width<800
    const page=await browser.newPage({viewport:{width,height},hasTouch:touch,reducedMotion:'reduce'})
    page.setDefaultTimeout(16000)
    const errors=[],samples=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    const frame=tick=>page.evaluate(async tick=>{
      const read=()=>JSON.parse(window.render_game_to_text())
      await window.advanceTime(0)
      const delta=tick===undefined?0:tick-Number(read().state.tick)
      if(delta<0)throw Error('Overshoot')
      if(delta)await window.advanceTime(delta*50)
      const {state,optics,eye,wings,mode,backend,lighting}=read()
      const hud=['procedure','launchReadings','cue','caption','rateNote','met','camera','inspect','log']
        .map(id=>({id,...document.getElementById(id).getBoundingClientRect().toJSON()})).filter(b=>b.width*b.height)
      return {state,optics,eye,wings,mode,backend,hud,exposure:lighting.exposure,reflected:lighting.reflected}
    },tick)
    const key=k=>page.keyboard.press(k)
    const shot=async(name,tick)=>{
      const v=await frame(tick)
      const {mode,state:f,backend,eye,optics,exposure,reflected,hud}=v
      assert.equal(mode,'chase')
      assert.equal(backend,tag==='gpu'?'WebGPU':'WebGL 2')
      const bounds=envelope(v,width,height)
      samples.push({name,tick:f.tick,phase:f.phase,sunlit:f.sunlit,eye,optics,exposure,reflected,hud,...bounds})
      const msg=[tag,name,Number(f.tick),bounds.scale.toFixed(3),bounds.span.toFixed(3),
        exposure.toFixed(2),bounds.collisions.join(',')].join(' ')
      console.log(msg)
      if(bounds.collisions.length)issues.push(msg)
      if(width>=1024&&['approach','ignition'].includes(name)&&bounds.scale<.18)issues.push(msg+' small CM')
      await checkLayout(page,tag+' '+name)
      if(['approach','ignition','nav','held','cut','released','unfold','open','night','day','turn','verified'].includes(name))await page.screenshot({
        path:out+'/'+tag+'-'+name+'.jpg',quality:92})
      return v
    }
    try{
      if(launch){
        await page.goto(base+'/flight.html?manual&probe&mute'+(tag==='gpu'?'':'&backend=gl&quality=low'))
        await page.locator('#fly').click()
        await page.waitForFunction(()=>document.querySelector('#loading').hidden&&document.querySelector('#home').hidden)
        const flying=await frame()
        assert.equal(flying.state.phase,'countdown')
        assert.ok(flying.state.authority)
        // Follow separation on adjoining 50 ms physics steps. Continue
        // through wing deployment, eclipse and first-lap handover.
        for(const [name,tick] of [['before',17568],['released',17569],['release1',17570],
          ['clear',17589],['frame',17689],['close',17788],['settle',17789],['settle1',17790],
          ['unfold',17989],['open',18409],['tracking',18410],['above',48220],['approach',60357],
          ['ignition',61282],['night',76000],['day',123000],['turn',173000],['verified',180000]]){
          const v=await shot(name,tick)
          const f=v.state
          assert.equal(+f.tick,tick)
          if(name==='released')assert.equal(f.parts.find(p=>p.id==='CY').released,'17569')
          if(name==='unfold')assert.ok(Math.abs(f.habitat.deployed-.5)<1e-8)
          if(name==='open')assert.equal(f.habitat.deployed,1)
          if(name==='night')assert.ok(!f.sunlit&&v.reflected.power===0)
          if(name==='day')assert.ok(f.sunlit&&v.reflected.power>0)
          if(name==='verified')assert.ok(f.inBand&&f.turns>=1&&f.phase==='orbit')
        }
        const exposure=name=>samples.find(s=>s.name===name).exposure
        assert.equal(exposure('released'),1)
        assert.equal(exposure('verified'),1)
        assert.ok(exposure('above')>1&&exposure('ignition')>exposure('above'))
        assert.ok(samples.every(s=>s.exposure>=1&&s.exposure<=2.18))
        for(let i=1;i<samples.length;i++){
          const a=samples[i-1],b=samples[i]
          if(+b.tick-Number(a.tick)!==1)continue
          const p=a.capsule,q=b.capsule
          const travel=.5*Math.hypot(p.left+p.right-q.left-q.right,p.top+p.bottom-q.top-q.bottom)
          if(travel>Math.min(width,height)*.006)issues.push(tag+' '+b.name+' jumped '+travel.toFixed(2)+'px')
        }
        assert.deepEqual(errors,[])
        continue
      }
      await page.goto(base+'/flight.html?practice=burn&manual&probe&mute'+(tag==='gpu'?'':'&backend=gl&quality=low'))
      await page.locator('#phaseFly').click()
      await page.waitForFunction(()=>window.render_game_to_text&&document.querySelector('#loading').hidden)
      const before=await shot('approach')
      await key('r')
      const after=await shot('assist')
      if(JSON.stringify([after.eye,after.optics])!==JSON.stringify([before.eye,before.optics]))issues.push(tag+' moved on R')
      await frame(61257)
      await key('Enter')
      const ignition=await shot('ignition',61282)
      assert.ok(ignition.state.thrust>0)
      const panel=page.locator('#launchReadings')
      const next=page.locator('#readNext')
      for(const [i,label] of ['fuel','orbit','nav','flight'].entries()){
        const button=await next.isVisible()?next:page.locator('#readSection'+(i+1)%4)
        await button[touch?'tap':'click']()
        const v=await shot(label)
        assert.equal(await panel.getAttribute('data-view'),label)
        assert.deepEqual(v.state,ignition.state)
        assert.deepEqual(v.eye,ignition.eye)
        assert.deepEqual(v.optics,ignition.optics)
      }
      await key('F2')
      await page.locator('#photoMode').waitFor()
      await key('=')
      const zoom=await frame()
      assert.deepEqual(zoom.state,ignition.state)
      assert.ok(Math.hypot(...zoom.eye)<Math.hypot(...ignition.eye))
      await key('Escape')
      await page.locator('#photoMode').waitFor({state:'hidden'})
      const back=await frame()
      for(const k of ['state','eye','optics','exposure'])assert.deepEqual(back[k],ignition[k])
      await page.keyboard.down('w')
      await page.keyboard.down('d')
      await frame()
      const held=await shot('held',61382)
      assert.ok(held.state.pilot.actualPitch<-.5&&held.state.pilot.actualYaw>.5)
      await page.keyboard.up('d')
      await page.keyboard.up('w')
      await frame()
      await shot('restored',62000)
      await frame(65793)
      await key('Enter')
      const cut=await shot('cut')
      assert.equal(cut.state.phase,'qualifying')
      assert.deepEqual(errors,[])
    }finally{
      await writeFile(out+'/'+tag+'.json',JSON.stringify(samples,null,2))
      await page.close()
    }
  }
  assert.deepEqual(issues,[])
}finally{await browser.close()}
