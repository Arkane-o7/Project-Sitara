// Player workflow and an independent check of camera placement in the sea frame.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'
import {Vector3,Quaternion} from 'three'

const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/film-swim'
const browser=await openBrowser()
await mkdir(out,{recursive:true})
try{
 for(const [tier,query,w,h] of [['gl','backend=gl&quality=low',1440,868],
      ['gpu','quality=high',1440,868],['phone','backend=gl&quality=low',390,844]]){
  if(process.env.ONLY&&!process.env.ONLY.split(',').includes(tier))continue
  const mobile=tier==='phone'
  const page=await browser.newPage({viewport:{width:w,height:h},hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  page.on('console',m=>{if(m.type()==='error'||/shader error|validation error/i.test(m.text()))errors.push(m.text())})
  const ready=t=>page.waitForFunction(t=>{
    const p=window.render_game_to_text&&JSON.parse(window.render_game_to_text())
    return p?.presented===String(t)&&!p?.film?.seeking
  },t,{timeout:75000})
  const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
  const el=id=>page.locator('#film'+id)
  const click=id=>el(id)[mobile?'tap':'click']({timeout:6500})
  const field=async(id,v)=>{await el(id).fill(String(v));await el(id).press('Enter')}
  const jump=async t=>{await field('Tick',t);await ready(t)}
  const capture=async name=>{
    const item=page.waitForEvent('download')
    await click('Still')
    const download=await item
    await download.saveAs(out+'/'+tier+'-'+name+'.png')
    await download.delete()
  }
  await page.goto(base+'/flight.html?film=boat&mute&probe&'+query)
  await ready(5110348)
  const original=await read()
  await click('Scenes')
  const option=page.locator('[data-scene="swim"]')
  assert.equal(await option.count(),1,'No route to the swimmer')
  await option[mobile?'tap':'click']()
  await ready(5110433)
  const first=await read()
  for(const name of ['Side','Ahead','Above'])
    assert.equal(await page.getByRole('spinbutton',{name:new RegExp('^'+name+'\\b')}).count(),1)
  const tickFits=await el('Tick').evaluate(e=>{
    const css=getComputedStyle(e),ctx=document.createElement('canvas').getContext('2d')
    ctx.font=css.font
    return {text:ctx.measureText(e.value).width,width:e.clientWidth-parseFloat(css.paddingLeft)-parseFloat(css.paddingRight),
      font:css.font,box:css.width,container:e.parentElement?.clientWidth}
  })
  console.log(tier,'tick',JSON.stringify(tickFits))
  if(tickFits.text>tickFits.width)await page.screenshot({path:out+'/'+tier+'-clipped.png'})
  assert.ok(tickFits.text<=tickFits.width,'A seven-digit tick should be readable')
  assert.equal(first.film.mount,'swimmer')
  const [begin,end]=first.film.keys.map(k=>k.tick)
  assert.ok(begin>5110348&&begin<5110400&&end>5110433&&end<5110872)
  assert.deepEqual(first.film.source,original.film.source)
  const check=async(name,still=true)=>{
    const p=await read(),{state:f,film:l,optics:o}=p
    assert.equal(p.backend,tier==='gpu'?'WebGPU':'WebGL 2')
    assert.equal(l.mount,'swimmer')
    assert.equal(l.target,'native')
    const boat=f.recovery.view.poses.find(a=>a.id==='REC.Boat')
    const swimmer=f.recovery.view.poses.find(a=>a.id==='REC.Swimmer')
    const [qw,qx,qy,qz]=swimmer.q
    const centre=new Vector3(...f.r)
    const up=centre.clone().normalize()
    const inwards=centre.clone().sub(new Vector3(...boat.r)).projectOnPlane(up).normalize()
    const side=inwards.clone().cross(up).normalize()
    const [sw,sx,sy,sz]=f.site
    const global=v=>new Vector3(v[0],-v[2],v[1]).applyQuaternion(new Quaternion(sx,sy,sz,sw))
    const body=new Vector3(...swimmer.r)
    const mask=new Vector3(0,.197,.208).applyQuaternion(new Quaternion(qx,qy,qz,qw)).add(body)
    const camera=global(p.eye).add(centre)
    const axis=global(o.forward)
    const diff=camera.clone().sub(body)
    const actual=[side,inwards,up].map(dir=>dir.dot(diff))
    const mark=mask.clone().sub(camera)
    const off=axis.angleTo(mark)
    const err=Math.hypot(...actual.map((n,i)=>n-l.pos[i]))
    assert.ok(err<1e-6&&off<1e-6,'Tracking error '+err+' '+off)
    assert.ok(global(o.upward).angleTo(up.clone().projectOnPlane(axis))<1e-6)
    assert.ok(Math.abs(mark.length()-l.focusPlane)<1e-6)
    const margin=f.sea.water.clearance+global(p.eye).dot(up)
    assert.ok(margin>.18,'Low waterline clearance')
    console.log(tier,name,l.tick,'focus',l.focusPlane.toFixed(3),'height above datum',margin.toFixed(3))
    await writeFile(out+'/'+tier+'-'+name+'.json',JSON.stringify({state:f,eye:p.eye,optics:o,film:l,margin,off,err}))
    if(still)await capture(name)
    assert.deepEqual(errors,[])
  }
  await check('work')
  await page.screenshot({path:out+'/'+tier+'-desk.png'})
  for(const t of [begin-1,begin,5110400,5110432,5110433,5110434,end,end+1]){
    await jump(t)
    const {film}=await read()
    if(t<begin||t>end){
      assert.equal(film.mount,'chase')
      if(!mobile)await capture('cut-'+t)
    }else await check(String(t),!mobile)
  }
  await jump(5110433)
  await click('SwitchSide')
  const mirror=await read()
  assert.deepEqual(mirror.film.pos,[-first.film.pos[0],...first.film.pos.slice(1)])
  assert.deepEqual(mirror.film.keys.map(k=>k.pos[0]),first.film.keys.map(k=>-k.pos[0]))
  assert.deepEqual(mirror.film.source,first.film.source)
  assert.deepEqual(mirror.film.cuts,first.film.cuts)
  await check('whole')
  await page.screenshot({path:out+'/'+tier+'-side.png'})
  await click('Undo')
  assert.deepEqual((await read()).film,first.film)
  await click('Redo')
  assert.deepEqual((await read()).film,mirror.film)
  await field('East',4.3)
  await page.locator('#keyPose').click()
  assert.equal(await el('Guide').getAttribute('data-crossing'),'true')
  await field('East',-4.3)
  await field('Height',1.3)
  await page.locator('#keyPose').click()
  await click('Save')
  const saved=await read()
  assert.equal(saved.film.keys.length,3)
  assert.ok(saved.film.keys.every(v=>v.pos[0]<0))
  assert.equal(await el('Guide').getAttribute('data-crossing'),'false')
  assert.equal(saved.film.pos[0],-4.3)
  assert.equal(saved.film.pos[2],1.3)
  await check('reverse')
  await page.reload()
  await ready(5110348)
  await click('Library')
  await page.locator('#filmProjects button').first().click()
  await ready(5110433)
  const again=await read()
  for(const k of ['state','events','film','eye','optics'])assert.deepEqual(again[k],saved[k])
  await check('reopened')
  if(!mobile){
    const follow=first.film.cameras.find(c=>c.pose.mount==='swimmer')
    for(const t of [5110441,5110451,5110462,5110871,5110872,5110882,5110893,5110904,5110914,5110944]){
      await jump(t)
      if((await read()).film.mount!=='swimmer')await el('Camera').selectOption(String(follow.id))
      assert.ok((await read()).film.pos[0]<0)
      await check('pose-'+t)
    }
  }
  for(const t of [5110347,5111001]){
    await jump(t)
    assert.equal(await el('Mount').locator('option[value=swimmer]').isDisabled(),true)
  }
  assert.deepEqual(errors,[])
  await page.close()
 }
}finally{await browser.close()}
