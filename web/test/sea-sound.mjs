import assert from 'node:assert/strict'
import {seaAmbience} from '../src/acoustics.ts'

const water={elapsed:0,level:.2}
const sea={swell:1,water,strike:{normal:8.2}}
const open={terrain:{surface:'ocean'},sea,wind:[3,4,0],recovery:null,sound:335}
const steady=seaAmbience(open,4,33.5)
assert.ok(steady>0)
assert.equal(seaAmbience({...open,terrain:{surface:'land'}},0,0),0)
assert.equal(seaAmbience({...open,sea:{...sea,water:null}},0,0),0)
assert.equal(seaAmbience(open,300,300),0)
assert.ok(seaAmbience(open,130,33.5)<steady)
// This microphone is 100 ms from the source. Moving it twice as far
// postpones the attack even if the film is rendered out of order.
water.elapsed=.09
assert.equal(seaAmbience(open,4,33.5),steady)
water.elapsed=.15
const hit=seaAmbience(open,4,33.5)
assert.ok(hit>steady*3)
assert.equal(seaAmbience(open,4,67),steady)
assert.ok(seaAmbience({...open,sea:{...sea,strike:{normal:3}}},4,33.5)<hit)
water.elapsed=10
assert.ok(Math.abs(seaAmbience(open,4,33.5)-steady)<.001)
const well={start:'100',depth:1.65}
const covered={...open,recovery:{well}}
const wet=seaAmbience(covered,4,33.5)
well.depth=0
assert.ok(wet<steady && seaAmbience(covered,4,33.5)<wet)
water.elapsed=.15
assert.equal(seaAmbience(open,4,33.5),hit)
console.log('Sea wind, delayed strike, replay, distance, drain and high-altitude silence passed')
