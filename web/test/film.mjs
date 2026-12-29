// Exercise the public route. Time travel and lens changes go through visible controls.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {mkdir,writeFile} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'

const out=process.env.ART??'../artifacts/director'
const base=process.env.BASE??'http://127.0.0.1:4185'
await mkdir(out,{recursive:true})
const browser=await openBrowser()
const hashes=new Map()
function compare(label,r){
 const hash=createHash('sha256').update(JSON.stringify([r.state,r.events,r.film.source])).digest('hex')
 if(hashes.has(label))assert.equal(hash,hashes.get(label),label)
 else hashes.set(label,hash)
 assert.equal(r.presented,r.state.tick)
 return hash
}
try{
 for(const tier of ['gpu','gl']){
  if(process.env.ONLY&&tier!==process.env.ONLY)continue
  const page=await browser.newPage({viewport:{width:1440,height:900},acceptDownloads:true})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',e=>{if(e.type()==='error'||/shader error|validation error/i.test(e.text()))errors.push(e.text())})
  const shot=name=>page.screenshot({path:out+'/'+tier+'-'+name+'.png'})
  const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
  const at=tick=>page.waitForFunction(t=>window.render_game_to_text&&JSON.parse(window.render_game_to_text()).state.tick===String(t),tick,{timeout:20000})
  const jump=async tick=>{
   await page.locator('#filmTick').fill(String(tick))
   await page.locator('#filmTick').press('Enter')
   await at(tick)
  }
  await page.goto(base+'/flight.html?mute&probe&'+(tier==='gl'?'backend=gl&quality=low':'quality=high'))
  await page.waitForSelector('#begin')
  await shot('title')
  await page.getByRole('link',{name:'Direct a film'}).click({timeout:3500})
  await page.waitForSelector('#keyPose',{timeout:25000})
  await at(1200)
  const initial=await read()
  assert.equal(initial.backend,tier==='gl'?'WebGL 2':'WebGPU')
  assert.ok(initial.events.some(e=>e.kind==='ignition'&&e.tick==='1200'))
  compare('ignition',initial)
  const original=await page.evaluate(text=>{
   localStorage.setItem('sitara.rehearsal.1',text)
   localStorage.setItem('sitara.rehearsal.1.parent',text)
   return text
  },initial.film.source.record)
  await shot('open')
  await page.selectOption('#filmMount','range')
  await page.locator('#filmFocal').fill('1200')
  await page.locator('#filmFocal').press('Enter')
  await page.click('#keyPose')
  const a=await read()
  assert.equal(a.film.keys.length,1)
  await jump(1360)
  await page.locator('#filmFocal').fill('800')
  await page.locator('#filmFocal').press('Enter')
  await page.click('#keyPose')
  await shot('pair')
  await jump(1280)
  const mid=await read()
  console.log(tier,'midpoint',compare('lens',mid))
  assert.equal(mid.film.keys.length,2)
  assert.equal(mid.film.focal,1000)
  await page.click('#filmSave')
  await page.waitForSelector('#filmEditor[data-saved=true]')
  await shot('saved')
  const stored=await page.evaluate(()=>localStorage.getItem('sitara.rehearsal.1'))
  assert.equal(stored,original)
  for(let i=0;i<2;i++){
   await jump(3919)
   assert(!(await read()).events.some(e=>e.kind==='booster-release'))
   await page.locator('#filmNext').click()
   await at(3920)
   const b=await read()
   compare('staging',b)
   assert.equal(b.events.filter(e=>e.kind==='booster-release').length,1)
   await jump(1280)
   compare('lens',await read())
  }
  await page.reload()
  await page.waitForSelector('#keyPose',{timeout:25000})
  await page.click('#filmLibrary')
  await page.locator('#filmProjects [data-open]').first().click()
  await at(1280)
  const saved=await read()
  compare('lens',saved)
  assert.deepEqual(saved.state,mid.state)
  assert.deepEqual(saved.film.keys,mid.film.keys)
  assert.deepEqual(saved.optics,mid.optics)
  await shot('opened')
  const download=page.waitForEvent('download')
  await page.click('#filmStill')
  await (await download).saveAs(out+'/'+tier+'-still.png')
  const box=await page.locator('canvas').boundingBox()
  const crop=Math.round(box.width)+'x'+Math.round(box.height)+'+'+Math.round(box.x)+'+'+Math.round(box.y)
  const rgb=(name,...args)=>execFileSync('magick',[out+'/'+tier+'-'+name+'.png',...args,'-depth','8','rgb:-'],{maxBuffer:8e6})
  const still=rgb('still')
  for(const name of ['saved','opened'])
    assert.ok(rgb(name,'-crop',crop,'+repage').equals(still),tier+' '+name+' changed relative to the PNG')
  await page.selectOption('#filmMount','free')
  const prior=(await read()).eye
  await page.locator('canvas').press('w')
  assert.notDeepEqual((await read()).eye,prior)
  assert.equal(await page.evaluate(()=>localStorage.getItem('sitara.rehearsal.1')),stored)
  assert.equal(await page.evaluate(()=>localStorage.getItem('sitara.rehearsal.1.parent')),original)
  await writeFile(out+'/'+tier+'.json',JSON.stringify([initial,mid,saved]))
  assert.deepEqual(errors,[])
  console.log(tier,'ignition, two keys, staging twice, reopen, still and freestanding camera passed')
  await page.close()
 }
}finally{await browser.close()}
