// Start the agency-inspired night rehearsal independently on each client.
// Only ordinary key inputs and simulation step counts are shared.
import {openBrowser} from './browser.mjs'
import {compareRoom} from './room-pair.mjs'
import {checkRoomPixels} from './room-pixels.mjs'
import assert from 'node:assert/strict'

const steps=[
  ['',5106283],['n',5106283],['ArrowUp',5106283],['Enter',5106283],
  ['b',5106283,true],['a',5106283],['',5106342],['',5106350],
  ['',5106351],['a',5106351],['d',5106351],['y',5106762],
  ['Space',5106762],['Enter',5106762],['Space',5106762],['q',5106762],
  ['q',5106762],['Enter',5106762],['b',5106762],['b',5106762,true],
  ['a',5110348],['Enter',5110348],['a',5111001],['Enter',5111001],
  ['',5136220],['Enter',5136220],['',5136435],['Enter',5136435],
  ['',5139417],['q',5139417],['q',5139417],['Enter',5139417],
  ['Enter',5139417],['',5139777],['Enter',5139777],['',5144522],
  ['Enter',5144522],['',5144618],['Enter',5144618],['',5144658],
  ['q',5144658],['Enter',5144658],['',5145158],['q',5145158],
  ['q',5145158],['Enter',5145158],['',5145658],['q',5145658],
  ['q',5145658],['Enter',5145658],['',5146158],['a',5146158],['b',5146158]
]
const browser=await openBrowser()
try{
  await compareRoom(browser,'recovery',149,steps,async({ue,data,state,compare,page,out})=>{
    for(const key of ['rate','requested','paused','branch','seed','recovery','returnDesk'])
      compare(state[key],ue.state[key],ue.label+'.'+key)
    assert.equal(await page.locator('#returnPanel').isVisible(),ue.returnDesk,ue.label+'.panel')
    if(ue.room==='Recovery'||ue.room==='Search plot'){
      const r=data.room
      assert.equal(r.view,ue.room==='Recovery'?'recovery':'search',ue.label+'.chair')
      compare(r.chart,ue.state.recovery.plot,ue.label+'.plot')
      assert.equal(r.approachTick,ue.approachTick)
      assert.equal(r.fixEpoch,ue.fixEpoch)
      assert.equal(r.fixSource,ue.fixSource)
      compare(r.searchRadius,ue.searchRadius,ue.label+'.radius')
      compare(r.seaLevel,ue.seaLevel,ue.label+'.level')
      assert.equal(r.transferred,ue.onShip,ue.label+'.crew')
      if(ue.orderName){
        assert.equal(await page.locator('#watchOrder option:checked').textContent(),ue.orderName,ue.label+'.order')
        assert.equal(await page.locator('#watchApply').isEnabled(),ue.orderReady,ue.label+'.interlock')
      }
      if(['estimate','radio','approach','tow','latch','open','one','received','archive'].includes(ue.label.slice(4)))
        await checkRoomPixels(page,out+'/'+ue.label+'.png')
    }
  },3)
}finally{await browser.close()}
