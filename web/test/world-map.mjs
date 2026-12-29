// The GPU upload bytes must equal the spatially filtered luminance at each scale.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {unpack} from '../src/night.ts'

for(const [name,size,digest] of [
  ['night-world-low.bin',3375*1688,'b18e144aa31a2289e879a271184b4c888a7ac67d828b33b1426fca0fa7d93ca9'],
  ['night-world.bin',6750*3375,'6496bb5ff1b4d46bdd5420b71a27399b87c88d9205d74ddac14e858a6f78e664']
]){
  const path=process.env.SITE??'../build/web-data'
  const packed=await readFile(path+'/'+name)
  const layer=unpack(packed,size)
  assert.equal(createHash('sha256').update(layer).digest('hex'),digest)
  console.log(name,packed.byteLength,layer.byteLength)
}
for(const input of [[],[0],[0,1],[1,1],[255],[254,0],[128],[255,0,0]]){
  assert.throws(()=>unpack(Uint8Array.from(input),2),/Invalid/)
}
assert.deepEqual([...unpack(new Uint8Array([1,1,2,255,3,0,4]),5)],[1,2,3,3,4])
