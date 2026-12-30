// Mathematical checks for the common steering display projection.
import assert from 'node:assert/strict'
import {deflection} from '../src/flight-cues.ts'

const close=(value,expected)=>assert.ok(Math.abs(value-expected)<1e-10,JSON.stringify({value,expected}))
for(const radius of [41,70]){
  for(const [pitch,yaw,guide,x,y,limited] of [
    [90,0,90,0,0,false],
    [87,0,90,0,-3/7,false],
    [93,4,90,4/7,3/7,false],
    [93,-4,90,-4/7,3/7,false],
    [0,7,0,1,0,false],
    [180,0,0,0,-1,true],
    [-179,0,179,0,2/7,false],
    [179,0,-179,0,-2/7,false],
    [84,-8,90,-.8,-.6,true],
    [84,8,90,.8,-.6,true]
  ]){
    const mark=deflection(pitch,yaw,guide,radius)
    close(mark.x,x*radius)
    close(mark.y,y*radius)
    assert.equal(mark.limited,limited)
  }
}
console.log('Both display radii, opposing directions, wrap, seven degrees and off-scale limits passed')
