// Project the real monitor corners and sample all four keys across breakpoints.
// Use one running mission and change only the viewport and seat display.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'

const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/entry-seat-layout'
const sizes=[[320,568],[360,640],[375,667],[393,852],[412,915],[430,776],[480,740],[540,720],
  [600,800],[601,800],[640,800],[768,1024],[800,1280],[1024,1366],[720,720],
  [568,320],[640,360],[667,375],[740,360],[812,375],[844,390],[896,414],[915,412],
  [930,425],[960,480],[1024,512],[800,600],[820,580],[960,540],[1024,576],[1024,768],[1180,820],
  [1280,720],[1280,800],[1366,768],[1440,900],[1600,720],[1920,1080],[2560,1080]]
const gpu=process.env.ENGINE==='gpu'
await mkdir(out,{recursive:true})
const browser=await openBrowser()
try{
  const page=await browser.newPage({viewport:{width:1280,height:720},hasTouch:true,reducedMotion:'reduce'})
  const errors=[],rows=[]
  page.setDefaultTimeout(70000)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  const frame=(ms=0)=>page.evaluate(async ms=>{await window.advanceTime(ms)},ms)
  const key=async k=>{await page.keyboard.press(k);await frame()}
  await page.goto(base+'/flight.html?practice=entry&probe&manual&mute'+(gpu?'':'&backend=gl&quality=low'))
  await page.locator('#phaseFly').click()
  await page.locator('#bankLeft').waitFor()
  await key('x')
  async function sweep(phase,tick){
    for(const [width,height] of sizes){
      const id=width+'x'+height
      if(process.env.SIZES&&!process.env.SIZES.split(',').includes(id))continue
      await page.setViewportSize({width,height})
      await frame()
      for(const mode of ['entry','data']){
        if(mode==='data')await key('8')
        const row=await page.evaluate(()=>{
          const {state:f,panelCorners:cs,backend}=JSON.parse(window.render_game_to_text())
          const issues=[]
          const x=cs.map(v=>(1+v[0])*innerWidth/2),y=cs.map(v=>(1-v[1])*innerHeight/2)
          const panel={left:Math.min(...x),top:Math.min(...y),right:Math.max(...x),bottom:Math.max(...y)}
          if(panel.left<0||panel.top<0||panel.right>innerWidth||panel.bottom>innerHeight)issues.push('panel cropped')
          const rect=el=>{
            const {left,right,top,bottom,width,height}=el.getBoundingClientRect()
            return {left,right,top,bottom,width,height}
          }
          const blockers=['#menu','#showSystems','#showRadio','#captureOpen','#met','#phase','#pause','#rate',
            '#rateNote','#cabin','#procedure','#hud>#caption','#camera','#cue','#missionControl','#log','#inspect']
            .map(s=>document.querySelector(s)).filter(el=>el&&el.offsetHeight&&el.offsetWidth)
          const boxes=Object.fromEntries(blockers.map(el=>[el.id,rect(el)]))
          const overlap=(a,b)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>.5&&
            Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>.5
          for(const [i,a] of blockers.entries()){
            if(overlap(panel,boxes[a.id]))issues.push('glass/'+a.id)
            for(const b of blockers.slice(i+1))if(overlap(boxes[a.id],boxes[b.id]))issues.push(a.id+'/'+b.id)
          }
          const caps={}
          for(const b of document.querySelectorAll('#bezel button,#cabin button,#procedure button')){
            const box=rect(b)
            if(!box.width||!box.height)continue
            const {left,top,width:w,height:h}=box
            const name=b.dataset.order||b.id
            if(b.closest('#bezel'))caps[name]=box
            if(w<44||h<44)issues.push(name+' small')
            if(![4,h/2,h-4].every(j=>[5,w/2,w-5].every(i=>b.contains(document.elementFromPoint(left+i,top+j)))))
              issues.push(name+' covered')
          }
          if(Object.keys(caps).length!==4)issues.push('missing switches')
          return {issues,boxes,panel,caps,tick:f.tick,backend,next:document.querySelector('#flightPage').dataset.order}
        })
        assert.equal(row.tick,tick)
        assert.equal(row.backend,gpu?'WebGPU':'WebGL 2')
        assert.equal(row.next,mode==='data'?'entry':'data')
        rows.push({id,mode,phase,...row})
        if(row.issues.length||process.env.SIZES){
          console.log(id,phase,mode,row.issues.join(' '))
          await page.screenshot({path:out+'/'+id+'-'+phase+'-'+mode+'.jpg',quality:88})
        }
        if(mode==='data')await key('8')
      }
    }
  }
  await sweep('interface','5088110')
  for(let i=0;i<3;i++)await key('q')
  await frame(150000)
  await sweep('blackout','5091110')
  await writeFile(out+'/layout.json',JSON.stringify(rows))
  console.log(rows.length,'projected panels',rows.filter(r=>r.issues.length).length,'with issues')
  assert.deepEqual(errors,[])
  assert.ok(rows.length&&rows.every(r=>!r.issues.length))
}finally{await browser.close()}
