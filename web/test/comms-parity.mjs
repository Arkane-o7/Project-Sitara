import {openBrowser} from './browser.mjs'
import {compareRoom} from './room-pair.mjs'
import {checkRoomPixels} from './room-pixels.mjs'
import assert from 'node:assert/strict'

const steps=[
  ['k',0],['k',0],['Enter',0],['Enter',0],['Enter',0],
  ['3',178000],['t',178000],['ArrowLeft',178000],['b',178000,true],['Enter',178000],
  ['Enter',178000],['q',178000],['q',178000],['q',178000],['Enter',178000],
  ['Space',178000],['Enter',178000],['Space',178000],['b',178000],['b',178000,true],
  ['',195522],['',195534],['',195535],['',195535],['k',205880],['Enter',205880],
  ['',205882],['b',205882,true],['d',205882],['t',205882],['',239624],
  ['',239625],['b',239625],['ArrowRight',239625],['b',239630,true],['b',239630],
  ['Escape',239630]
]
const browser=await openBrowser()
try{
  await compareRoom(browser,'comms',112,steps,async({ue,state,data,compare,page,out})=>{
    compare(state.network,ue.state.network,ue.label+'.network')
    // Session identifiers advance across fresh launches. The UE suite has
    // already run the room and tracking exercises in this process.
    assert.equal(ue.state.run,3)
    assert.equal(state.run,1)
    for(const key of ['rate','requested','paused','releaseTick','seed','branch'])
      compare(state[key],ue.state[key],ue.label+'.'+key)
    assert.equal(await page.locator('#radio').isVisible(),ue.radio,ue.label+'.panel')
    if(ue.room==='Communications'){
      assert.equal(data.room.view,'comms')
      assert.equal(await page.locator('#callRoute').inputValue(),String(ue.route),ue.label+'.route')
      assert.equal(data.room.netTick??'-',ue.netTick)
      assert.equal(data.room.replyTick??'-',ue.replyTick)
      assert.equal(data.room.netStage,ue.netStage)
      assert.equal(data.room.netAge,ue.netAge,ue.label+' telemetry age')
      assert.equal(data.room.replyAge,ue.replyAge,ue.label+' reply age')
      assert.equal(data.room.receiver,ue.receiver)
      compare(data.room.replyPa??-1,ue.replyPa,ue.label+'.pressure')
    }else assert.equal(data.room?.view??'',ue.room.toLowerCase(),ue.label)
    if(ue.radio&&state.role===6){
      assert.equal(await page.locator('#radioRoute button').nth(ue.route).getAttribute('aria-pressed'),'true')
    }
    if(['radio-chair','radio-old','radio-new','radio-stored','radio-retry','radio-received'].includes(ue.label))
      await checkRoomPixels(page,out+'/'+ue.label+'.png')
    if(['radio-panel','radio-answer','radio-loss','radio-reply'].includes(ue.label))
      await page.screenshot({path:out+'/'+ue.label+'.png'})
  })
}finally{await browser.close()}
