import {openBrowser} from './browser.mjs'
import {resolve} from 'node:path'
import {mkdir,writeFile,readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const dir=resolve(process.env.ART),source=resolve(process.env.UNMARKED)
const base=process.env.BASE
assert.match(base,/^http:\/\/127\.0\.0\.1:[0-9]+$/)
await mkdir(dir)
const browser=await openBrowser()
try{
  const page=await browser.newPage()
  const errors=[],seen=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error'||/shader error|validation error/i.test(m.text()))errors.push(m.text().slice(0,160))})
  await page.route('**/part-studio.html',r=>r.fulfill({contentType:'text/html',body:'<main id="panel"><div id="contents"></div></main>'}))
  for(const file of ['vehicle.glb','pad.glb','assembly.json']){
    const body=await readFile(resolve(source,file))
    await page.route('**/'+file,r=>{seen.push(file);return r.fulfill({body})})
  }
  await page.goto(base+'/part-studio.html')
  const {tiles,image}=await page.evaluate(async()=>await (await import('/test/part-studio.js')).render())
  await writeFile(dir+'/parts.webp',Buffer.from(image.split(',')[1],'base64'))
  await writeFile(dir+'/inventory.json',JSON.stringify(tiles,null,2))
  assert.deepEqual(seen.sort(),['assembly.json','pad.glb','vehicle.glb'])
  assert.deepEqual(errors,[])
  assert.equal(tiles.length,47)
  for(const tile of tiles){
    assert.ok(tile.pixels>480,tile.name+' has '+tile.pixels+' pixels')
    assert.equal(tile.edge,0,tile.name+' clipped')
  }
  console.log(tiles.length,'original models, min area',Math.min(...tiles.map(t=>t.pixels)),'px')
}finally{await browser.close()}
