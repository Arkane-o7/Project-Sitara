// From the ordinary phase picker, fly a complete transfer and resume steering.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'
import {checkLayout} from './pilot-layout.mjs'

const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/verify/mobility'
await mkdir(out,{recursive:true})
const browser=await openBrowser()
const compare=new Map()
try{
 for(const [tag,w,h] of [['gl',1280,720],['gpu',1440,900],['mid',820,580],['phone',393,852],['small',320,568],['short',568,320]]){
  if(process.env.ONLY&&!process.env.ONLY.split(',').includes(tag))continue
  const touch=w<=800,reduced=touch||tag==='mid',errors=[],rows=[]
  const page=await browser.newPage({viewport:{width:w,height:h},isMobile:touch,hasTouch:touch,
    reducedMotion:reduced?'reduce':'no-preference'})
  page.setDefaultTimeout(18000)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error'||/validation error|shader error/i.test(m.text()))errors.push(m.text())})
  const frame=async(ticks=0)=>page.evaluate(async n=>{
    await window.advanceTime(n*50,true)
    const {backend,state:f,mode,eye,optics,rescue,events}=JSON.parse(window.render_game_to_text())
    return {backend,tick:f.tick,crew:f.crew,can:f.canUnbuckle,rate:f.rate,restraints:f.access.restraints,
      m:f.mobility,mode,eye,optics,rescue,attitude:f.steering.mode,paused:f.paused,events:events.slice(-4)}
  },ticks)
  const key=async k=>{await page.keyboard.press(k);return frame()}
  const node=id=>page.locator('#'+id)
  const tap=async id=>{await node(id)[touch?'tap':'click']();return frame()}
  const fire=(k,id)=>touch?tap(id):key(k)
  const shot=async (name,s)=>{
    console.log(tag,name,s.tick,s.mode,s.m?.activity,s.m?.hip.map(n=>n.toFixed(3)).join(' '))
    rows.push({name,dimensions:[w,h],...s})
    await page.screenshot({path:out+'/'+tag+'-'+name+'.jpg',quality:91})
    await checkLayout(page,tag+' '+name)
    const problems=await page.evaluate(()=>{
      const issues=[]
      for(const id of ['floatCard','cabin']){
        const item=document.getElementById(id)
        if(!item.offsetHeight)continue
        const a=item.getBoundingClientRect()
        if(a.top<0||a.right>innerWidth+.5||a.bottom>innerHeight+.5||a.left<0)issues.push(id+' clipped')
        for(const other of ['caption','showRadio','cue','procedure','menu','captureOpen','camera']){
          const b=document.getElementById(other).getBoundingClientRect()
          if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>.5&&
             Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>.5)issues.push(id+' covers '+other)
        }
        for(const b of item.querySelectorAll('button')){
          if(!b.offsetHeight)continue
          const r=b.getBoundingClientRect()
          if(r.width<44||r.height<44||!b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))
            issues.push(b.id+' unreachable')
        }
      }
      return issues
    })
    assert.deepEqual(problems,[],tag+' '+name+' '+problems)
    if(s.m){
      assert.equal(s.m.poses.length,12)
      assert.equal(s.rate,s.paused?0:1)
      const ids=s.rescue.map(a=>a.id)
      assert(ids.includes('REC.Head2')&&ids.includes('REC.Head3'))
      assert.equal(ids.includes('REC.Head1'),s.mode!=='seat')
      for(const part of ['UpperL','UpperR','ForeL','ForeR'])assert.ok(ids.includes('REC.'+part+'1'),part+' missing in '+s.mode)
      if(compare.has(name))assert.deepEqual(s.m,compare.get(name))
      else compare.set(name,s.m)
      assert.match(await node('floatSpeed').innerText(),new RegExp((100*s.m.speed).toFixed(1)+' cm/s'))
    }
    assert.deepEqual(errors,[])
    return s
  }
  try{
    await page.goto(base+'/flight.html?manual&probe&mute'+(tag==='gpu'?'&quality=high':'&quality=low&backend=gl'))
    await page.waitForFunction(()=>window.render_game_to_text&&document.querySelector('#loading').hidden)
    await fire('p','chooseStart')
    await node('phasePicker').waitFor()
    assert.match(await node('phaseName').innerText(),/First orbit/)
    await fire('Enter','phaseFly')
    await page.waitForFunction(()=>!document.querySelector('#phasePicker').open&&document.querySelector('#loading').hidden)
    const start=await shot('start',await frame())
    assert.equal(start.backend,tag==='gpu'?'WebGPU':'WebGL 2')
    assert.equal(start.can,true,'release eligible in first orbit')
    assert.ok(await node('unbuckle').isVisible())
    const ready=await shot('ready',await fire('b','unbuckle'))
    assert.equal(ready.mode,reduced?'cabin':'seat')
    assert.equal(ready.restraints,6)
    assert.equal(ready.m.activity,'grip')
    assert.equal((await fire('w','floatPush')).m.activity,'push')
    const near=await shot('coast',await frame(55))
    assert.equal(near.m.activity,'drift')
    const still=await fire('Space','pause')
    assert(still.paused)
    assert.equal((await frame(40)).tick,still.tick)
    await fire('Space','pause')
    const top=await shot('upper',await frame(65))
    assert(top.m.overhead&&top.m.aligned)
    if(reduced)assert.deepEqual(near.mode,top.mode)
    await shot('left-window',await fire('z','floatLook'))
    assert.deepEqual((await fire('z','floatLook')).eye,top.eye)
    assert.equal((await fire('a','floatLeft')).m.activity,'push')
    const cross=await shot('cross',await frame(92))
    assert(cross.m.hip[0]>-.16&&cross.m.hip[0]<0)
    assert.equal((await fire('f','floatCatch')).m.activity,'catch')
    const caught=await shot('grip',await frame(15))
    assert.equal(caught.m.speed,0)
    assert(!caught.m.aligned)
    await shot('middle-window',await fire('z','floatLook'))
    assert.deepEqual((await fire('z','floatLook')).eye,caught.eye)
    if(!touch){
      assert.deepEqual((await key('s')).m,caught.m)
      assert.deepEqual((await key('r')).m,caught.m)
    }
    const far=await fire('h','floatAssist')
    assert.equal(far.m.goal,'right')
    const reached=await shot('side',await frame(160))
    assert.equal(reached.m.hip[0],.62)
    await shot('window',await fire('z','floatLook'))
    await fire('z','floatLook')
    const returning=await fire('b','floatHome')
    assert.equal(returning.m.goal,'seat')
    await shot('return',await frame(132))
    const home=await shot('home',await frame(260))
    assert.equal(home.restraints,7)
    assert.equal(home.m,undefined)
    assert.equal(home.rate,1)
    assert.equal((await fire('r','authority')).attitude,'hold')
    await writeFile(out+'/'+tag+'.json',JSON.stringify(rows))
    assert.deepEqual(errors,[])
  }finally{await page.close()}
 }
}finally{await browser.close()}
