// Input is a run from tests/radio_console.py --frames.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {contact, elapsed, sky, stationName} from '../src/contact.ts'

const states=JSON.parse(readFileSync(0,'utf8'))
const rows=Object.fromEntries(Object.entries(states).map(([point,s])=>[point,contact(s)]))
assert.equal(rows.links.command,'call')
assert.equal(rows.queued.command,'cancelCall')
assert.equal(rows.running.sites[1].forecast,'Rise in 00:15:31')
assert.equal(rows.waiting.command,null)
assert.equal(rows.carrier.sites[1].label,'Linked')
assert.equal(rows.asked.command,null)
assert.equal(rows.asked.source.status,'Held')
assert.equal(rows.firstData.source.status,'Telemetry')
assert.equal(rows.firstData.source.age,'00:00:00.25')
assert.equal(rows.firstData.source.receiver,'Kourou')
assert.equal(rows.crew.command,'readback')
assert.equal(rows.crew.source.status,'On board')
assert.equal(rows.stored.reply.status,'Stored on board')
assert.equal(rows.stored.reply.co2,rows.readback.source.co2)
assert.equal(rows.quiet.reply,null)
assert.equal(rows.stillPending.reply,null)
assert.equal(rows.delivered.reply.receiver,stationName(1))
assert.equal(rows.delivered.reply.age,elapsed(240830-207083,true))
assert.equal(rows.delivered.reply.reception,'T+03:18:41.50')
assert.equal(rows.delivered.reply.at,rows.readback.source.at)
assert.notEqual(rows.delivered.reply.charge,rows.freshLink.source.charge)
assert.equal(rows.freshLink.source.age,'00:00:00.25')
assert.equal(rows.reopen.command,'call')

// Catch even inadvertent reads of local instruments or an unsent sample
// while drawing the ground console, at every stage of the exchange.
for(const [label,state] of Object.entries(states)){
  if(state.role!==6)continue
  const deny=()=>{throw Error('Undelivered data used by ground at '+label)}
  Object.defineProperty(state,'habitat',{get:deny})
  Object.defineProperty(state.network,'stored',{get:deny})
  assert.deepEqual(contact(state),rows[label])
}
const point=sky(0,90)
assert.ok(Math.hypot(point.x,point.y)<1e-10)
assert.ok(Math.abs(sky(270,-35).x+1)<1e-10)
assert.ok(Math.abs(sky(90,45).x-.5)<1e-10)
console.log(Object.keys(rows).length,'radio frames checked, including isolated ground instruments')
