// Verify clean pixels from the player across lenses, undo, save and offline output.
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'
const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/film-grade'
const browser=await openBrowser()
await mkdir(out,{recursive:true})
try{
 for(const tier of ['gl','gpu']){
  if(process.env.ONLY&&process.env.ONLY!==tier)continue
  const page=await browser.newPage({viewport:{width:1366,height:768},acceptDownloads:true})
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  page.on('console',e=>{if(e.type()==='error'||/shader error|validation error/i.test(e.text()))errors.push(e.text())})
  const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
  const wait=t=>page.waitForFunction(t=>window.render_game_to_text&&JSON.parse(window.render_game_to_text()).presented===String(t),t,{timeout:25000})
  const node=id=>page.locator('#film'+id)
  const click=id=>node(id).click({timeout:5000})
  const field=async(id,value)=>{await node(id).fill(String(value));await node(id).blur()}
  const seek=async t=>{await node('Tick').fill(String(t));await node('Tick').press('Enter');await wait(t)}
  const choose=(id,s)=>node(id).selectOption(String(s))
  const shot=id=>page.screenshot({path:out+'/'+tier+'-'+id+'.png'})
  const done=async()=>{
    await page.waitForFunction(()=>['done','error','stopped'].includes(document.querySelector('#filmExportPanel').dataset.state),{},{timeout:120000})
    const state=await node('ExportPanel').getAttribute('data-state')
    const status=await node('ProgressNote').innerText()
    console.log(tier,state,status)
    return state
  }
  await page.goto(base+'/flight.html?film=launch&mute&'+(tier==='gl'?'backend=gl&quality=low':'quality=high'))
  await wait(1200)

  const download=async(id,file)=>{
    const pending=page.waitForEvent('download',{timeout:14000})
    await click(id)
    await (await pending).saveAs(file)
  }
  const proof=[]
  function pixels(name,file){
    const rgb=execFileSync('magick',[file,'-alpha','off','-depth','8','rgb:-'],{maxBuffer:9e6})
    let colour=0,red=0,blue=0,light=0,highest=0
    for(let i=0;i<rgb.length;i+=3){
      const r=rgb[i],g=rgb[i+1],b=rgb[i+2]
      red+=r;blue+=b;light+=r+g+b
      const delta=Math.max(r,g,b)-Math.min(r,g,b)
      colour+=delta
      highest=Math.max(highest,delta)
    }
    const n=rgb.length/3
    proof.push({name,colour:colour/n,red:red/n,blue:blue/n,luma:light/rgb.length,highest})
    console.log(tier,name,'chroma',+(colour/n).toFixed(2),'R-B',+((red-blue)/n).toFixed(2),'max',highest)
    return {rgb,colour:colour/n,rb:(red-blue)/n,highest}
  }
  async function still(name){
    const file=out+'/'+tier+'-'+name+'.png'
    await download('Still',file)
    return pixels(name,file)
  }
  const source=await read()
  await field('Focal',35)
  const raw=await still('raw')
  assert.ok(raw.colour>3)
  await page.locator('#filmGradeFields summary').click({timeout:3000})
  await choose('Guides','thirds')
  const checkGuide=async mode=>{
    const info=await node('Marks').evaluate(g=>{
      const box=g.getBoundingClientRect()
      const c=document.querySelector('#filmStage canvas').getBoundingClientRect()
      const frame=g.querySelector('i').getBoundingClientRect()
      return {mode:g.dataset.guide,aspect:frame.width/frame.height,
        margin:(frame.x-box.x)/box.width,error:Math.max(...['x','y','width','height'].map(k=>Math.abs(box[k]-c[k])))}
    })
    assert.equal(info.mode,mode)
    assert.ok(info.error<=1,'Guides must fit the preview canvas')
    if(mode==='safe')assert.ok(Math.abs(info.margin-.05)<.002)
    if(mode==='scope')assert.ok(Math.abs(info.aspect-2.39)<.02)
  }
  await checkGuide('thirds')
  await shot('thirds')
  const guided=await still('guided')
  assert.ok(raw.rgb.equals(guided.rgb),'Guide leaked into the still')
  await choose('GradePreset','warm')
  const warm=await still('warm')
  assert.ok(warm.rb>raw.rb+2,'Warm grade should increase red relative to blue')
  await click('GradeToggle')
  const off=await still('off')
  assert.ok(raw.rgb.equals(off.rgb),'Bypass should reproduce the source')
  await click('Undo')
  const restored=await still('restored')
  assert.ok(warm.rgb.equals(restored.rgb),'Undo must restore the exact grade')
  await choose('GradePreset','cool')
  const cool=await still('cool')
  assert.ok(cool.rb<warm.rb-5)
  await field('Warmth',29)
  await field('Contrast',115)
  await field('Saturation',115)
  assert.equal(await node('GradePreset').inputValue(),'custom')
  const custom=await read()
  assert.deepEqual([custom.film.warmth,custom.film.contrast,custom.film.saturation],[29,115,115])
  await choose('Guides','safe')
  await checkGuide('safe')
  await shot('custom')
  await choose('GradePreset','mono')
  const mono=await still('mono')
  assert.ok(mono.highest<=1,'Monochrome still has colour')
  assert.deepEqual((await read()).state,source.state)
  await choose('Guides','scope')
  await checkGuide('scope')
  await shot('scope')
  await page.locator('#keyPose').click()
  await seek(1240)
  await choose('GradePreset','neutral')
  await page.locator('#keyPose').click()
  await seek(1220)
  const middle=await read()
  assert.equal(middle.film.saturation,50)
  await still('mid')
  await seek(1200)
  await click('Save')
  const before=await read()
  assert.equal(before.film.source.record,source.film.source.record)
  await click('Export')
  await field('In',1200)
  await field('Out',1203)
  await choose('Resolution','960x540')
  await choose('Fps','20/1')
  await node('Resume').uncheck()
  await click('Render')
  assert.equal(await done(),'done')
  const zip=out+'/'+tier+'-grade.zip'
  await download('DownloadFrames',zip)
  await click('ExportClose')
  const names=execFileSync('unzip',['-Z1',zip],{encoding:'utf8'}).trim().split('\n').filter(s=>s.endsWith('.png'))
  assert.equal(names.length,3)
  for(const [i,n] of names.entries()){
    const path=out+'/'+tier+'-output-'+i+'.png'
    await writeFile(path,execFileSync('unzip',['-p',zip,n],{maxBuffer:3e6}))
    const frame=pixels('frame-'+i,path)
    if(!i)assert.ok(frame.highest<=1)
    else assert.ok(frame.colour>0)
  }
  await page.reload()
  await wait(1200)
  await click('Library')
  await page.locator('#filmProjects [data-open]').first().click()
  await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).film.saturation===0)
  const reopened=await still('reopened')
  assert.ok(mono.rgb.equals(reopened.rgb))
  assert.deepEqual((await read()).film.source,source.film.source)
  await page.locator('#filmFocusFields summary').click()
  await choose('Iris','2')
  await field('Focus',3)
  const blurred=await still('blurred')
  assert.ok(blurred.highest<=1&&!blurred.rgb.equals(mono.rgb))
  assert.deepEqual(errors,[])
  await writeFile(out+'/'+tier+'.json',JSON.stringify(proof,null,2))
  await page.close()
 }
}finally{await browser.close()}
