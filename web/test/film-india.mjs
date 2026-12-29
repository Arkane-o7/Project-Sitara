// Check the editable Earth mount against an independent construction from
// the pilot state. No third-party map, camera value or flight is injected.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'
import {Vector3,Quaternion} from 'three'
const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/film-india'
const rad=Math.PI/180
const browser=await openBrowser()
await mkdir(out,{recursive:true})
try{
 for(const tier of ['gl','gpu']){
  if(process.env.ONLY&&process.env.ONLY!==tier)continue
  const page=await browser.newPage({viewport:{width:1520,height:910},hasTouch:true,reducedMotion:'reduce'})
  if(process.env.MEMORY)await page.addInitScript(()=>{
    // Observe only the square map allocations. No renderer state is set.
    const log=window.mapAllocations=[]
    const record=(side,height,levels,format)=>{
      if((side===height&&[960,1920].includes(side))||[3375,6750].includes(side))log.push({side,height,levels,format})
    }
    const gl=WebGL2RenderingContext.prototype
    const allocate=gl.texStorage2D
    gl.texStorage2D=function(target,levels,format,width,height){
      record(width,height,levels,format)
      return allocate.apply(this,arguments)
    }
    if(window.GPUDevice){
      const gpu=GPUDevice.prototype,create=gpu.createTexture
      gpu.createTexture=function(description){
        const texture=create.apply(this,arguments)
        record(texture.width,texture.height,texture.mipLevelCount,texture.format)
        return texture
      }
    }
  })
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  page.on('console',m=>{if(m.type()==='error'||/shader error|validation error/i.test(m.text()))errors.push(m.text())})
  const el=id=>page.locator('#film'+id)
  const click=id=>el(id).click({timeout:8000})
  const field=async(id,x)=>{await el(id).fill(String(x));await el(id).press('Enter')}
  const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
  const ready=t=>page.waitForFunction(t=>{
   const p=window.render_game_to_text&&JSON.parse(window.render_game_to_text())
   return p?.presented===String(t)&&!p?.film?.seeking
  },t,{timeout:70000})
  const check=async(name,exact=true)=>{
    const {state:f,eye,film,optics,backend,audio}=await read()
    assert.equal(backend,tier==='gl'?'WebGL 2':'WebGPU')
    assert.equal(film.mount,'earth')
    assert.equal(film.target,'surface')
    assert.equal(+f.tick,film.tick)
    const [w,x,y,z]=f.site
    const global=v=>new Vector3(v[0],-v[2],v[1]).applyQuaternion(new Quaternion(x,y,z,w))
    const camera=global(eye).add(new Vector3(...f.r))
    const axis=global(optics.forward).normalize()
    const l=film.longitude*rad+f.rotation,b=film.latitude*rad
    const target=new Vector3().setFromSphericalCoords(f.radius,Math.PI/2-b,Math.PI/2-l)
    // setFromSphericalCoords uses Y up. Rotate to the simulation's Z up.
    const mark=new Vector3(target.x,target.z,target.y)
    const ray=mark.clone().sub(camera)
    assert.ok(Math.abs(camera.length()-f.radius-f.altitude+75)<.1)
    if(film.level&&film.roll===0){
      const radial=camera.clone().projectOnPlane(axis).normalize()
      assert.ok(radial.angleTo(global(optics.upward))<1e-6,'tilted horizon')
    }
    const off=ray.angleTo(axis)/rad
    if(exact)assert.ok(off<1e-5,'camera off target by '+off+' degrees')
    const note=await el('GroundInfo').innerText()
    const visible=mark.dot(ray)<0
    assert.equal(note.startsWith('Below horizon'),!visible)
    if(visible)assert.ok(note.startsWith((ray.length()/1000).toFixed(1)+' km'))
    const sun=Math.asin(mark.clone().normalize().dot(new Vector3(...f.sun)))/rad
    assert.ok(note.endsWith(sun.toFixed(1)+'°'),note)
    await writeFile(out+'/'+tier+'-'+name+'.json',JSON.stringify({state:f,eye,film,optics,audio:audio.pose,off,visible,range:ray.length(),sun}))
    const item=page.waitForEvent('download')
    await click('Still')
    const download=await item
    await download.saveAs(out+'/'+tier+'-'+name+'.png')
    await download.delete()
    console.log(tier,name,film.tick,note,film.focal.toFixed(1),off.toFixed(7))
    assert.deepEqual(errors,[])
  }
  const route=(process.env.QUERY??'')+'&mute&probe&'+(tier==='gl'?'backend=gl&quality=low':'quality=high')
  await page.goto(base+'/flight.html?film=india'+route)
  await ready(124917)
  const original=await read()
  await page.screenshot({path:out+'/'+tier+'-desk.jpg',quality:91})
  await check('mid')
  for(const [tick,name] of [[124847,'first'],[124986,'last']]){
    await field('Tick',tick)
    await ready(tick)
    await check(name)
  }
  await field('Tick',124917)
  await ready(124917)
  const again=await read()
  for(const k of ['state','eye','optics','events'])assert.deepEqual(again[k],original[k])
  await field('Longitude',-104)
  await check('hidden')
  await field('Longitude',80.23)
  await field('Latitude',13.72)
  await field('Focal',96)
  await check('shar')
  await field('Tick',1192937)
  await ready(1192937)
  await check('city')
  await el('Mount').selectOption('chase')
  await el('Mount').selectOption('earth')
  await field('Latitude',13.72)
  await field('Longitude',80.23)
  await field('Focal',20)
  await check('night')
  if(process.env.WORLD){
    await field('Tick',75000)
    await ready(75000)
    await el('Mount').selectOption('earth')
    await field('Latitude',1.6)
    await field('Longitude',-76.15)
    await field('Focal',16)
    if(!await el('Exposure').isVisible())await el('FocusFields').locator('summary').click()
    await field('Exposure',1.4)
    await check('andes')
  }
  if(process.env.COMPARE){
    if(!await el('Exposure').isVisible())await el('FocusFields').locator('summary').click()
    for(const tick of [124917,242617,1783099,1900755,3441273,3558913]){
      await field('Tick',tick)
      await ready(tick)
      await el('Mount').selectOption('chase')
      await el('Mount').selectOption('earth')
      await el('Level').check()
      await field('Exposure',tick===3441273?1:-.65)
      await field('Focal',tick===124917?23:47)
      await check('pass-'+tick)
    }
  }
  if(process.env.MEMORY){
    const atlas=await page.evaluate(()=>window.mapAllocations)
    console.log(tier,JSON.stringify(atlas))
    await writeFile(out+'/'+tier+'-maps.json',JSON.stringify(atlas))
    const side=tier==='gl'?960:1920
    // WebGL SRGB8_ALPHA8 / R8 and WebGPU rgba8unorm-srgb / r8unorm.
    for(const [width,format] of [[side,tier==='gl'?0x8c43:'rgba8unorm-srgb'],
      [side,tier==='gl'?0x8229:'r8unorm'],[1920,tier==='gl'?0x8229:'r8unorm']]){
      assert.ok(atlas.some(m=>m.side===width&&m.format===format&&m.levels>=10))
    }
    const single=atlas.filter(m=>m.format===(tier==='gl'?0x8229:'r8unorm'))
    assert.equal(single.length,3)
    assert.ok(single.some(m=>tier==='gl'?m.side===3375&&m.height===1688:m.side===6750&&m.height===3375))
    let texels=0
    for(let {side,height,levels,format} of atlas)while(levels--){
      texels+=side*height*([0x8229,'r8unorm'].includes(format)?1:4)
      side=Math.max(1,side>>1)
      height=Math.max(1,height>>1)
    }
    console.log('Map storage including existing coast, ignoring alignment',texels)
    assert.ok(texels<(tier==='gl'?19000000:60500000))
  }
  assert.deepEqual(errors,[])
  await page.close()
 }
}finally{await browser.close()}
