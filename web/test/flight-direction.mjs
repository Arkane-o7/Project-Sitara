// Controlled unit vectors and manual body rotations. This is a test of
// coordinate geometry only. The browser exercise uses real flight data.
import assert from 'node:assert/strict'
import {flightDirection} from '../src/flight-direction.ts'
const close=(a,b)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<1e-8,a+' != '+b)
const match=(a,b)=>{for(let i=0;i<3;i++)close(a[i],b[i])}
const from=(args,mode=false)=>flightDirection({
  // Equatorial launch, local X east and Y north. Initial right points east.
  r:[6400000,0,0],q:[.5,.5,.5,.5],railYaw:0,
  v:[0,470,0],relative:[-1,-2,-3],wind:[1,2,3],...args
},0,mode)
const pad=from({})
close(pad.speed,0)
assert.equal(pad.path,null)
assert.equal(pad.offset,null)
assert.equal(pad.bearing,null)
close(pad.elevation,90)
match(pad.up,[0,0,1])
match(pad.north,[0,-1,0])
const moving=from({},true)
close(moving.speed,470)
close(moving.offset,90)
match(moving.path,[1,0,0])
// A 90 degree turn of the sensor around the vehicle axis must rotate
// the indications even with identical velocity and nose.
const quarter=[0,Math.SQRT1_2,0,Math.SQRT1_2]
const rolled=from({q:quarter},true)
match(rolled.path,[0,1,0])
match(rolled.north,[1,0,0])
const mounted=from({q:quarter,railYaw:Math.PI/2},true)
match(mounted.path,moving.path)
match(mounted.north,moving.north)
const vertical=from({v:[-100,0,0]},true)
close(vertical.offset,180)
match(vertical.path,[0,0,-1])
const s=Math.SQRT1_2
// +Z now points along local north. Right points east and screen top is up.
const north=from({q:[s,0,0,s],v:[0,0,7500]},true)
match(north.up,[0,1,0])
close(north.bearing,0)
close(north.elevation,0)
match(north.path,[0,0,1])
close(north.offset,0)
// Tilt 45 degrees above local north. Direction of motion stays horizontal.
const c=Math.cos(Math.PI/8)*s,h=Math.sin(Math.PI/8)*s
const climb=from({q:[c,h,h,c],v:[0,0,500]},true)
close(climb.bearing,0)
close(climb.elevation,45)
close(climb.offset,45)
match(climb.path,[0,-s,s])
match(climb.up,[0,s,s])
// Reference axes have no preferred meridian at the north pole.
const pole=from({r:[0,0,6400000],v:[300,400,0]},true)
assert.equal(pole.north,null)
assert.equal(pole.bearing,null)
close(pole.speed,500)
assert.ok(pole.path.every(Number.isFinite))
console.log('Cardinal orientation, vertical, offset, mount roll, moving frame, pole and rear hemisphere passed.')
