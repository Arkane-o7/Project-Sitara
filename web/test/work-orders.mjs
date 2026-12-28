// No canvas. Drive shortcut selection against snapshots from the actual pilot.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {pickOrder,stillValid,workStatus} from '../src/work-orders.ts'

const frames=Object.values(JSON.parse(readFileSync(process.argv[2],'utf8')))
const steps=new Set()
let offers=0,previous
for(const s of frames){
  const y=s.yard
  if(!y.live){
    assert.equal(pickOrder(s,'enter'),undefined)
    if(previous)assert.equal(stillValid(s,previous),false)
    continue
  }
  steps.add(y.step)
  assert.ok(workStatus(s).length>0)
  for(const o of y.panel.options){
    const key=o.action===11?'enter':['','enter','enter','h','d','d','4','5','6'][o.value]
    const order=pickOrder(s,key)
    assert.equal(order?.option,o)
    if(o.enabled){
      ++offers
      assert.ok(stillValid(s,order))
      if(previous&&previous.step!==order.step)assert.equal(stillValid(s,previous),false)
      previous=order
    }else assert.equal(stillValid(s,order),false)
    if(key==='h')assert.equal(pickOrder(s,'enter')?.option,o)
  }
  assert.equal(pickOrder(s,'p'),undefined)
  if(!y.running)assert.equal(pickOrder(s,'h'),undefined)
}
assert.deepEqual([...steps].sort((a,b)=>a-b),Array.from({length:17},(_,i)=>i+1))
console.log('Checked',offers,'enabled options across all',steps.size,'jobs, including stale selections.')
