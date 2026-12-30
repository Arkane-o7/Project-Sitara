// A normal clock and keyboard, including a visit to photo mode. No manual
// stepping and no changes to profile data from the test.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'

const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/verify/career-live'
await mkdir(out,{recursive:true})
const browser=await openBrowser()
try{
  const p=await browser.newPage({viewport:{width:1024,height:640}})
  const errors=[],notes=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
  const view=()=>p.evaluate(()=>JSON.parse(window.render_game_to_text()))
  const ready=()=>p.waitForFunction(()=>window.render_game_to_text&&document.querySelector('#loading').hidden)
  const wait=predicate=>p.waitForFunction(predicate)
  const key=k=>p.keyboard.press(k)
  const shot=async name=>{
    const {career,state,capture}=await view()
    notes.push({name,tick:state.tick,met:state.met,career,capture})
    await p.screenshot({path:out+'/'+name+'.png'})
    return state
  }
  const choose=async()=>{
    await key('c')
    await p.locator('#careerPanel').waitFor()
    assert.equal(await p.evaluate(()=>document.activeElement.id),'courseStart')
  }
  await p.goto(base+'/flight.html?mute&backend=gl&quality=low')
  await ready()
  await choose()
  await key('Enter')
  await wait(()=>JSON.parse(window.render_game_to_text()).career.course===1&&document.querySelector('#loading').hidden)
  for(const field of ['boarded','checked','poll']){
    await key('Enter')
    await p.waitForFunction(field=>{
      const s=JSON.parse(window.render_game_to_text()).state
      return field==='poll'?s.phase==='countdown':s[field]
    },field)
  }
  await key('h')
  await wait(()=>JSON.parse(window.render_game_to_text()).career.done===2)
  const held=await shot('holding')
  await key('F2')
  await p.locator('#photoMode').waitFor()
  const still=await shot('photo')
  await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
  assert.deepEqual((await view()).state,still)
  await key('Escape')
  await p.locator('#photoMode').waitFor({state:'hidden'})
  await wait(()=>document.querySelector('#hint').textContent.includes('Hold complete'))
  const timed=await view()
  assert.equal(timed.state.countdown,held.countdown)
  assert(timed.career.holdTicks>=60&&timed.state.hold)
  await key('h')
  await p.locator('#careerPanel').waitFor()
  const completed=await shot('report')
  assert.equal(completed.hold,false,'Show the release in the first debrief frame')
  assert.equal((await view()).career.qualified,1)
  await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
  assert.deepEqual((await view()).state,completed)
  await p.locator('#courseAgain').click()
  assert.match(await p.locator('#courseStart').textContent(),/Confirm/)
  await p.locator('#courseAgain').click()
  assert.equal((await view()).career.status,'passed')
  await p.locator('#courseAgain').click()
  await key('Enter')
  await wait(()=>JSON.parse(window.render_game_to_text()).state.phase==='pad'&&document.querySelector('#loading').hidden)
  await key('Enter')
  await wait(()=>JSON.parse(window.render_game_to_text()).state.boarded)
  await key('Escape')
  await p.getByRole('button',{name:'Astronaut career',exact:true}).click()
  await p.locator('#careerPanel').waitFor()
  await shot('retry')
  await p.reload()
  await ready()
  await choose()
  assert.match(await p.locator('#courseName').innerText(),/Launch watch/)
  assert.match(await p.locator('#courseStart').innerText(),/Resume/)
  await key('Enter')
  await wait(()=>JSON.parse(window.render_game_to_text()).state.boarded&&document.querySelector('#loading').hidden)
  const restored=await view()
  assert.equal(restored.career.status,'active')
  assert.equal(restored.career.qualified,1)
  assert.equal(restored.career.course,1)
  await shot('resumed')
  await key('F8')
  await p.locator('#timeline').waitFor()
  await key('Home')
  await wait(()=>JSON.parse(window.render_game_to_text()).state.tick==='0')
  await key('F8')
  await p.locator('#timeline').waitFor({state:'hidden'})
  assert.equal((await view()).career.qualified,1)
  assert.deepEqual(errors,[])
  await writeFile(out+'/flight.json',JSON.stringify(notes,null,2))
  console.log('Live hold, photo, stopped debrief, retry, resume and replay',timed.career.holdTicks,'ticks')
}finally{await browser.close()}
