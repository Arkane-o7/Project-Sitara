// Visit the actual simulated recovery, repeat the cut backwards and inspect
// clean PNGs. Reference ticks apply to the nominal exercise only.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'
import {createHash} from 'node:crypto'
import {Vector3,Quaternion} from 'three'

const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/film-sea'
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
const shots={along:5110348,dark:5109916,sight:5109917,turn:5110300,reach:5110375,
  stroke:5110400,ring:5110433,secure:5110872,board:5111001,tow:5111403,stern:5136220}
const browser=await openBrowser()
await mkdir(out,{recursive:true})
try{
 for(const tier of ['gl','gpu']){
  if(process.env.ONLY&&process.env.ONLY!==tier)continue
  const page=await browser.newPage({viewport:{width:1440,height:868},acceptDownloads:true,reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  page.on('console',m=>{if(m.type()==='error'||/shader error|validation error/i.test(m.text()))errors.push(m.text())})
  const ready=t=>page.waitForFunction(t=>{
    const p=window.render_game_to_text&&JSON.parse(window.render_game_to_text())
    return p?.presented===String(t)&&!p?.film?.seeking
  },t,{timeout:70000})
  const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
  const el=id=>page.locator('#film'+id)
  const jump=async t=>{
    await el('Tick').fill(String(t))
    await el('Tick').press('Enter')
    await ready(t)
  }
  const still=async name=>{
    const item=page.waitForEvent('download')
    await el('Still').click({timeout:8000})
    const download=await item
    await download.saveAs(out+'/'+tier+'-'+name+'.png')
    await download.delete()
  }
  const close=process.env.TIMED==='swim'
  const cue=close?'swim&preroll=5':'boat'
  const url=base+'/flight.html?film='+cue+'&mute&probe&'+(tier==='gl'?'backend=gl&quality=low':'quality=high')
  await page.goto(url)
  await ready(close?shots.ring-100:shots.along)
  const original=await read()
  if(process.env.TIMED){
    if(!close)await jump(shots.along-60)
    // Exercise ordinary transport. Observe presented mission ticks, not
    // display refreshes, and retain misses instead of filling any gaps.
    await page.evaluate(end=>{
      window.timing=[]
      const watch=()=>{
        const {film,presented}=JSON.parse(window.render_game_to_text())
        if(film.playing&&presented!==window.timing.at(-1)?.tick){
          window.timing.push({tick:presented,time:performance.now(),mount:film.mount})
        }
        if(+presented<end&&(!window.timing.length||film.playing))requestAnimationFrame(watch)
      }
      requestAnimationFrame(watch)
    },shots.ring+(close?90:42))
    await el('Play').click()
    await page.waitForFunction(end=>+window.timing?.at(-1)?.tick>=end,shots.ring+(close?90:42),{timeout:42000})
    await el('Play').click()
    const rows=await page.evaluate(()=>window.timing)
    const times=rows.slice(1).map((v,i)=>v.time-rows[i].time).sort((a,b)=>a-b)
    const missing=+rows.at(-1).tick-rows[0].tick+1-rows.length
    console.log(tier,rows.length,'presented',missing,'missed. Median, p95, peak ms',
      ...[.5,.95,1].map(q=>times[Math.floor(q*(times.length-1))].toFixed(2)))
    assert.ok(rows.every((r,i)=>!i||+r.tick>+rows[i-1].tick))
    if(close){
      const run=rows.filter((r,i)=>!i||r.mount!==rows[i-1].mount)
      console.log(tier,'camera cuts',run.map(r=>[r.mount,r.tick]))
      assert.deepEqual(run.map(r=>r.mount),['chase','swimmer','chase'])
      const camera=original.film.cameras.find(c=>c.pose.mount==='swimmer')
      const [a,b]=camera.keys.map(k=>k.tick)
      for(const row of rows)assert.equal(row.mount,+row.tick>=a&&+row.tick<=b?'swimmer':'chase')
    }
    await writeFile(out+'/'+tier+'-timing.json',JSON.stringify(rows))
    assert.deepEqual(errors,[])
    await page.close()
    continue
  }
  await page.screenshot({path:out+'/'+tier+'-desk.jpg',quality:91})
  for(const [name,t] of Object.entries(shots)){
    if(name!=='along')await jump(t)
    // The later swimmer insert is a different framing. Keep the original
    // wide camera on air for a registered comparison against Web-21.
    const edit=(await read()).film
    if(edit.mount==='swimmer'){
      const wide=edit.cameras.find(c=>c.name==='Recovery')
      assert.ok(wide)
      await el('Camera').selectOption(String(wide.id))
    }
    const {film,state,backend,actors,eye,optics,lightAtSea,events}=await read()
    assert.equal(film.mount,'chase')
    assert.equal(backend,tier==='gl'?'WebGL 2':'WebGPU')
    assert.equal(!!state.sunlit,false)
    assert.equal(state.tick,String(t))
    assert.deepEqual(film.source,original.film.source)
    const poses=state.recovery.view.poses
    const boat=poses.find(p=>p.id==='REC.Boat')
    const swimmer=poses.find(p=>p.id==='REC.Swimmer')
    const local={}
    const [w,x,y,z]=state.site
    for(const p of [boat,swimmer].filter(Boolean)){
      const offset=new Vector3(...p.r).sub(new Vector3(...state.r)).applyQuaternion(new Quaternion(x,y,z,w).invert())
      const match=actors.find(a=>a.id===p.id)
      local[p.id]=[offset.x,offset.z,-offset.y]
      assert.ok(match&&new Vector3(...local[p.id]).distanceTo(new Vector3(...match.position))<1e-6)
    }
    assert.equal(!!swimmer,t>=shots.along&&t<shots.board)
    const info={eye,optics,local,lightAtSea,actors:actors.filter(a=>a.id==='REC.Boat'||a.id==='REC.Swimmer'),
      tick:t,view:state.recovery.view.shot,hash:hash([state,events]),focus:film.focusPlane,
      exposure:film.exposure,mount:film.mount,focal:film.focal,source:hash(film.source)}
    console.log(tier,name,t,film.mount,film.focusPlane.toFixed(2),JSON.stringify(local['REC.Swimmer']?.map(v=>v.toFixed(1))))
    await writeFile(out+'/'+tier+'-'+name+'.json',JSON.stringify(info))
    await still(name)
    assert.deepEqual(errors,[])
  }
  await jump(shots.along)
  const restored=await read()
  for(const key of ['eye','optics','state','actors','events','lightAtSea'])assert.deepEqual(restored[key],original[key])
  await still('repeat')
  await page.close()
 }
}finally{await browser.close()}
