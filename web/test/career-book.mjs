// Profile transactions read real recordings. No browser storage or GPU.
import {strict as assert} from 'node:assert'
import {execFileSync} from 'node:child_process'
import {Logbook,profileKey} from '../src/career-book.ts'

function fly(lines){
  const data=execFileSync(process.env.PILOT??'../build/native/pilot',[],{
    input:lines.join('\n')+'\n',encoding:'utf8',maxBuffer:8*1024*1024})
  return data.trim().split('\n').map(s=>JSON.parse(s)).filter(r=>r.career)
}
const [begin,hold,pass,locked]=fly(['career 1','cmd 0 1 1 1 1 0','cmd 0 2 1 1 2 0','cmd 0 3 1 3 3 0',
  'advance 84 0','cmd 84 4 1 3 4 0','career 1','advance 144 0','cmd 144 5 1 3 5 0',
  'career 1','career 3'])
const model=pass.state.model
const rows=new Map([['sitara.rehearsal.1',begin.save]])
const storage=()=>({getItem:k=>rows.get(k)??null,setItem:(k,s)=>rows.set(k,s)})
const load=(m=model)=>new Logbook(m,storage)
const a=load()
assert.equal(a.qualified,0)
assert(!a.warning)
assert.throws(()=>a.update(locked,'Invalid jump'))
assert.throws(()=>a.update({...hold,save:pass.save},'Mismatched tick'))
assert.equal(rows.size,1)
a.update(hold,'Count held')
const b=load()
assert.equal(b.recent(1).record,hold.save)
assert.equal(b.recent(1).detail,'Count held')
a.update(pass,'Released')
assert.equal(load().qualified,1)
assert.equal(load().recent(1).grade.at,'144')
assert.equal(load().resumeCourse(),2)
const won=rows.get(profileKey)
b.update(begin,'Other attempt')
assert(b.warning.includes('another tab'))
assert.equal(rows.get(profileKey),won)
a.update(begin,'Again')
assert.equal(load().qualified,1)
assert.equal(load().recent(1).record,begin.save)
assert.equal(load().award(1).record,pass.save)
assert.equal(load().resumeCourse(),1)
assert.equal(rows.get('sitara.rehearsal.1'),begin.save)
const incompatible=load('1'.repeat(64))
assert(incompatible.warning.includes('model'))
assert.equal(incompatible.qualified,0)
const blocked=new Logbook(model,()=>{throw Error('Offline')})
blocked.update(pass,'No storage')
assert(blocked.warning&&blocked.qualified===1)
const full=new Logbook(model,()=>({...storage(),setItem:()=>{throw Error('Quota')}}))
full.update(hold,'Capacity')
assert(full.warning&&full.recent(1).record===hold.save)
for(const raw of [won.slice(0,-1),won.replace('Released','Altered'),'{}']){
  rows.set(profileKey,raw)
  const damaged=load()
  assert(damaged.warning&&damaged.qualified===0)
  damaged.update(pass,'New run')
  assert.equal(rows.get(profileKey),raw)
}
console.log('Saved record, resume, first qualification, retry, concurrent tab, full, blocked, incompatible and damaged slots')
