// Fly the real worker through the same orbital fault on touch and keyboard.
import {chromium} from 'playwright'
import check from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'

const base=process.env.BASE??'http://127.0.0.1:4173'
const out=process.env.ART??'../artifacts/systems/web'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']})
try{
 for(const [tag,query,width,height] of [['gpu','',1280,720],['gl','&backend=gl&quality=low',1024,576],
     ['touch','&quality=low',393,852],['small','&backend=gl&quality=low',320,568]]){
  if(process.env.ONLY&&!process.env.ONLY.split(',').includes(tag))continue
  const touch=width<500
  const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch})
  const errors=[],data=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
  const frame=async(ms=0)=>{await page.evaluate(t=>window.advanceTime(t),ms);return read()}
  const to=async t=>frame((t-Number((await read()).state.tick))*50)
  const key=async k=>{await page.keyboard.press(k);return frame()}
  const click=async q=>{await page.locator(q)[touch?'tap':'click']({timeout:3000});return frame()}
  // Playwright deliberately refuses locator.click on aria-disabled controls.
  // Use a physical pointer at the visible switch to exercise its own lockout.
  const attempt=async q=>{
    const item=page.locator(q)
    check.equal(await item.getAttribute('aria-disabled'),'true')
    await item.scrollIntoViewIfNeeded()
    const {x,y,width,height}=await item.boundingBox()
    const cx=x+width/2,cy=y+height/2
    check.equal(await item.evaluate((node,[x,y])=>node.contains(document.elementFromPoint(x,y)),[cx,cy]),true)
    if(touch)await page.touchscreen.tap(cx,cy)
    else await page.mouse.click(cx,cy)
    return frame()
  }
  const shot=async name=>{
    const s=await frame()
    if(process.env.MEASURE)console.log(name,JSON.stringify(await page.evaluate(()=>({
      x:scrollX,y:scrollY,client:document.documentElement.clientWidth,visual:visualViewport.width,
      scroll:document.documentElement.scrollWidth,inner:innerWidth,rects:['canvas','#hud','#menu','#showSystems','#instruments','#procedure','#hud footer','#hud header'].map(n=>{
        const {x,y,width,height}=document.querySelector(n).getBoundingClientRect()
        return [n,...[x,y,width,height].map(Math.round)]
      })}))))
    const layout=await page.evaluate(()=>{
      const d=document.querySelector('#systems')
      const qs=d.open?['#systems .sysBar','#systems .sysSummary','#sysValues','#sysRack','#sysFooter']:
        ['#menu','#showSystems','#hud .clock','#hud .controls']
      const rect=q=>document.querySelector(q).getBoundingClientRect()
      const shown=qs.filter(q=>rect(q).width)
      const bad=[]
      if(document.documentElement.scrollWidth>document.documentElement.clientWidth+1||
         Math.abs(visualViewport.offsetLeft)>.5||scrollX)
        bad.push(['page width',document.documentElement.scrollWidth,document.documentElement.clientWidth,
          scrollX,visualViewport.offsetLeft])
      if(d.open&&d.scrollWidth>d.clientWidth+1)bad.push('overflow')
      for(const q of shown){
        const a=rect(q)
        if(a.x<-.5||a.right>innerWidth+.5)bad.push([q,'bounds',a.x,a.right])
      }
      shown.forEach((a,i)=>shown.slice(i+1).forEach(b=>{
        const x=rect(a),y=rect(b)
        if(Math.min(x.right,y.right)-Math.max(x.left,y.left)>.5&&
           Math.min(x.bottom,y.bottom)-Math.max(x.top,y.top)>.5)bad.push([a,b])
      }))
      for(const b of document.querySelectorAll(d.open?'#systems button':'#showSystems')){
        const x=b.getBoundingClientRect()
        if(x.width&&(x.width<44||x.height<44))bad.push([b.id,b.textContent,x.width,x.height])
      }
      return bad
    })
    await page.screenshot({path:out+'/'+tag+'-'+name+'.png'})
    check.deepEqual(layout,[],name+JSON.stringify(layout))
    data.push({name,state:s.state,events:s.events})
    return s
  }
  await page.goto(base+'/flight.html?manual&probe'+query)
  await page.waitForFunction(()=>window.render_game_to_text&&document.querySelector('#loading').hidden)
  await click('#begin')
  check.equal(await page.locator('#showSystems').isVisible(),false)
  for(let i=0;i<3;i++)await click('#primary')
  const pad=await read()
  check.ok(pad.state.habitat?.powered,'Missing the powered cabin state')
  await shot('header')
  const open=()=>touch?click('#showSystems'):key('F4')
  const close=()=>touch?click('#systemsBack'):key('F4')
  const hit=(bit,k='Enter')=>touch?click('#circuit'+bit):key(k)
  await open()
  await shot('locked')
  check.equal(await page.getByRole('switch').count(),8)
  check.equal(await page.locator('#circuit4').getAttribute('aria-disabled'),'true')
  check.deepEqual((await (touch?attempt('#circuit4'):hit(4))).state,pad.state)
  await close()
  const release=Number((await to(17569)).state.releaseTick)
  for (const [j,label] of ['folded','early','half','late','open'].entries()){
    await to(release+16369+j*210)
    const s=await shot(label)
    const h=s.state.habitat
    const [top,bottom]=await page.evaluate(()=>{
      const rect=q=>document.querySelector(q).getBoundingClientRect()
      return [Math.max(rect('#hud header').bottom,innerWidth<600?rect('#instruments').bottom:0),
        Math.min(rect('#hud footer').top,innerWidth<600?rect('#procedure').top:innerHeight)]
    })
    check.ok(Math.abs(h.deployed-j*.25)<1e-6,label+' '+s.state.tick+' '+h.deployed)
    check.equal(s.wings.length,12)
    for (const [i,row] of s.wings.entries()){
      check.equal(row.id,'wing'+'LR'[Math.floor(i/6)]+i%6)
      const sim=h.wings[i]??{offset:[0,0,0],rotation:[1,0,0,0]}
      check.ok(row.visible)
      check.ok(row.pose.every((v,k)=>Math.abs(v-[...sim.offset,...sim.rotation][k])<1e-7))
      const y=(1-row.max[1])*.5*height,b=(1-row.min[1])*.5*height
      check.ok(y>top&&b<bottom,[tag,label,row.id,y,b,top,bottom].join(' '))
      for(const v of [...row.min.slice(0,2),...row.max.slice(0,2)])
        check.ok(Math.abs(v)<1,label+' '+row.id+' clipped at '+v)
    }
    if(j===2){
      await key('i')
      if(touch)await page.selectOption('#component','SM')
      else await click('[data-study="SM"]')
      const chosen=await frame()
      check.equal(chosen.study.id,'SM')
      check.deepEqual(chosen.study.shown,['SM'])
      check.match(await page.locator('#partEstimate').textContent(),/Estimated folds/)
      await shot('study')
      const cut=await key('3')
      check.equal(cut.study.view,3)
      check.ok(cut.study.caps>0&&cut.study.wingArea>0)
      const moved=await frame(500)
      check.ok(moved.study.wingArea>0&&moved.study.wingArea!==cut.study.wingArea)
      for(const [i,w] of moved.study.wings.entries()){
        const p=moved.state.habitat.wings[i]
        check.deepEqual(w.pose,[...p.offset,...p.rotation])
      }
      const oblique=await key('k')
      check.ok(oblique.study.caps>0)
      await shot('oblique')
      const back=await key('i')
      check.equal(back.study,null)
      check.deepEqual(back.state,moved.state)
    }
  }
  await to(178000)
  const seat=await key('x')
  check.equal(seat.mode,'seat')
  check.equal(seat.state.phase,'orbit')
  check.ok(seat.cabin.active)
  await shot('seat')
  await open()
  await shot('view')
  await click('#systemsPause')
  const held=await frame(2500)
  check.ok(held.state.paused)
  check.deepEqual((await attempt('#circuit4')).state,held.state)
  await click('#systemsPause')
  await page.selectOption('#systemsRate','1000')
  await frame()
  if(!touch)await page.locator('#circuit4').focus()
  const disabled=await hit(4)
  check.ok(!(disabled.state.habitat.switches&4))
  check.ok(disabled.state.habitat.drawnW<seat.state.habitat.drawnW)
  await to(198000)
  const high=await shot('alarm')
  check.ok(high.state.habitat.co2Pa>550&&high.state.habitat.alarms===8)
  check.equal(high.state.rate,1)
  check.match(await page.locator('#systemWarnings').textContent(),/High CO/)
  const ack=await (touch?click('#systemsAck'):key('z'))
  check.equal(ack.state.habitat.ack,8)
  check.equal(ack.state.rate,1000)
  check.equal(ack.state.habitat.co2Pa,high.state.habitat.co2Pa)
  await click('#circuit4')
  await to(218000)
  const clear=await shot('clear')
  check.ok(clear.state.habitat.co2Pa<550&&clear.state.habitat.alarms===0)
  if(!touch)await key('ArrowUp')
  const guard=await hit(64)
  check.deepEqual(guard.state,clear.state)
  await shot('guard')
  await key('Escape')
  check.ok(await page.locator('#systems').isVisible())
  await hit(64)
  const off=await hit(64)
  check.ok(!off.state.habitat.powered&&!off.cabin.active)
  check.ok(!await page.locator('#sysValues').isVisible())
  await shot('blackout')
  await close()
  await shot('dark')
  await open()
  const on=await click('#circuit64')
  check.ok(on.state.habitat.powered&&on.cabin.active)
  const radio=await click('#circuit16')
  check.ok(!radio.state.habitat.radio&&radio.state.habitat.drawnW<on.state.habitat.drawnW)
  await click('#circuit16')
  const experiment=await click('#circuit32')
  check.ok(experiment.state.habitat.radio&&experiment.state.habitat.drawnW>on.state.habitat.drawnW)
  await close()
  check.equal(await page.locator('#systems').isVisible(),false)
  check.deepEqual(errors,[])
  await writeFile(out+'/'+tag+'.json',JSON.stringify(data))
  console.log(tag,seat.backend,seat.driver,'CO2 rise / clear',high.state.habitat.co2Pa,clear.state.habitat.co2Pa,
    'W',on.state.habitat.drawnW,radio.state.habitat.drawnW,experiment.state.habitat.drawnW)
  await page.close()
 }
}finally{await browser.close()}
