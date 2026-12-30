// The two alternatives come from the production pilot sent to this test.
// The interface must never reuse a prospective landing from a different flight.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {currentLanding} from '../src/pilot.ts'
import {entryCue,describeEntry,bankAngle,contactLabel} from '../src/entry-cue.ts'

const steps=['prepare 2','work 5088110','adopt','cmd 5088110 15 1 4 9 1','landing',
  'cmd 5088110 16 1 1 31 45','landing','advance 5091110 0','landing',
  'cmd 5091110 17 1 1 31 0','landing','advance 5093010 0','landing',
  'advance 5097110 0','advance 5097610 0','landing','advance 5108110 0']
const replies=execFileSync(process.env.NATIVE_PILOT??'../build/native/pilot',[],{
  input:steps.join('\n')+'\n',encoding:'utf8',maxBuffer:2**23
}).trim().split('\n').map(l=>JSON.parse(l))
assert.equal(replies.length,steps.length)
for(const r of replies)assert.equal(r.result,0)
const [start,left,hot,level,settled,closed]=replies.filter(r=>r.landing)
const cue=({state:f,landing:p})=>entryCue(f,currentLanding(f,p))
assert.equal(cue(start).hold,'≈15 km')
assert.equal(cue(left).actual,cue(start).actual)
assert.equal(cue(left).command,'L 45°')
assert.ok(cue(left).other&&!cue(start).other)
assert.equal(cue(hot).mode,'BLACKOUT')
assert.equal(cue(hot).zone,'OUTSIDE 150 km')
assert.equal(cue(level).zone,'IN 150 km')
assert.equal(cue(hot).level,cue(level).hold)
assert.equal(cue(level).actual,cue(hot).actual)
assert.equal(cue(level).command,'0°')
const before=replies.find(r=>r.state.tick==='5097110').state
assert.ok(before.altitude>35000&&before.entry.canBank)
assert.ok(closed.state.altitude<35000&&closed.state.entry.active)
assert.equal(cue(closed).mode,'CLOSED')
assert.ok(!cue(closed).other)
assert.ok(Math.abs(settled.state.entry.bankDeg)<.6)
assert.ok(replies.at(-1).state.sea.strike.miss<hot.state.home.window.radius)
const {state:f,landing:p}=hot
assert.equal(currentLanding(f,p),p)
for(const change of [
  {branch:f.branch+1},{run:f.run+1},{model:''},{events:f.events-1},
  {tick:String(+f.tick+1)},{tick:String(+f.tick-40)},{goalDeg:0},{bankDeg:-90}
])assert.equal(currentLanding(f,{...p,...change}),undefined)
assert.equal(currentLanding({...f,tick:String(+f.tick+39)},p),p)
assert.equal(currentLanding({...f,habitat:{...f.habitat,powered:false}},p),undefined)
assert.equal(entryCue(f).zone,'NO ESTIMATE')
assert.equal(entryCue(f).hold,'—')
assert.equal(bankAngle(null,1),'—')
assert.equal(bankAngle(-.001,1),'0.0°')
assert.equal(bankAngle(-90,0),'R 90°')
assert.ok(describeEntry(f,p).includes('left 45°'))
assert.ok(describeEntry(f,p).includes(cue(hot).level))
assert.ok(describeEntry(f).includes('unavailable'))
// Presentation of missing targets and warnings, independent of flight outcome.
assert.equal(contactLabel({...p.hold,miss:null}),'Ocean')
assert.equal(contactLabel({...p.hold,nearShore:true}),'Coast')
assert.equal(contactLabel({...p.hold,surface:'land'}),'Land')
assert.equal(entryCue(f,{...p,hold:{...p.hold,nearShore:true}}).zone,'CHECK TERRAIN')
assert.equal(entryCue({...f,home:{...f.home,window:null}},{...p,hold:{...p.hold,miss:null}}).zone,'NO TARGET')
console.log('Native instrument',cue(hot).hold,'if level',cue(hot).level,'contact',replies.at(-1).state.sea.strike.miss,'m')
