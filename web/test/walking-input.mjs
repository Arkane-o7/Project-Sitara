// Exercise the walk binding against a real saved heading. No browser or GPU.
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {walking,route} from '../src/walk.ts'

const core=process.argv[2]
function fly(...commands){
  const wasm=core.endsWith('.mjs')
  const result=spawnSync(wasm?process.execPath:core,
    wasm?[fileURLToPath(new URL('../../tests/worker.mjs',import.meta.url)),core]:[],
    {input:commands.join('\n')+'\n',encoding:'utf8',maxBuffer:4*1024*1024})
  assert.equal(result.status,0,result.stderr)
  const replies=result.stdout.trim().split('\n').map(line=>JSON.parse(line))
  assert.equal(replies.length,commands.length)
  for(const r of replies)assert.equal(r.result,0,r.message)
  return replies
}
const tape=fly('cmd 0 1 1 5 14 0','advance 50 0','save').at(-1)
const [loaded,continued]=fly('restore '+tape.save,'advance 70 0')
assert.deepEqual(loaded.state,tape.state)
assert.equal(loaded.state.access.heading,0)
assert.ok(continued.state.access.feet[1]>loaded.state.access.feet[1]+1.39)
// Only input bindings are stand-ins. All vehicle state is from the pilot.
const listeners=new EventTarget()
globalThis.addEventListener=listeners.addEventListener.bind(listeners)
const nodes=new Map(['#forward','#back','#turnaround'].map(k=>[k,{setPointerCapture(){}}]))
globalThis.document={querySelector:k=>nodes.get(k),addEventListener:globalThis.addEventListener}
const camera={mode:'walk',yaw:0,tilt:0},pilot={state:loaded.state},sent=[]
let live=true
const foot=walking(camera,pilot,(name,value)=>sent.push([name,value]),()=>live)
foot.drive()
foot.drive()
assert.deepEqual(sent,[['walk',-1]],'a restored heading must stop once before live movement')
const [,,stopped]=fly('restore '+tape.save,'cmd 50 2 1 5 14 '+sent[0][1],'advance 70 0')
assert.deepEqual(stopped.state.access.feet,tape.state.access.feet)
console.log('Neutral on live restore, original tape intact, stationary for the next second')

const drop=()=>sent.splice(0)
const keyup=key=>listeners.dispatchEvent(Object.assign(new Event('keyup'),{key}))
const touch=id=>({pointerId:id,preventDefault(){},button:0})
const forward=nodes.get('#forward'),back=nodes.get('#back')
drop()
pilot.state=stopped.state
foot.press('w')
foot.press('w')
forward.onpointerdown(touch(7))
keyup('W')
assert.deepEqual(drop(),[['walk',0]])
forward.onpointercancel(touch(7))
forward.onlostpointercapture(touch(7))
assert.deepEqual(drop(),[['walk',-1]])
forward.onpointerdown(touch(7))
back.onpointerdown(touch(10))
back.onpointerup(touch(10))
listeners.dispatchEvent(new Event('blur'))
forward.onpointerup(touch(7))
assert.deepEqual(drop(),[['walk',0],['walk',-1],['walk',0],['walk',-1]])
foot.press('w')
foot.press('d')
foot.press('t')
foot.stop()
assert.deepEqual(drop(),[['walk',0],['walk',45],['walk',225],['walk',-1]])
foot.steer(0,1)
foot.steer(0,1)
foot.steer(0,0)
assert.deepEqual(drop(),[['walk',180],['walk',-1]])
// Keep one changed analogue heading per tick regardless of display rate.
// A stop, an explicit turn, and a keyboard input still take effect at once.
camera.yaw=0
for(let i=0;i<300;i++)foot.steer(i/300,1)
assert.deepEqual(drop(),[['walk',0]])
pilot.state=fly('read','advance 1 0').at(-1).state
foot.drive()
assert.deepEqual(drop(),[['walk',45]])
pilot.state=fly('advance 2 0').at(-1).state
foot.steer(1,.99)
foot.steer(1,1)
assert.deepEqual(drop(),[],'suppress noise within one degree')
foot.steer(1,0)
foot.press('t')
foot.press('s')
keyup('s')
foot.steer(0,0)
assert.deepEqual(drop(),[['walk',90],['walk',270],['walk',0],['walk',270],['walk',-1]])
camera.yaw=0
foot.steer(-.01,1)
pilot.state=fly('advance 3 0').at(-1).state
foot.steer(.009,1)
assert.deepEqual(drop(),[['walk',359.5]],'ignore drift across north')
foot.steer(.041,1)
foot.steer(0,0)
assert.deepEqual(drop(),[['walk',2.5],['walk',-1]])
assert.match(route(pilot.state)[1],/Hold W/)
live=false
pilot.state=loaded.state
foot.restored()
foot.press('w')
foot.stop()
assert.deepEqual(drop(),[])
live=true
pilot.state=fly('restore '+tape.save,'cmd 50 2 1 4 7 0').at(-1).state
assert.ok(pilot.state.paused)
foot.restored()
foot.press('w')
foot.press('f')
foot.drive()
assert.deepEqual(drop(),[])
pilot.state=fly('restore '+tape.save,'cmd 50 2 1 4 7 0','cmd 50 3 1 4 8 0').at(-1).state
foot.drive()
foot.drive()
assert.deepEqual(drop(),[['walk',-1]])
const [initial,lift,boarding]=[fly('read')[0],
  fly('cmd 0 1 1 5 14 0','advance 121 0','cmd 121 2 1 5 15 0').at(-1),
  fly('cmd 0 1 1 1 1 0').at(-1)]
const pad={state:initial.state}
const other=walking(camera,pad,(...a)=>sent.push(a))
assert.equal(other.away(),false)
pad.state=stopped.state
assert.equal(other.away(),true)
pad.state=lift.state
assert.equal(pad.state.access.direction,1)
other.restored()
other.press('w')
other.drive()
pad.state=boarding.state
other.press('w')
other.drive()
assert.deepEqual(drop(),[])
assert.equal(fly('restore '+tape.save,'save').at(-1).save,tape.save)
console.log('Keyboard, duplicate sources, pointer cancellation, stick, focus, replay, pause, lift and boarding passed')
