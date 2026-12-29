// Operate the public scene chooser. An independent native run issues the
// same actions without reading the browser command stream or film data.
import {strict as assert} from 'node:assert'
import {mkdir,writeFile,readFile} from 'node:fs/promises'
import {spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {openBrowser} from './browser.mjs'
const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/film-variants'
const options={
  Nominal:['branch 1350 2','advance 19400 0'],
  Short:['branch 1350 3','cmd 1350 4 5 2 10 550','advance 19400 0'],
  Hold:['branch 1060 4','cmd 1060 4 1 3 4 0','advance 1460 0','cmd 1460 5 1 3 5 0','advance 19800 0'],
  Escape:['branch 1060 5','cmd 1060 4 1 1 48 2','advance 7060 0']
}
const hash=v=>createHash('sha256').update(v).digest('hex')
const oracle=(variant,ticks)=>{
 const lines=['read','cmd 0 1 1 1 1 0','cmd 0 2 1 1 2 0','cmd 0 3 1 3 3 0',
   'advance 14500 0','save',...(options[variant]??[]),'save',...ticks.map(t=>'seek '+t)]
 const r=spawnSync(process.env.PILOT??'../build/native/pilot',[],{input:lines.join('\n')+'\n',encoding:'utf8',maxBuffer:8*1024*1024})
 assert.equal(r.status,0,r.stderr)
 const rows=r.stdout.trim().split('\n').map(s=>JSON.parse(s))
 assert.equal(rows.length,lines.length)
 assert.ok(rows.every(r=>!r.result),rows.find(r=>r.result)?.message)
 return {save:rows[lines.length-1-ticks.length].save,at:new Map(ticks.map((t,i)=>[t,rows[lines.length-ticks.length+i]]))}
}
await mkdir(out,{recursive:true})
const browser=await openBrowser()
try{
 for(const tier of ['gl','gpu']){
  if(process.env.ONLY&&process.env.ONLY!==tier)continue
  const page=await browser.newPage({viewport:{width:1366,height:768},reducedMotion:'reduce',acceptDownloads:true})
  const errors=[],proof={}
  page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
  page.on('console',e=>{if(e.type()==='error'||/shader error|validation error/i.test(e.text()))errors.push(e.text())})
  const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
  const el=id=>page.locator('#film'+id)
  const click=id=>el(id).click({timeout:4800})
  const shot=id=>page.screenshot({path:out+'/'+tier+'-'+id+'.jpg',quality:91})
  const stored=()=>page.evaluate(()=>Object.values(Object.fromEntries(Object.entries(localStorage).filter(([k])=>k.startsWith('sitara.film.1.')))).map(s=>JSON.parse(s)).sort((a,b)=>a.source.branch-b.source.branch))
  async function ready(branch,tick){
    try{
      await page.waitForFunction(([branch,tick])=>{
        if(!window.render_game_to_text)return false
        const f=JSON.parse(window.render_game_to_text())
        return f.presented===String(tick)&&f.state.branch===branch&&f.film.source.branch===branch&&!f.film.seeking
      },[branch,tick],{timeout:15000})
    }catch(e){
      await shot('failure')
      console.error('Wanted',branch,tick,'message',await el('Status').textContent(),await el('VariantError').textContent())
      throw e
    }
  }
  async function variants(){
    await click('Scenes')
    await click('Variants')
    await el('VariantPanel').waitFor()
  }
  async function field(id,v){
    await el(id).fill(String(v))
    await el(id).press('Enter')
  }
  const compare=async(t,b,ref)=>{
    await ready(b,t)
    const f=await read(),r=ref.at.get(t)
    assert.equal(f.film.source.record,ref.save)
    assert.deepEqual(f.events,r.events)
    assert.deepEqual(f.state,r.state)
    assert.doesNotMatch(await el('Status').textContent(),/unavailable/i)
    return f
  }
  await page.goto(base+'/flight.html?film=launch&mute&probe&'+(tier==='gl'?'backend=gl&quality=low':'quality=high'))
  await ready(1,1200)
  await field('Focal',24)
  await page.locator('#keyPose').click()
  await field('Tick',1350)
  await ready(1,1350)
  await field('Focal',30)
  await page.locator('#keyPose').click()
  await click('Save')
  const initial=(await stored())[0]
  assert.equal(initial.cameras[0].keys.length,2)
  const parent=oracle('parent',[1350])
  await compare(1350,1,parent)
  for(const [variant,b,ticks] of [
    ['Nominal',2,[1350,3919,3920,3921,3919,3920,17569,19400]],
    ['Short',3,[1350,3919,3920,3921,3919,3920,12199,12200]],
    ['Hold',4,[1060,1459,1460,1599,1600,4320,19800]],
    ['Escape',5,[1060,1065,1140,1675,4801]]
  ]){
    await variants()
    if(b===2){
      await shot('choices')
      await el('BurnEnd').fill('42')
      await click('VariantShort')
      assert.ok(await el('VariantPanel').isVisible())
      assert.equal((await stored()).length,1)
    }
    await click('Variant'+variant)
    const ref=oracle(variant,ticks)
    for(const [index,t] of ticks.entries()){
      if(index)await field('Tick',t)
      const f=await compare(t,b,ref)
      if(index===0||t===1065||index===ticks.length-1)await shot(variant+'-'+t)
      if(t===1065||t===3919||t===4320||index===ticks.length-1)assert.equal(f.film.mount,'chase')
      if(b===5&&t===1060)assert.match(await el('Time').textContent(),/00:00:00\.00/)
    }
    if(b!==2){
      const kind=b===3?'early-cutoff':b===4?'hold':'escape-ignition'
      await click('Scenes')
      await page.locator('[data-scene="'+kind+'"]').click()
      await compare(b===3?12200:1060,b,ref)
    }
    const list=await stored()
    assert.deepEqual(list[0],initial)
    assert.equal(list.length,b)
    const latest=list.at(-1)
    assert.equal(latest.origin.id,initial.id)
    assert.equal(latest.source.record,ref.save)
    if(b===4)assert.deepEqual(latest.cameras[0].keys.map(k=>k.tick),[1600,1750])
    proof[variant]={end:latest.source.end,ticks,checksum:hash(ref.save)}
    console.log(tier,variant,latest.source.branch,latest.source.end,hash(ref.save).slice(0,14))
    await variants()
    if(b===4)assert.equal(await el('VariantHold').isEnabled(),false)
    await click('VariantParent')
    await compare(1350,1,parent)
  }
  const saved=await stored()
  await page.reload()
  await ready(1,1200)
  await click('Library')
  await shot('library')
  for(const variant of ['Nominal','Short','Hold','Escape']){
    const {ticks}=proof[variant]
    const p=saved.find(p=>hash(p.source.record)===proof[variant].checksum)
    const libraryEntry=page.locator('[data-open="'+p.id+'"]')
    if(!await libraryEntry.isVisible())await click('Library')
    await libraryEntry.click()
    await compare(ticks[0],p.source.branch,oracle(variant,ticks))
  }
  await click('Library')
  const wait=page.waitForEvent('download')
  await click('Download')
  const file=await wait
  const text=await readFile(await file.path(),'utf8')
  const exported=JSON.parse(text)
  assert.deepEqual(exported.source,saved.at(-1).source)
  await click('Library')
  await page.locator('[data-open="'+initial.id+'"]').click()
  await compare(1350,1,parent)
  await click('Library')
  await el('File').setInputFiles({name:'exchange.sitara-film',mimeType:'application/json',buffer:Buffer.from(text)})
  await compare(1060,5,oracle('Escape',[1060]))
  assert.deepEqual(await stored(),saved)
  assert.deepEqual(errors,[])
  await writeFile(out+'/'+tier+'.json',JSON.stringify(proof,null,2))
  await page.close()
 }
}finally{await browser.close()}
