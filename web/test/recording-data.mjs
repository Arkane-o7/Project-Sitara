// Exchange recordings with a real command pilot. No rendering or synthetic snapshots.
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {readFileSync} from 'node:fs'
import {readRecording, recordingInfo, recordingName, listRecordings,
        slot, saveLocal, version} from '../src/recording-data.ts'

const [pilot,earlier,...inputs]=process.argv.slice(2)
function fly(...commands){
  const script=/\.mjs$/.test(pilot)
  const child=spawnSync(script?process.execPath:pilot,script?[fileURLToPath(new URL('../../tests/worker.mjs',import.meta.url)),pilot]:[],
    {input:commands.join('\n')+'\n',encoding:'utf8',maxBuffer:8*1024*1024})
  assert.equal(child.status,0,child.stderr)
  const result=child.stdout.trim().split('\n').map(s=>JSON.parse(s))
  assert.equal(result.length,commands.length)
  return result
}
const names=['cmd 0 1 1 3 49 0','cmd 0 2 3 3 49 4','advance 8625 0','cmd 8625 3 3 3 49 3']
const s=fly(...names,'save').at(-1)
assert.ok(s.state.yard.stopped)
const current=s.save, header=recordingInfo(current)
assert.equal(header.model,s.state.model)
assert.equal(header.tick,s.state.tick)
assert.equal(header.branch,s.state.branch)
assert.equal(header.run,s.state.run)
assert.equal(header.commands,s.state.sequence)
const file=new File([current],recordingName(current))
assert.match(file.name,/^Sitara-[0-9a-f]{12}-1-1-8625\.sitara$/)
const copy=await readRecording(file)
assert.equal(copy,current)
const [loaded,again]=fly('restore '+copy,'save')
assert.deepEqual(loaded.state,s.state)
assert.equal(again.save,current)
assert.ok(loaded.events.some(e=>e.kind==='work-held'))
const damaged=current.slice(0,-2)
const [before,rejected,after]=fly('save','restore '+damaged,'save')
assert.notEqual(rejected.result,0)
assert.equal(before.save,after.save)
for(const bad of ['', 'SITARA-1 ',current+'\n', current+'\0', ' '+current, '🛰', current+'\n'+current,
                  new Uint8Array([255]), '\uFEFF'+current, current.replace('SITARA-1','SITARA-2')]){
  await assert.rejects(readRecording(new File([bad],'external.sitara')))
}
let opened=false
await assert.rejects(readRecording({size:16*1024*1024+1,arrayBuffer(){opened=true}}),/16 MiB/)
assert.equal(opened,false)
const keys=new Map()
const storage={
  get length(){return keys.size},key:i=>[...keys.keys()][i]??null,
  getItem:k=>keys.get(k)??null,setItem:(k,v)=>keys.set(k,v)
}
const old=earlier?readFileSync(earlier,'utf8'):current.replace(s.state.model,'0'.repeat(64))
assert.notEqual(version(old),header.model)
saveLocal(slot,old,storage)
saveLocal(slot,current,storage)
saveLocal(slot+'.parent',before.save,storage)
saveLocal(slot+'.parent.14556',old,storage)
storage.setItem(slot+'.branch','3')
storage.setItem(slot+'-another',current)
const shelf=listRecordings(storage)
assert.deepEqual(shelf.map(s=>s.name),['Manual save','Replay parent','Earlier manual save','Earlier replay parent'])
assert.deepEqual(shelf.map(s=>s.record),[current,before.save,old,old])
assert.equal(keys.get(slot+'.retained.'+version(old)),old)
const saved=new Map(keys)
storage.setItem(slot,old+' ')
assert.throws(()=>saveLocal(slot,current,storage),/unchanged/)
assert.equal(storage.getItem(slot),old+' ')
storage.setItem(slot,current)
assert.deepEqual(keys,saved)
const full={...storage,setItem(){throw Error('full')}}
assert.throws(()=>saveLocal(slot,before.save,full),/full/)
assert.deepEqual(keys,saved)
for(const path of inputs){
  const stream=readFileSync(path)
  const loaded=await readRecording(new File([stream],path))
  assert.deepEqual(Buffer.from(loaded),stream)
  const info=recordingInfo(loaded)
  assert.ok(recordingName(loaded).includes(info.model.slice(0,12)))
  if(info.model===header.model&&path.endsWith('braking.sitara')){
    const [a,b]=fly('restore '+loaded,'save')
    assert.equal(a.result,0)
    assert.equal(a.state.tick,info.tick)
    assert.equal(a.state.branch,info.branch)
    assert.equal(b.save,loaded)
  }
}
if(inputs.length)console.log('Preserved all bytes of',inputs.length,'supplied model recordings.')
console.log('Command pilot held at',header.tick,'and read back',file.name,'with',header.commands,'orders.')
console.log('Older model',version(old).slice(0,12),'preserved. Checked malformed inputs, storage collision, full disk and rejected checksum.')
