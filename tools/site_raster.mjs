// Copernicus Sentinel-2 TCI. The 2x2 crop has an independent GDAL byte check.
// Use only the specific pinned Deflate, predictor 2, RGB8 COGs in site_data.py.
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {join} from 'node:path'
import assert from 'node:assert/strict'

const [cache,folder,mode]=process.argv.slice(2)
const digest={
  '20260519':'40390930e902acb7752f1464c96fe09ba17812c5a6dd79f19644028237654126',
  '20251215':'7cfb45a4efa138abee189eac8bfdf6e7c34acb592643e95fdcea12151565814e'
}
function read(date,west=false){
  const result=Buffer.alloc(2048*2048*3)
  for(const [i,n] of (west?[77,78,88,89]:[78,79,89,90]).entries()){
    const block=inflateSync(readFileSync(join(cache,date+'-'+n+'.raw')),{maxOutputLength:3145728})
    assert.equal(block.length,3145728)
    for(let y=0;y<1024;y++){
      const r=y*3072
      for(let at=r+3;at<r+3072;at++)block[at]+=block[at-3]
      block.copy(result,(Math.floor(i/2)*1024+y)*6144+i%2*3072,r,r+3072)
    }
  }
  assert.equal(createHash('sha256').update(result).digest('hex'),west?'1a630b98f95fe7319a9e8468886271ff307e5f74bc20ff33e5eb84511dfe20c9':digest[date])
  return result
}

// EPSG:32644 relative to G19. Sample the outer bright beach/surf boundary,
// median across an approximately 110 m window. This is a visual proxy only.
const origin=[416788.3875092016,1516881.5438172778]
const pixel=[(origin[0]-410200)/10,(1528340-origin[1])/10]
function median(a){
  const sorted=a.slice().sort((x,y)=>x-y)
  return (sorted[Math.floor((a.length-1)/2)]+sorted[Math.floor(a.length/2)])/2
}
function shore(rgb){
  const edge=[]
  for(let north=-9000;north<=11000;north+=250){
    const samples=[]
    for(let offset=-5;offset<=5;offset++){
      const y=Math.round(pixel[1]-north*.1+offset)
      if(y<0 || y>=2048)continue
      let x=1000
      for(;x>650;x--){
        const i=(y*2048+x)*3
        if(rgb[i]>170 && rgb[i]>=rgb[i+2]-18 && rgb[i+1]>155)break
      }
      assert(x>650 && x<1000, 'shore at ' + [x,y,north])
      samples.push(Math.round((x+1-pixel[0])*10))
    }
    assert(samples.length>=7)
    edge.push(median(samples))
  }
  return edge
}
const rgb=read('20260519'),edge=shore(rgb)
assert.equal(edge.length,81)
const site={source:'A08',crs:32644,origin,pixel,gridNorthDeg:-.18254087836521143,
  scale:.9996856486322376,edge,firstNorth:-9000,spacing:250}
writeFileSync(join(folder,'site.json'),JSON.stringify(site)+'\n')
execFileSync('magick',['-size','2048x2048','-depth','8','rgb:-','-strip',
  '-sampling-factor','4:4:4','-quality','93',join(folder,'sriharikota.jpg')],{input:rgb})
execFileSync('magick',['-size','2048x2048','-depth','8','rgb:-','-strip',
  '-sampling-factor','4:4:4','-quality','93',join(folder,'shar.jpg')],{input:read('20260519',true)})
console.log('Contains modified Copernicus Sentinel data 2026 · 2048² at 10 m · SLP',pixel)
if(mode==='compare'){
  const comparison=read('20251215'),other=shore(comparison)
  const error=edge.map((x,i)=>Math.abs(x-other[i]))
  const prior=[880,670,490,400,340,290,310,380,520,650,810,1000,1210,1480,1770,1990,2260,2320,2080,1780,1480]
  const old=prior.slice(1).map((x,i)=>Math.abs(x-other[i*4]))
  const corrected=prior.slice(1).map((_,i)=>error[i*4])
  console.log('Differences to December 2025 in metres. Old grid, revised grid, all 81 revised samples')
  for(const sample of [old,corrected,error])console.log('n',sample.length,'median',median(sample),'max',Math.max(...sample))
  console.log('At launch grid northing, east',edge[36],'vs',other[36])
  assert(Math.max(...error)<=60)
  const out=new URL('../artifacts/flight/',import.meta.url)
  mkdirSync(out,{recursive:true})
  const trace=(samples,first,step)=>'polyline '+samples.map((x,i)=>
    (pixel[0]+x/10)+','+(pixel[1]-(first+i*step)/10)).join(' ')
  const rings=[pixel,[709.037131141894,1001.1158098148103]].flatMap(([x,y])=>
    ['-draw','circle '+x+','+y+' '+(x+9)+','+y])
  // Keep the comparison image out of the distributable data directory.
  writeFileSync(new URL('coast-check.png',out),execFileSync('magick',[
    '-size','2048x2048','-depth','8','rgb:-','-fill','none','-strokewidth','2',
    '-stroke','#f84357','-draw',trace(prior,-10000,1000),
    '-stroke','#32eaff','-draw',trace(edge,-9000,250),
    '-stroke','#fbf543',...rings,'-crop','450x2048+510+0','+repage','png:-'],
  {input:comparison,maxBuffer:6000000}))
}

// Decode the 1373-pixel overview of the same acquisition. The nine 512px
// blocks are contiguous in this particular pinned COG. No extra requests.
const regional=Buffer.alloc(1373*1373*3)
const compressed=readFileSync(join(cache,'20260519-region.raw'))
let offset=0
for(const [i,size] of [358732,248325,185935,425555,255868,195918,275077,175788,133557].entries()){
  const data=inflateSync(compressed.subarray(offset,offset+size),{maxOutputLength:786432})
  assert.equal(data.length,786432)
  offset+=size
  for(let y=0;y<512;y++){
    const line=y+Math.floor(i/3)*512
    if(line>=1373)break
    const x=(i%3)*512
    const length=Math.min(512,1373-x)*3
    const a=y*1536
    for(let k=a+3;k<a+length;k++)data[k]+=data[k-3]
    data.copy(regional,(line*1373+x)*3,a,a+length)
  }
}
assert.equal(offset,compressed.length)
execFileSync('magick',['-size','1373x1373','-depth','8','rgb:-','-strip','-sampling-factor','4:4:4',
  '-quality','93',join(folder,'region.jpg')],{input:regional})
