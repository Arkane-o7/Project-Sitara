// Decode the browser's on-demand layer. Compare its first eastbound
// landfall with C++ terrain queries at each satellite image row.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {coastLines} from '../src/return-coast.ts'

const bytes=readFileSync('../build/web-data/shore.bin')
const shore=process.env.SHORE??'../build/native/shore_test'
const layer=coastLines(bytes)
const latitudes=[51,101,163,212,244,312,364,401,428,502,543,592,621,685,735,819,875,940]
  .map(y=>17-(y+.5)/210)
const crossing=(lines,lat,west)=>{
  const all=[]
  for(const line of lines)for(let i=2;i<line.length;i+=2){
    const [x,y,a,b]=line.slice(i-2,i+2)
    if((y>lat)===(b>lat))continue
    const lon=x+(a-x)*(lat-y)/(b-y)
    if(lon>west)all.push(lon)
  }
  return Math.min(...all)
}
const sites=[]
for(const [lat,lon] of [...latitudes.map(y=>[y,71]),[13.7199,80.22]]){
  const chart=layer(lat,lon+2,6)
  const x=crossing(chart,lat,lon)
  assert.ok(Number.isFinite(x))
  sites.push([lat,x-.000005],[lat,x+.000005])
}
const input=sites.map(a=>a.join(' ')).join('\n')+'\n'
const output=execFileSync(shore,['--survey'],{input,encoding:'utf8'}).trim().split('\n')
assert.equal(output.length,sites.length)
for(const [i,row] of output.entries()){
  // From west to east we cross onto the mainland in the west,
  // then off the island into the Bay of Bengal at Sriharikota.
  const eastBeach=i>=latitudes.length*2
  assert.equal(Number(row.split(' ')[0]),(i%2===0)!==eastBeach?2:1,sites[i])
}
assert.throws(()=>coastLines(bytes.subarray(0,100)),/shoreline/i)
assert.throws(()=>coastLines(bytes.subarray(0,bytes.length-1)),/shoreline/i)
for(const [lat,lon] of [[-16.6,179.8],[69,-179.8],[-86,13],[3,0]]){
  const lines=layer(lat,lon,6)
  if(lon!==0&&lat>-80)assert.ok(lines.length>0)
  for(const line of lines)for(let i=2;i<line.length;i+=2)assert.ok(Math.abs(line[i-2]-line[i])<30)
}
console.log('West coast and Sriharikota',sites.length/2,'crossings bracketed by flight model. Seam, pole and cut file checked.')
