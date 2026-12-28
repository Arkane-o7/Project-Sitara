// Compare two independently run players. Only the test driver knows the
// desktop results. Never load a captured state into the browser runtime.
import {openBrowser} from './browser.mjs'
import assert from 'node:assert/strict'
import {readFile,mkdir} from 'node:fs/promises'

const source=process.env.REF
assert.ok(source,'Set REF to a completed UE room check directory')
const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/verify/dynamics-parity'
const steps=[
  ['Enter',6],['Enter',24],['k',30],['g',40],['i',60],['d',70],['p',130],['Enter',201],
  ['g',1440],['',3525],['z',3560],['f',3680],['ArrowLeft',3740],['n',3786],['d',3810],
  ['r',3850],['g',4150],['q',4330],['v',4340],['b',4350],['g',4410],['e',4415],
  ['g',4460],['b',4480],['q',4510],['a',4550],['',16100],['k',16105]
]
const browser=await openBrowser()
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
try{
  const low=process.env.LOW==='1'
  const page=await browser.newPage({viewport:low?{width:1120,height:630}:{width:1312,height:738}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.goto(base+'/flight.html?manual&probe'+(low?'&backend=gl&quality=low':''))
  await page.locator('#begin').click()
  // Begin asynchronously loads the vehicle. Wait for the real controls and
  // the input focus before the first Enter at tick zero.
  await page.evaluate(()=>window.advanceTime(0))
  await page.locator('#primary:not([disabled])').waitFor({state:'visible'})
  let tick=0
  for(const [i,[key,stop]] of steps.entries()){
    const ue=JSON.parse(await readFile(source+'/room-'+(84+i)+'.json','utf8'))
    if(key)await page.keyboard.press(key)
    if(i===19)await page.locator('#controlHall:not([hidden])').waitFor()
    const data=await page.evaluate(async count=>{
      await window.advanceTime(50*count)
      return JSON.parse(window.render_game_to_text())
    },stop-tick)
    const state=data.state
    tick=Number(state.tick)
    assert.equal(tick,stop,ue.label)
    for(const name of ['role','tick','boarded','checked','sequence','phase','pitchFaultDeg','met','attached','speed','altitude'])
      compare(state[name],ue.state[name],ue.label+'.'+name)
    for(const name of ['cleared','approved','answered','tracking'])
      compare(state.range[name],ue.state.range[name],ue.label+'.'+name)
    if(i===20||i===22){
      assert.equal(data.room.view,'dynamics')
      assert.equal(data.room.trackTick,ue.trackTick)
      compare(data.room.distance,ue.deviation,ue.label+'.display')
    }
    if([9,14,17,18,20,26].includes(i))
      await page.screenshot({path:out+'/'+ue.label+'.png'})
  }
  assert.deepEqual(errors,[])
  console.log(low?'Low':'High',steps.length,'states,',fields,'numbers, max error',maximum)
  await page.close()
}finally{await browser.close()}
