// Exercise the running browser and compare each shared state to the Mac controller.
import {openBrowser} from './browser.mjs'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
const out=process.env.ART??'../artifacts/replay/web'
const base=process.env.BASE??'http://127.0.0.1:4173'
const ue=process.env.UE??'../artifacts/ue'
const browser=await openBrowser()
try {
 await mkdir(out,{recursive:true})
 for(const [tag,q,width,height] of [['gpu','',1280,720],['gl','&quality=low&backend=gl',1366,768],['touch','&quality=low',393,852]]){
  if(process.env.ONLY&&tag!==process.env.ONLY)continue
  const touch=tag==='touch'
  const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch})
  const errors=[],records=[]
  page.on('pageerror',e=>{errors.push(e.message);console.log(e)})
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
  page.setDefaultTimeout(6500)
  const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
  const step=async(ms=0)=>{await page.evaluate(value=>window.advanceTime(value),ms);return read()}
  const click=async selector=>{await page.locator(selector)[touch?'tap':'click']();return step()}
  const button=async name=>{
    await page.getByRole('button',{name,exact:true})[touch?'tap':'click']()
    return step()
  }
  const key=async k=>{await page.keyboard.press(k);return step()}
  const capture=async (name,i=-1)=>{
    const r=await step()
    if(i>=0){
      const file=ue+(tag==='gpu'?'/replay/':'/replay-low/')+'replay-'+String(i).padStart(2,'0')+'.json'
      const f=JSON.parse(await readFile(file,'utf8')).state
      for(const key of ['tick','phase','model','branch','events','role','crew','attached','sequence','hold','paused','firing'])
        assert.equal(r.state[key],f[key],name+' '+key)
      for(const key of ['r','v','q','omega'])
        assert.ok(Math.hypot(...r.state[key].map((v,j)=>v-f[key][j]))<(key==='r'?.001:.00001),key)
    }
    assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
    await page.screenshot({path:out+'/'+tag+'-'+name+'.png'})
    if(r.replay){
      const report=await page.evaluate(()=>{
        const selectors=['#timeline','#hud header','#hud footer','#instruments','#acceptance','#mapNumbers','#passes','#caption']
        const rect=q=>document.querySelector(q).getBoundingClientRect()
        const visible=selectors.filter(q=>rect(q).width>0)
        const hits=[]
        for(const [i,a] of visible.entries()){
          const r=rect(a)
          if(r.x<-.1||r.y<-.1||r.right>innerWidth+.1||r.bottom>innerHeight+.1)hits.push([a,'off screen'])
          for(const b of visible.slice(i+1)){
            const s=rect(b)
            if(r.x<s.right&&s.x<r.right&&r.y<s.bottom&&s.y<r.bottom)hits.push([a,b])
          }
        }
        return {hits,top:rect('#timeline').y,canvas:[innerWidth,innerHeight]}
      })
      assert.deepEqual(report.hits,[],name+' '+JSON.stringify(report.hits))
      const [w,h]=report.canvas,[x,y]=r.resolution
      assert.ok(Math.abs(x/y-w/h)<.005,name+' '+[w,h,x,y])
      if(r.map){
        assert.ok(r.map.cy+r.map.radius<report.top,name+' clipped globe '+r.map.cy+' + '+r.map.radius+' vs '+report.top)
        assert.ok(r.map.labels.every(l=>l.y+23<=report.top),name+' obscured label')
        // At this tick sunlight illuminates the east limb. Compare its actual
        // edge with the physical map projection after each viewport rotation.
        const {cx,cy,radius}=r.map
        const rgb=execFileSync('magick',[out+'/'+tag+'-'+name+'.png','-depth','8','rgb:-'],
          {maxBuffer:w*h*4})
        const stops=[]
        for(let j=-8;j<=8;j++){
          let last=0
          for(let i=Math.floor(cx+radius*.63);i<Math.min(w,cx+1.3*radius);i++){
            const index=((Math.round(cy)+j)*w+i)*3
            if(rgb[index+2]>50)last=i
          }
          stops.push(last)
        }
        const edge=stops.sort((a,b)=>a-b)[8]
        assert.ok(Math.abs(edge-cx-radius)<radius*.04+2,
          name+' limb expected near '+(cx+radius)+' observed '+edge)
      }
    }
    records.push({name,i,state:r.state,replay:r.replay})
    return r
  }
  await page.goto(base+'/flight.html?manual&probe'+q)
  await page.locator('#begin').waitFor({timeout:18000})
  for(const el of ['#begin','#primary','#primary','#primary'])await click(el)
  await step(178000*50)
  const original=await capture('original',0)
  if(touch){await click('#log');await button('Replay this flight')}
  else await key('F8')
  assert.equal((await read()).replay?.end,178000)
  const seek=async n=>{await page.fill('#playhead',String(n));return step()}
  const relevant=original.events.filter(e=>!['rate-requested','paused','resumed'].includes(e.kind))
  const previous=[...new Set(relevant.map(e=>Number(e.tick)).filter(t=>t<178000))].reverse()
  // Both independent continuous mission fixtures use this current mass model.
  const coast=Number(original.state.quietTick)
  assert.equal(coast,65793)
  assert.deepEqual(['service-cutoff','coast-test','eclipse-entry','eclipse-exit','orbit-certified']
    .map(key=>Number(relevant.find(e=>e.kind===key).tick)),[coast,coast,71003,114297,176595])
  assert.ok(previous.indexOf(coast)>=3)
  for(const [index,tick] of previous.entries()){
    const mark=touch?await click('#prevMark'):await key('PageUp')
    assert.equal(mark.state.tick,String(tick))
    if(index===1)await capture('previous',44)
    if(tick===coast)break
  }
  await seek(0)
  await capture('start',2)
  if(!touch){
    // Page Down on a focused range belongs to the native control. Tab
    // away before driving the event shortcuts on this same timeline.
    const focus=()=>page.evaluate(()=>document.activeElement.id)
    assert.equal(await focus(),'playhead')
    assert.equal((await key('PageDown')).state.tick,'0')
    await key('Tab')
    assert.equal(await focus(),'nextMark')
  }
  for(let i=0;i<5;i++)touch?await click('#nextMark'):await key('PageDown')
  await capture('release',7)
  await page.selectOption('#camera','seat')
  await capture('seat',8)
  await page.selectOption('#camera','west')
  await seek(3920)
  await capture('mount',15)
  if(!touch){
    await page.focus('body > canvas')
    assert.equal((await key(',')).state.tick,'3919')
    assert.equal((await key('.')).state.tick,'3920')
  }
  await click('#inspect')
  assert.match(await page.locator('#studyClock').textContent(),/Replay/)
  await click('#leaveStudy')
  await capture('back',22)
  await click('#pause')
  await step(800)
  await click('#pause')
  await capture('play',24)
  await page.selectOption('#camera','map')
  await capture('map',25)
  if(touch){
    for(const [w,h] of [[320,568],[667,375],[width,height]]){
      await page.setViewportSize({width:w,height:h})
      await capture('map'+w,25)
    }
  }
  await click('#endReview')
  const live=await capture('live',28)
  assert.deepEqual(live.state,original.state)
  assert.deepEqual(live.events,original.events)
  assert.equal(live.mode,original.mode)
  await click('#log')
  await button('Replay this flight')
  await seek(400)
  await click('#fork')
  await button('Cancel')
  assert.equal((await read()).state.tick,'400')
  await click('#fork')
  await button('Branch with cutoff at T+550 s')
  await capture('child',36)
  await step(178000*50)
  await capture('failure',37)
  await click('#menu')
  await button('Save on this device')
  await page.reload()
  await page.locator('#resume').waitFor({timeout:18000})
  await click('#resume')
  await capture('failed-again',39)
  assert.ok(await page.locator('#testFlight').isVisible())
  assert.match(await page.locator('#testFlight').innerText(),/550/)
  await click('#log')
  await button('Return to original branch')
  const restored=await capture('restored',42)
  assert.deepEqual(restored.state,original.state)
  assert.ok(!await page.locator('#testFlight').isVisible())
  await click('#menu')
  await button('High arc exercise')
  await button('Start high arc exercise')
  for(let i=0;i<3;i++)await click('#primary')
  await step(1e7)
  const high=await capture('high')
  assert.equal(high.state.cause,'surface-intersection')
  assert.ok(await page.locator('#testFlight').isVisible())
  assert.match(await page.locator('#testFlight').textContent(),/7\.7°.*680/)
  assert.ok(high.state.altitude>400000 && high.state.perigee<0)
  await click('#log')
  assert.equal(high.state.tick,'14800')
  assert.ok(Math.abs(high.state.altitude-427089.660532)<.001)
  assert.match(await page.locator('#body').innerText(),/427\.090 km[\s\S]*-3186\.930 km[\s\S]*435\.647 km/)
  await capture('report')
  assert.deepEqual(errors,[])
  await writeFile(out+'/'+tag+'.json',JSON.stringify(records))
  console.log(tag,high.backend,high.driver,records.length,'views, protected parent, failure and high arc passed')
  await page.close()
 }
} finally {await browser.close()}
