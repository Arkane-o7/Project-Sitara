// Compare active browser projection, target loss and saved paths to Unreal.
import {execFileSync} from 'node:child_process'
import {openBrowser} from './browser.mjs'
import check from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'

const base=process.env.BASE??'http://127.0.0.1:4173'
const out=process.env.ART??'../artifacts/map/web'
const ue=process.env.UE??'../artifacts/ue'
// A current native CLI comparison is useful during browser iteration.
// The normal Unreal gate still requires the original capture directories.
const pilot=process.env.NATIVE_PILOT
const native=new Map()
if(pilot){
  check.ok(!process.env.UE,'Use one named comparison per run')
  const requests=['forecast 0','cmd 0 1 1 1 1 0','cmd 0 2 1 1 2 0','cmd 0 3 1 1 3 0']
  const points=[[5,3950,1],[6,11000,0],[7,18000,0],[8,100000,0],[20,178000,0]]
  for(const [,tick,body] of points)requests.push('advance '+tick+' 0','forecast '+body)
  const rows=execFileSync(pilot,[],{input:requests.join('\n')+'\n',encoding:'utf8',maxBuffer:8*1024*1024})
    .trim().split('\n').map(line=>JSON.parse(line))
  check.equal(rows.length,requests.length)
  for(const r of rows)check.equal(r.result,0)
  native.set(0,rows[0].forecast)
  points.forEach(([index],i)=>native.set(index,rows[5+i*2].forecast))
  console.log('Comparing to native pilot CLI only. Unreal parity remains a separate test.')
}else console.log('Comparing to Unreal captures.')
await mkdir(out,{recursive:true})
const browser=await openBrowser()
try {
 for(const [tag,q,width,height] of [['gpu','',1280,720],['gl','&backend=gl&quality=low',1366,768],
    ['touch','&quality=low',393,852]]){
  if(process.env.ONLY && process.env.ONLY!==tag)continue
  const touch=tag==='touch'
  const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch})
  const errors=[],data=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e)})
  page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text())}})
  const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
  const frame=async(ms=0)=>{await page.evaluate(t=>window.advanceTime(t),ms);return read()}
  const to=async t=>frame((t-Number((await read()).state.tick))*50)
  const key=async k=>{await page.keyboard.press(k);return frame()}
  const click=async q=>{await page.locator(q)[touch?'tap':'click']({timeout:4000});return frame()}
  const choose=async name=>{await page.selectOption('#camera',name);return frame()}
  const shot=async(name,index=-1)=>{
    const s=await frame()
    check.ok(s.map?.plan)
    const p=s.map.plan
    check.equal(p.tick,s.state.tick)
    check.equal(p.events,s.state.events)
    check.equal(p.model,s.state.model)
    if(index>=0){
      const path=ue+(tag==='gpu'?'/orbit/':'/orbit-low/')+'orbit-'+String(index).padStart(2,'0')+'.json'
      const a=pilot?native.get(index):JSON.parse(await readFile(path,'utf8')).forecast
      for(const k of ['tick','status','target','events','model'])check.equal(p[k],a[k])
      for(const k of ['path','history','windows']){
        const x=p[k].flat(),y=a[k].flat()
        check.equal(x.length,y.length)
        check.ok(x.every((v,i)=>Math.abs(v-y[i])<.0001),k)
      }
    }
    await page.screenshot({path:out+'/'+tag+'-'+name+'.png'})
    check.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
    const boxes=await page.evaluate(()=>{
      const selectors=['#hud header','#hud footer','#mapNumbers','#passes','#orbit #serviceBurn','#acceptance','#mapNav','#notice']
      const rect=q=>document.querySelector(q).getBoundingClientRect()
      const shown=selectors.filter(q=>rect(q).width)
      const bad=[]
      for(const q of [...shown,'#mapButtons button','#pathLayer','#followVehicle','#previewPoint','#whichData']){
        const {x,y,right,bottom,width,height}=rect(q)
        if(!width)continue
        if(x<-.1||y<-.1||right>innerWidth+.1||bottom>innerHeight+.1)bad.push([q,'off screen'])
        if(!selectors.includes(q)&&(width<44||height<44))bad.push([q,'touch size'])
      }
      shown.forEach((a,i)=>shown.slice(i+1).forEach(b=>{
        const x=rect(a),y=rect(b)
        if(x.left<y.right&&y.left<x.right&&x.top<y.bottom&&y.top<x.bottom)bad.push([a,b])
      }))
      return bad
    })
    check.deepEqual(boxes,[],name+' '+JSON.stringify(boxes))
    data.push({name,view:s.map,radius:s.state.radius,rotation:s.state.rotation})
    return s
  }
  await page.goto(base+'/flight.html?manual&probe'+q)
  await page.waitForFunction(()=>window.render_game_to_text&&document.querySelector('#loading').hidden)
  await click('#begin')
  const zero=await read()
  if(touch)await choose('map');else await key('4')
  check.equal((await read()).mode,'map')
  await shot('pad',0)
  if(touch)await choose('director');else await key('4')
  check.deepEqual((await read()).state,zero.state)
  for(let i=0;i<3;i++)await click('#primary')
  await to(3950)
  await choose('booster')
  await choose('map')
  check.equal((await shot('booster',5)).map.plan.target,'HS.1')
  const cycle=()=>touch?click('#bodyNext'):key('d')
  const peer=await cycle()
  check.equal(peer.map.plan.target,'HS.2')
  for(let i=0;i<=peer.state.parts.length&&(await read()).map.plan.target!=='HS.1';i++)await cycle()
  check.equal((await read()).map.plan.target,'HS.1')
  await to(11000)
  check.equal((await shot('surface',6)).map.plan.target,'stack')
  check.match(await page.locator('#notice').textContent(),/surface/)
  await to(18000)
  check.equal(await page.locator('#notice').isVisible(),false)
  await shot('transfer',7)
  if(touch){
    for(const [w,h] of [[width,height],[320,568],[667,375]]){
      await page.setViewportSize({width:w,height:h})
      check.equal(await page.locator('#orbit').getAttribute('data-detail'),'burn')
      for(const name of ['elements','passes','clear','burn']){
        await click('#whichData')
        check.equal(await page.locator('#orbit').getAttribute('data-detail'),name)
        await shot(name+w)
      }
    }
    await page.setViewportSize({width,height})
    await frame()
    const client=await page.context().newCDPSession(page)
    const pinch=(type,r)=>client.send('Input.dispatchTouchEvent',{type,
      touchPoints:r?[{x:196-r,y:450,id:1},{x:196+r,y:450,id:2}]:[]})
    await pinch('touchStart',34)
    await pinch('touchMove',62)
    await pinch('touchEnd',0)
    const pinched=await shot('zoom')
    check.ok(pinched.map.zoom>1.65)
    await click('#followVehicle')
    check.equal((await read()).map.zoom,1)
  }
  await to(100000)
  const orbit=await shot('coast',8)
  check.equal(orbit.state.phase,'qualifying')
  for(const i of [1,2,0]){
    if(touch)await click('#pathLayer');else await key('g')
    check.equal((await read()).map.layer,i)
  }
  if(touch){await page.locator('#previewPoint').fill('56');await frame()}
  else await key('w')
  const preview=await shot('preview')
  check.ok(preview.map.preview>0)
  check.deepEqual(preview.state,orbit.state)
  await click('#inspect')
  check.ok((await read()).study)
  await click('#leaveStudy')
  check.deepEqual((await read()).state,orbit.state)
  if(!touch){
    await page.focus('body > canvas')
    await key('ArrowRight')
    await key('=')
    const rotated=await shot('manual')
    check.equal(rotated.map.follow,false)
    await key('Home')
  }else await click('#followVehicle')
  check.equal((await read()).map.preview,0)
  await click('#menu')
  await page.getByRole('button',{name:'Save on this device'}).click()
  await frame()
  await to(178000)
  check.equal(await page.locator('#notice').isVisible(),false)
  const certified=await shot('certified',20)
  check.equal(certified.state.phase,'orbit')
  check.ok(certified.state.turns>=1)
  await page.reload()
  await page.waitForFunction(()=>window.render_game_to_text&&document.querySelector('#loading').hidden)
  await click('#resume')
  await choose('map')
  const resumed=await shot('restored',8)
  check.deepEqual(resumed.map.plan,orbit.map.plan)
  await to(178000)
  check.deepEqual((await read()).map.plan,certified.map.plan)
  await writeFile(out+'/'+tag+'.json',JSON.stringify(data))
  check.deepEqual(errors,[])
  console.log(tag,certified.backend,certified.driver,'map samples, selection, preview, orbit and restore passed')
  await page.close()
 }
}finally{await browser.close()}
