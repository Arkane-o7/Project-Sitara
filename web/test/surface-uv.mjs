import assert from 'node:assert/strict'
import * as T from 'three/webgpu'
import {surfaceCoordinates} from '../src/surface-uv.ts'

// A hard corner shares two indices. The floor and side must be separate
// charts with unchanged geometry, winding and authored vertex colours.
const g=new T.BufferGeometry()
g.setAttribute('position',new T.Float32BufferAttribute([0,0,0,1,0,0,0,1,0,0,0,1],3))
g.setAttribute('normal',new T.Float32BufferAttribute([0,.6,.8,0,.6,.8,0,0,1,0,1,0],3))
g.setAttribute('color',new T.Uint8BufferAttribute([255,0,0,0,255,0,0,0,255,255,255,255],3,true))
g.setIndex([0,1,2,0,3,1])
const original=g.toNonIndexed()
surfaceCoordinates(g,.5,true)
assert.equal(g.attributes.position.count,6)
const flat=g.toNonIndexed()
for(const key of ['position','normal','color']){
  const a=original.attributes[key],b=flat.attributes[key]
  for(let i=0;i<a.count;i++)for(let j=0;j<a.itemSize;j++)assert.equal(a.getComponent(i,j),b.getComponent(i,j))
}
assert.deepEqual(Array.from(flat.attributes.uv.array,x=>x||0),[0,0,2,0,0,2,0,0,0,-2,2,0])
const t=new T.Vector3(),n=new T.Vector3()
for(let i=0;i<6;i++){
  t.fromBufferAttribute(flat.attributes.tangent,i)
  n.fromBufferAttribute(flat.attributes.normal,i)
  assert.ok(Math.abs(t.length()-1)<.001&&Math.abs(t.dot(n))<.001)
}
surfaceCoordinates(original,.5,false)
assert.deepEqual(original.attributes.uv.array,flat.attributes.uv.array)
assert.ok(!original.attributes.tangent)
const uv=original.attributes.uv
surfaceCoordinates(original,2,true)
assert.equal(original.attributes.uv,uv)
console.log('Indexed seams, local scale, winding, normalized colours, tangents, slices and existing UVs passed')
