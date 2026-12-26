import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {randomUUID} from 'node:crypto'

const base='http://127.0.0.1:4174'
const fixtures=JSON.parse(await readFile('../artifacts/flight/pilot.json','utf8'))
const id=randomUUID(), other=randomUUID()
const call=(body,tab=id,origin=base)=>fetch(base+'/__pilot',{
  method:'POST',headers:{origin,'x-sitara-tab':tab},body
})
try {
  for(const [command,expected] of fixtures) {
    const result=await call(command)
    assert.equal(result.status,200)
    const response=await result.json()
    assert.deepEqual(response,expected)
    if(command==='advance 4000 0') {
      const second=await (await call('read',other)).json()
      assert.equal(second.state.tick,'0')
      assert.equal(second.state.phase,'pad')
    }
  }
  assert.equal((await call('read',id,'https://example.invalid')).status,403)
  assert.equal((await call('read\nread')).status,400)
  console.log(fixtures.length,'responses match pilot across two clients')
} finally {
  await call('close')
  await call('close',other)
}
