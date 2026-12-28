import {openBrowser} from './browser.mjs'
import {compareRoom} from './room-pair.mjs'
import assert from 'node:assert/strict'

const steps=[
  ['Enter',6],['Enter',24],['k',30],['g',40],['i',60],['d',70],['p',130],['Enter',201],
  ['g',1440],['',3525],['z',3560],['f',3680],['ArrowLeft',3740],['n',3786],['d',3810],
  ['r',3850],['g',4150],['q',4330],['v',4340],['b',4350,true],['g',4410],['e',4415],
  ['g',4460],['b',4480],['q',4510],['a',4550],['',16100],['k',16105]
]
const browser=await openBrowser()
try{
  await compareRoom(browser,'dynamics',84,steps,async({i,ue,data,state,compare,page,out})=>{
    for(const name of ['cleared','approved','answered','tracking'])
      compare(state.range[name],ue.state.range[name],ue.label+'.'+name)
    if(i===20||i===22){
      assert.equal(data.room.view,'dynamics')
      assert.equal(data.room.trackTick,ue.trackTick)
      compare(data.room.distance,ue.deviation,ue.label+'.display')
    }
    if([9,14,17,18,20,26].includes(i))
      await page.screenshot({path:out+'/'+ue.label+'.png'})
  })
}finally{await browser.close()}
