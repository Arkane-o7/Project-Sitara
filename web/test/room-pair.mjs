// Independent runs only. The desktop trace stays in Node. The flight tab
// receives the same inputs and timing through the ordinary client.
import {readFile,mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'

export async function compareRoom(browser,name,offset,steps,check,phase=0){
  const source=process.env.REF
  assert.ok(source,'Set REF to a completed UE room check directory')
  const base=process.env.BASE??'http://127.0.0.1:4185'
  const out=process.env.ART??'../artifacts/verify/'+name+'-parity'
  await mkdir(out,{recursive:true})
  let maximum=0,fields=0
  function compare(actual,expected,where){
    if(typeof actual==='number'&&typeof expected==='number'){
      const error=Math.abs(actual-expected)
      maximum=Math.max(error,maximum)
      assert.ok(error<1e-6,where+' '+actual+' vs '+expected)
      ++fields
    }else if(actual!==null&&typeof actual==='object'){
      assert.deepEqual(Object.keys(actual).sort(),Object.keys(expected).sort(),where)
      for(const key in actual)compare(actual[key],expected[key],where+'.'+key)
    }else assert.equal(actual,expected,where)
  }
  const low=process.env.LOW==='1'
  const page=await browser.newPage({viewport:low?{width:1120,height:630}:{width:1312,height:738}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.goto(base+'/flight.html?manual&mute&probe'+(low?'&backend=gl&quality=low':''))
  if(phase){
    await page.locator('#chooseStart').click()
    await page.locator('#phaseList button:nth-child('+phase+')').click()
    await page.locator('#phaseFly').click()
  }else await page.locator('#begin').click()
  // Wait for vehicle data and input focus before the first key.
  const start=await page.evaluate(async()=>{
    await window.advanceTime(0)
    return JSON.parse(window.render_game_to_text()).state
  })
  if(!phase)await page.locator('#primary:not([disabled])').waitFor({state:'visible'})
  let tick=Number(start.tick)
  assert.equal(tick,phase===3?5106282:0)
  for(const [i,[key,stop]] of steps.entries()){
    const ue=JSON.parse(await readFile(source+'/room-'+(offset+i)+'.json','utf8'))
    if(key)await page.keyboard.press(key)
    if(key==='b'&&steps[i][2]===true)await page.locator('#controlHall:not([hidden])').waitFor()
    const data=await page.evaluate(async count=>{
      await window.advanceTime(50*count)
      return JSON.parse(window.render_game_to_text())
    },stop-tick)
    const state=data.state
    tick=Number(state.tick)
    assert.equal(tick,stop,ue.label)
    for(const name of ['role','tick','boarded','checked','sequence','phase','pitchFaultDeg','met','attached','speed','altitude'])
      compare(state[name],ue.state[name],ue.label+'.'+name)
    await check({i,key,ue,data,state,compare,page,out})
  }
  assert.deepEqual(errors,[])
  console.log(low?'Low':'High',steps.length,'states,',fields,'numbers, max error',maximum)
  await page.close()
}
