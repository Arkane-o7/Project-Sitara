// Start with an actual nominal mission. Drop individual inputs to simulate
// an unavailable prediction, a stale window and the search team's view.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {landingResult} from '../src/contact-result.ts'
import {miss} from './contact-log.mjs'

const root=process.env.FLIGHT??'../artifacts/bounded-flight/native'
const {frames}=JSON.parse(await readFile(root+'/flight.json','utf8'))
const {entry,afloat,recovered}=frames
const snapshot=JSON.stringify(frames)
const pilot=landingResult(afloat)
assert.equal(landingResult(entry),undefined)
assert.equal(landingResult({...afloat,home:{...afloat.home,entry:null}}),undefined)
assert.equal(landingResult({...afloat,role:recovered.role}),undefined,'search team cannot read first contact')
assert.equal(pilot.centre,(miss(afloat)/1000).toFixed(3)+' km')
assert(pilot.forecast)
assert.deepEqual(landingResult(recovered),pilot)
const withHome=edits=>landingResult({...afloat,home:{...afloat.home,...edits}})
const plan=afloat.home.plan
assert.equal(withHome({plan:null}).forecast,null)
assert.equal(withHome({plan:{...plan,nominalLanding:null}}).forecast,null)
assert.equal(withHome({plan:{...plan,at:entry.tick}}).forecast,null)
assert.equal(withHome({start:null}).centre,null)
assert.equal(withHome({window:null}).centre,null)
assert.deepEqual(withHome({window:null}).forecast,pilot.forecast)
assert.equal(withHome({window:{...afloat.home.window,fired:entry.tick}}).centre,null)
assert.equal(JSON.stringify(frames),snapshot)
console.log('First contact preserved through recovery. Prediction, zone and search guards passed.',pilot.centre,pilot.forecast)
