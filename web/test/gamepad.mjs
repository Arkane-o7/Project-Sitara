// Standard-mapping hardware samples, independent of any game snapshot.
import assert from 'node:assert/strict'
import {Controller,defaults,rebind,readProfile,writeProfile} from '../src/gamepad.ts'

let profile=defaults()
const pad={index:2,id:'test unit',connected:true,mapping:'standard',
           axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))}
const set=(index,value=true)=>{pad.buttons[index]={pressed:value,value:Number(value)}}
const reader=new Controller()
let scope='title',at=0
function poll(ms=16,device=pad){
  at+=ms
  return reader.read([null,null,device],scope,at,profile)
}
assert.equal(poll().state,'idle')
set(0)
assert.equal(poll().state,'release')
assert.equal(poll(2000).action,undefined,'do not board on connection')
set(0,false)
assert.equal(poll().state,'ready')
set(0)
assert.equal(poll().action,'primary')
scope='walk'
assert.equal(poll().action,undefined)
assert.equal(poll(600).action,undefined)
set(0,false)
pad.axes=[.10,-.11,0,.1]
assert.deepEqual(poll().walk,[0,0])
pad.axes=[0,-1,1,0]
assert.deepEqual(poll().walk,[0,1])
assert.deepEqual(poll().look,[1,0])
scope='menu'
assert.deepEqual(poll().walk,[0,0])
scope='walk'
assert.deepEqual(poll().walk,[0,0],'held in menu must release before movement')
pad.axes.fill(0)
poll()
pad.axes=[1,-1,0,-.56]
const {walk,look}=poll()
assert.ok(Math.abs(Math.hypot(...walk)-1)<1e-10 && look[1] < 0)
profile={...profile,invert:true,swap:true}
assert.ok(poll().walk[1]>0 && poll().look[1]>0)
pad.axes.fill(0)
poll()
set(13)
assert.equal(poll().action,'down')
assert.equal(poll(190).action,undefined)
assert.equal(poll(300).action,'down')
assert.equal(poll().action,undefined)
set(13,false)
poll()
set(0);set(1)
assert.equal(poll().action,undefined,'opposed requests should cancel')
set(0,false);set(1,false)
poll()
set(2)
assert.equal(poll().action,'secondary')
for(const n of [30,380,500,2000])assert.equal(poll(n).action,undefined)
profile=rebind(profile,'primary',2)
assert.equal(poll().action,undefined)
set(2,false)
poll()
set(0)
assert.equal(poll().action,'secondary')
set(0,false)
poll()
set(2)
assert.equal(poll().action,'primary')
set(2,false)
pad.axes[2]=.9
assert.ok(poll().walk[0]>.5)
const unplug=poll(16,null)
assert.equal(unplug.state,'lost')
assert.deepEqual(unplug.walk,[0,0])
assert.equal(poll().state,'idle')
pad.axes.fill(0)
set(1)
assert.equal(poll().state,'release')
set(1,false)
poll()
assert.equal(poll(16,{...pad,id:'replacement'}).state,'lost')
set(0)
assert.equal(poll(16,{...pad,mapping:''}).state,'unsupported')
assert.equal(poll(16,{...pad,buttons:[]}).action,undefined)
set(0,false)
// A cancelled pair of triggers still isn't a neutral device. Keep focus
// locked until the user releases both, including recovery from a blur.
set(3)
assert.equal(poll().state,'release')
set(3,false)
set(6);set(7)
assert.equal(poll().state,'release')
set(6,false)
assert.equal(poll().zoom,0)
set(7,false)
assert.equal(poll().state,'ready')
set(7)
assert.equal(poll().zoom,-1)
reader.suspend()
assert.equal(poll().state,'release')
set(7,false)
pad.axes[0]=-.5
assert.equal(poll().state,'release')
pad.axes.fill(0)
assert.equal(poll().state,'ready')
set(6)
assert.equal(poll().zoom,1)
set(6,false)
set(13)
assert.equal(poll().action,'down')
scope='drawer'
assert.equal(poll(5000).action,undefined,'do not change the focused control on arrival')
set(13,false)
poll()
reader.disconnect()
assert.equal(poll().state,'idle')
const storage=new Map()
const store={setItem:(key,value)=>storage.set(key,value),getItem:key=>storage.get(key)}
assert.equal(writeProfile(profile,store),true)
assert.deepEqual(readProfile(store),profile)
const [key]=storage.keys()
storage.set(key,'{')
assert.deepEqual(readProfile(store),defaults())
for(const bad of [{...profile,dead:1},{...profile,gain:NaN},{...profile,bindings:{...profile.bindings,primary:13}},
                  {...profile,bindings:{...profile.bindings,primary:profile.bindings.back}}]){
  storage.set(key,JSON.stringify(bad))
  assert.deepEqual(readProfile(store),defaults())
}
const refused={getItem(){throw Error()},setItem(){throw Error()}}
assert.deepEqual(readProfile(refused),defaults())
assert.equal(writeProfile(profile,refused),false)
console.log('Controller activation, context handover, dead zones, cancellation, repeat, remap, reconnect and profiles passed')
