// A roof shadows one half of the hall. Its moving twin lives outside the
// fixed graph, so advancing the crane cannot alter the static bake.
import assert from 'node:assert/strict'
import * as T from 'three/webgpu'
import {bayShadows} from '../src/bay-shadows.ts'

for(const low of [false,true]){
  const stage=new T.Group()
  const x=new T.Vector3(1,0,0),y=new T.Vector3(0,0,1)
  const building=new T.Group(),door=new T.Group()
  stage.add(building,door)
  const geometry=new T.BoxGeometry(28,.28,40)
  geometry.translate(-16,30,5.75)
  building.add(new T.Mesh(geometry,new T.MeshBasicMaterial()))
  const moving=building.children[0].clone()
  moving.position.set(32,0,0)
  door.add(moving)
  const baked=bayShadows(building,x,y,low)
  const {data,width:w,height:h,depth:d}=baked.texture.image
  const point=(u,z)=>data[(Math.floor(z*d/96)*h+Math.floor(h/2))*w+Math.floor((u+35)*w/70)]
  const near=point(-14,28),deep=point(-14,19),open=point(14,28)
  assert.ok(baked.occupied>500&&baked.bytes<(low?200000:1000000))
  assert.ok(near>deep+10&&deep>=open&&open===0)
  moving.position.y+=7
  assert.deepEqual(bayShadows(building,x,y,low).texture.image.data,data)
  console.log(low?'low':'high',{near,deep,open,occupied:baked.occupied,bytes:baked.bytes})
}
