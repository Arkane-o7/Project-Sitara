// Apply after film-short.mjs with SCENE=india PRIMED=1 REPEAT=1.
// Count slow frames anywhere in the presentation, including after a cut.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
const read=async suffix=>JSON.parse(await readFile(process.env.ART+'/'+suffix+'.json','utf8'))
for(const tier of process.argv.slice(2)){
  const {perf,air}=await read(tier)
  const next=await read(tier+'-repeat')
  for(const run of [{perf,air},next]){
    console.log(tier,run.perf.worst,run.perf.lights.overflowFrames)
    assert.equal(run.perf.cuts.length,6)
    assert.ok(run.perf.cuts.every(ms=>ms<100))
    assert.ok(run.perf.worst.ms<200,'Delayed frame at '+run.perf.worst.tick)
    assert.equal(run.perf.lights.overflowFrames,0,'Unexpected lighting for an intermediate camera')
    assert.deepEqual(run.perf.lights.keys,perf.lights.keys)
  }
}
