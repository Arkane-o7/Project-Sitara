// Use the real native bookmarks and configured interlocks.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {meter, dial, nextRow, dispatchKey, formatDuration} from '../src/return-controls.ts'
const {frames}=JSON.parse(readFileSync(process.argv[2],'utf-8'))
for(const state of Object.values(frames)){
  for(const m of state.returnDesk.meters)assert(!/undefined|NaN|Infinity/.test(meter(m)))
  for(const o of state.returnDesk.options)assert(dispatchKey(o.action))
}
const p=frames.entry.returnDesk
assert.equal(meter(p.meters[1]),frames.entry.entry.active?(Math.hypot(...frames.entry.relative).toFixed(1)+' m/s'):'')
assert.equal(meter({...p.meters[1],value:null}),'—')
const bank=p.options[0]
assert.equal(dial(bank,90,1),90)
assert.equal(dial(bank,0,-1),-5)
const bearing={min:0,max:359,step:1}
assert.equal(dial(bearing,359,1),0)
assert.equal(dial(bearing,0,-1),359)
assert.equal(dial({min:0,max:9.5,step:.1},1.4,-1),1.3)
assert.equal(nextRow(0,7,-1),6)
assert.equal(nextRow(0,0,1),0)
assert.equal(dispatchKey(47),'exit')
assert.equal(dispatchKey(48),'escape')
assert.equal(formatDuration(8761.9),'02:26:01')
assert.equal(formatDuration(70*3600+53),'70:00:53')
assert.equal(meter({value:-22.01,unit:'lon',decimals:3}),'22.010° W')
assert.equal(meter({value:0,unit:'lat',decimals:2}),'0.00° N')
assert.equal(frames.recovered.returnDesk.options.length,0)
console.log('All real bookmark readings, controls, dial limits, duration and empty postflight selection passed.')
