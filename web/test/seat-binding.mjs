// Changing the seat while flying must never command roll or bank.
import assert from 'node:assert/strict'
import {openBrowser} from './browser.mjs'
const base=process.env.BASE??'http://127.0.0.1:4185'
const browser=await openBrowser()
try{
  const page=await browser.newPage({viewport:{width:1024,height:720},reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  const visit=async start=>{
    await page.goto(base+'/flight.html?mute&probe&manual&backend=gl&quality=low'+start)
    await page.waitForFunction(()=>window.render_game_to_text&&document.querySelector('#loading').hidden)
  }
  const run=ms=>page.evaluate(async ms=>{
    await window.advanceTime(ms)
    return JSON.parse(window.render_game_to_text()).state
  },ms??0)
  const key=async k=>{await page.keyboard.press(k);return run()}
  const settings=async()=>{
    await page.locator('#about').click()
    await page.getByRole('button',{name:'Keyboard settings…'}).click()
  }
  const begin=async()=>{
    await page.locator('#fly').click()
    await page.waitForFunction(()=>document.querySelector('#home').hidden&&document.querySelector('#loading').hidden)
    await page.locator('#camera').selectOption('seat')
    return run(6000)
  }
  const seat=page.locator('#changeSeat')
  const shortcut=()=>seat.getAttribute('aria-keyshortcuts')
  await visit('')
  await settings()
  await page.locator('[data-action=seat]').selectOption('j')
  await page.locator('#close').click()
  assert.equal((await begin()).crew,1)
  assert.equal(await shortcut(),'Shift+J')
  assert.match(await seat.textContent(),/Shift\+J/)
  await page.locator('body>canvas').focus()
  await page.keyboard.down('j')
  const roll=await run(150)
  assert.equal(roll.pilot.stick[2],-1)
  await page.keyboard.up('j')
  const switcher=await key('Shift+j')
  assert.equal(switcher.crew,2)
  assert.deepEqual(switcher.pilot.stick,[0,0,0])
  await visit('&practice=entry')
  await page.locator('#phasePicker').waitFor()
  await page.locator('#phaseFly').click()
  await page.waitForFunction(()=>!document.querySelector('#phasePicker').open&&document.querySelector('#loading').hidden)
  const entry=await key('x')
  assert.ok(entry.entry.canBank)
  assert.equal(await shortcut(),'Shift+J')
  const bank=await key('j')
  assert.equal(bank.crew,entry.crew)
  assert.ok(Math.abs(bank.entry.bankDemandDeg-15)<1e-6)
  const swapped=await key('Shift+j')
  assert.equal(swapped.crew,entry.crew%3+1)
  assert.equal(swapped.entry.bankDemandDeg,bank.entry.bankDemandDeg)
  await visit('')
  await settings()
  await page.locator('#keyboard input:not(#tapWalk)').uncheck()
  await page.locator('#close').click()
  await begin()
  assert.equal(await shortcut(),null)
  assert.equal(await seat.textContent(),'Next seat')
  assert.equal((await key('Shift+j')).crew,1)
  await seat.click()
  assert.equal((await run()).crew,2)
  assert.deepEqual(errors,[])
  console.log('J rolls and banks, Shift+J changes seats, disabled letters preserve the seat button')
}finally{await browser.close()}
