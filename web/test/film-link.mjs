// Direct entry points must build the same recordings as the scene chooser.
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {mkdir} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'
import {yardCommands} from './yard-route.mjs'
import {departureCommands} from './crew-route.mjs'
const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/film-link'
await mkdir(out,{recursive:true})
const reference=(series,tick)=>{
  const r=spawnSync(process.env.PILOT??'../build/native/pilot',[],{
    input:[...series,'seek '+tick].join('\n')+'\n',encoding:'utf8',maxBuffer:16*1024*1024})
  assert.equal(r.status,0,r.stderr)
  const replies=r.stdout.trim().split('\n').map(s=>JSON.parse(s))
  assert.ok(replies.every(s=>!s.result))
  return {state:replies.at(-1).state,record:replies.at(-2).save,events:replies.at(-1).events}
}
const launch=['read','cmd 0 1 1 1 1 0','cmd 0 2 1 1 2 0','cmd 0 3 1 3 3 0','advance 14500 0','save']
const cases=[
 ['window&preroll=5',['prepare 7','work 5146158','adopt','save'],234339,'starboardProfile'],
 ['junction&preroll=3',yardCommands,114890,'yardWide'],
 ['gloves&preroll=0.15',departureCommands,399,'fitting'],
 ['stage',launch,3920,'chase'],
 ['launch&preroll=2.5',launch,1150,'free'],
 ['launch&preroll=-99',launch,1200,'free'],
 ['bad-scene&preroll=3',launch,1200,'free']
]
const browser=await openBrowser()
try{
 for(const tier of ['gl','gpu']){
  if(process.env.ONLY&&process.env.ONLY!==tier)continue
  for(const [link,cmd,tick,mount] of cases){
    if(process.env.SCENE&&link.split('&')[0]!==process.env.SCENE)continue
    const page=await browser.newPage({viewport:{width:1152,height:720},reducedMotion:'reduce'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',e=>{if(e.type()==='error'||/shader error|validation error/i.test(e.text()))errors.push(e.text())})
    const start=performance.now()
    const route=base+'/flight.html?film='+link+'&mute&probe&'+(tier==='gl'?'backend=gl&quality=low':'quality=high')
    await page.goto(route)
    const ready=t=>page.waitForFunction(t=>{
      const s=window.render_game_to_text&&JSON.parse(window.render_game_to_text())
      return s?.presented===String(t)&&!document.querySelector('#filmBuild')?.open
    },t,{timeout:Number(process.env.LIMIT??26000)})
    const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
    try{await ready(tick)}catch(e){
      console.log('expected',link,tick,'got',(await read()).presented,await page.locator('#filmStatus').textContent(),errors)
      throw e
    }
    const elapsed=Math.round(performance.now()-start)
    const a=await read(),ref=reference(cmd,tick)
    assert.deepEqual(a.state,ref.state)
    assert.deepEqual(a.events,ref.events)
    assert.equal(a.film.source.record,ref.record)
    assert.equal(a.film.mount,mount)
    assert.equal(a.film.playing,false)
    if(link.startsWith('window')){
      await page.screenshot({path:out+'/'+tier+'-insert.jpg',quality:90})
      assert.equal(a.actors.length,36)
      assert.deepEqual(a.cabin.transmission,[1,1])
      assert.ok(a.cabin.light[1][2]>0,'no starboard light on a daylight Earth sighting')
      console.log(tier,'window RGB',a.cabin.light.map(c=>c.map(v=>+v.toFixed(4))))
      const play=page.locator('#filmPlay')
      await play.click()
      await page.waitForFunction(()=>Number(JSON.parse(window.render_game_to_text()).presented)>=234439)
      await play.click()
      const b=await read()
      assert.equal(b.film.playing,false)
      assert.equal(b.film.source.record,ref.record)
      assert.equal(b.film.mount,'right')
      assert.ok(b.events.some(e=>e.kind==='earth-observed'))
      await page.screenshot({path:out+'/'+tier+'-glass.jpg',quality:90})
    }
    if(link.startsWith('junction')){
      await page.screenshot({path:out+'/'+tier+'-open.jpg',quality:90})
      const next=page.locator('#filmPlay')
      await next.click()
      await page.waitForFunction(()=>Number(JSON.parse(window.render_game_to_text()).presented)>114952)
      await next.click()
      const b=await read()
      assert.equal(b.film.playing,false)
      assert.equal(b.film.source.record,ref.record)
      assert.ok(b.events.some(e=>e.kind==='turnback-stop'))
      await page.screenshot({path:out+'/'+tier+'-after.jpg',quality:90})
    }
    console.log(tier,link,tick,mount,elapsed+' ms')
    await page.close()
    assert.deepEqual(errors,[])
  }
 }
}finally{await browser.close()}
