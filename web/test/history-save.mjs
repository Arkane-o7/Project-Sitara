// Only the test browser's temporary context is used here.
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'

const base=process.env.BASE??'http://127.0.0.1:4185'
const dir=process.env.ART??'../artifacts/history-save'
await mkdir(dir,{recursive:true})
const browser=await openBrowser()
try{
  const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
  const errors=[]
  ctx.on('page',p=>p.on('pageerror',e=>errors.push(e.stack)))
  const page=await ctx.newPage()
  page.setDefaultTimeout(20000)
  const url=base+'/history.html?mute&probe&manual&backend=gl&quality=low'
  const ready=(p=page)=>p.waitForFunction(()=>typeof window.render_game_to_text==='function')
  const read=(ms=0,p=page)=>p.evaluate(async ms=>{
    await window.advanceTime(ms)
    return JSON.parse(window.render_game_to_text())
  },ms)
  const act=async(id,p=page)=>{await p.tap('#'+id);return read(0,p)}
  const key='sitara.trials.1'
  const raw=()=>page.evaluate(key=>localStorage.getItem(key),key)
  const reload=async()=>{await page.reload();await ready()}
  const shot=name=>page.screenshot({path:dir+'/'+name+'.png'})
  const finish=async n=>{
    for(let i=0;i<n;i++){
      assert.ok((await act('nextCue')).state.cue)
      await act('command')
    }
    return act('nextCue')
  }
  await page.goto(url)
  await ready()
  const invalid=JSON.stringify({version:1,active:[],notes:[{year:2018,wind:8,tick:400,commands:['fire','step 400']}]})
  await page.evaluate(([key,value])=>localStorage.setItem(key,value),[key,invalid])
  await reload()
  assert.deepEqual((await read()).passed,[])
  assert.equal(await raw(),invalid)
  assert.match(await page.innerText('#archiveProblem'),/Unrecognized/)
  await act('select23')
  await act('startTrial')
  assert.ok(await page.evaluate(([key,value])=>Object.keys(localStorage).some(k=>k.startsWith(key+'.older.')&&localStorage[k]===value),[key,invalid]))
  const practice=await finish(3)
  assert.ok(practice.state.won&&!practice.chapter&&!practice.passed.length)
  await act('continue')
  await page.selectOption('#wind','-12')
  await read()
  await act('startTrial')
  const west=await finish(2)
  assert.ok(!west.state.won&&!west.state.inWater)
  await shot('landfall')
  await act('continue')
  await page.selectOption('#wind','8')
  await read()
  await act('startTrial')
  const state=(await read(6570)).state
  await act('library')
  await act('select23')
  await act('startTrial')
  await read(2600)
  await act('library')
  assert.equal(JSON.parse(await raw()).active.length,2)
  await reload()
  await act('select18')
  await act('startTrial')
  await act('back')
  assert.deepEqual((await act('resumeTrial')).state,state)
  await act('library')
  await act('startTrial')
  assert.equal((await act('replace')).state.tick,0)
  assert.ok((await finish(2)).state.won)
  await act('continue')
  assert.equal((await act('resumeTrial')).state.tick,52)
  assert.deepEqual((await finish(3)).passed,[2018,2023])
  await reload()
  await act('help')
  await act('clearNotes')
  await act('back')
  assert.deepEqual((await read()).passed,[2018,2023])
  await act('help')
  await act('clearNotes')
  await act('confirmClear')
  await reload()
  assert.deepEqual((await read()).passed,[])
  assert.deepEqual(JSON.parse(await raw()),{version:1,notes:[],active:[]})
  const second=await ctx.newPage()
  await second.goto(url)
  await ready(second)
  await act('startTrial',second)
  const other=(await read(9300,second)).state
  await second.close()
  await act('startTrial')
  await read(2200)
  await act('library')
  assert.match(await page.innerText('#archiveProblem'),/another tab/)
  await reload()
  assert.deepEqual((await act('resumeTrial')).state,other)
  assert.deepEqual(errors,[])
  console.log('Rejected false note, retained old data, practice, landfall, two active saves, replace, notes, reset and second-tab preservation passed.')
}finally{await browser.close()}
