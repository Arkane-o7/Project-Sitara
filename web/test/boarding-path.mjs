// Follow each fixed tick of a player boarding with F. Feed the actual drawn
// joints, camera and lens to tests/boarding_path.py for the geometry check.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'

const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/verify/boarding-path'
await mkdir(out,{recursive:true})
const browser=await openBrowser()
const compare=new Map()
try{
 for(const [tag,tier] of [['gl','low&backend=gl'],['gpu','high']]){
  if(process.env.ONLY&&!process.env.ONLY.split(',').includes(tag))continue
  for(const reduced of [false,true]){
   const name=tag+(reduced?'-reduced':'')
   const page=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:reduced?'reduce':'no-preference'})
   const rows=[],errors=[]
   page.on('pageerror',e=>errors.push(e.message))
   page.on('console',m=>{if(m.type()==='error'||/validation error|shader error/i.test(m.text()))errors.push(m.text())})
   const step=(ticks=0)=>page.evaluate(async n=>{
     await window.advanceTime(n*50)
     const {state,eye,mode,rescue,optics,backend,resolution}=JSON.parse(window.render_game_to_text())
     const {tick,crew,access,boarded}=state
     return {tick,crew,access,boarded,eye,mode,rescue,optics,backend,resolution}
   },ticks)
   const key=async k=>{await page.keyboard.press(k);return step()}
   const record=async (label,s,photo=false)=>{
     const {tick,crew,access,boarded,eye,mode,rescue,optics,backend,resolution}=s
     assert.equal(mode,'seat')
     assert(boarded&&access.manual&&!access.sealed)
     assert.equal(backend,tag==='gl'?'WebGL 2':'WebGPU')
     assert.deepEqual(resolution,[1280,720])
     const heads=rescue.filter(p=>/^REC\.Head/.test(p.id)).map(p=>p.id).sort()
     assert.deepEqual(heads,[1,2,3].filter(n=>n!==crew).map(n=>'REC.Head'+n))
     const frame={label,tick,crew,eye,optics,rescue,resolution}
     rows.push(frame)
     const id=label+'-'+reduced
     if(compare.has(id))assert.deepEqual(frame,compare.get(id))
     else compare.set(id,frame)
     if(photo)await page.screenshot({path:out+'/'+name+'-'+label+'.jpg',quality:94})
   }
   try{
     const start=performance.now()
     await page.goto(base+'/flight.html?arm=1&manual&probe&mute&quality='+tier)
     await page.locator('#begin').click()
     await page.locator('#forward').waitFor()
     const ready=Math.round(performance.now()-start)
     assert.equal((await key('u')).tick,'709')
     await page.keyboard.down('w')
     assert.equal((await step(60)).access.zone,'hatch')
     await page.keyboard.up('w')
     await step()
     await key('o')
     assert.equal((await step(80)).access.travel,1)
     const first=await key('f')
     for(let n=0;n<=36;n++){
       const s=n===0?first:await step(1)
       assert.equal(Number(s.tick),849+n)
       assert.equal(s.crew,1)
       // Across ticks the rotating ECI frame introduces subnanometre roundoff.
       if(reduced)assert(Math.hypot(...s.eye.map((x,i)=>x-first.eye[i]))<1e-9)
       await record('enter'+n,s,!reduced&&[0,14,18,20,22,24,26,28,30,32,34,36].includes(n))
     }
     if(!reduced)assert(Math.hypot(...first.eye.map((x,i)=>x-rows[36].eye[i]))>2)
     for(let n=1;n<=3;n++){
       const s=n===1?await step():await key('q')
       assert.equal(s.crew,n)
       assert.equal(s.tick,'885')
       await record('seat'+n,s)
       await record('hatch'+n,await key('t'),!reduced)
       assert.deepEqual((await key('t')).eye,s.eye)
     }
     assert.deepEqual(errors,[])
     await writeFile(out+'/'+name+'.json',JSON.stringify(rows))
     console.log(name,'walk controls',ready,'ms,',rows.length,'poses, tick',rows.at(-1).tick)
   }finally{await page.close()}
  }
 }
}finally{await browser.close()}
