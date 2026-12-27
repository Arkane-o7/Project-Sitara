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

// Same-pass Sentinel TCI overviews. Each pinned file has nine contiguous
// 512-pixel blocks at this level, 1373 pixels across 109,800 metres.
function overview(name,e,n,sizes){
  const rgb=Buffer.alloc(1373*1373*3)
  const compressed=readFileSync(join(cache,name+'-region.raw'))
  let offset=0
  for(const [i,size] of sizes.entries()){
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
      data.copy(rgb,(line*1373+x)*3,a,a+length)
    }
  }
  assert.equal(offset,compressed.length)
  return {e,n,rgb}
}

const tiles=[
  overview('20260519',399960,1600020,[358732,248325,185935,425555,255868,195918,275077,175788,133557]),
  overview('44PLA',300000,1600020,[785,492603,420904,27011,617011,436473,92457,406384,279289]),
  overview('44PLV',300000,1500000,[216492,590880,423180,363371,611893,444693,332901,434165,299193]),
  overview('44PMV',399960,1500000,[506030,246709,190798,504702,251822,204836,300206,188832,150017])
]
// 120 km centred on SLP. Feather the 9.8 km overlaps in grid coordinates.
// Reject missing source pixels instead of turning a no-data strip into water.
const extent=1500, regional=Buffer.alloc(extent*extent*3)
let multiple=0
for(let j=0;j<extent;j++){
  const north=origin[1]+(extent/2-j-.5)*80
  for(let i=0;i<extent;i++){
    const east=origin[0]+(i+.5-extent/2)*80
    const result=[0,0,0]
    let total=0,count=0
    for(const {e,n,rgb} of tiles){
      const x=(east-e)*1373/109800-.5, y=(n-north)*1373/109800-.5
      if(x<0||y<0||x>=1372||y>=1372)continue
      const ix=Math.floor(x),iy=Math.floor(y)
      const wx=x-ix,wy=y-iy
      const weight=Math.min(1,x/120,(1372-x)/120)*Math.min(1,y/120,(1372-y)/120)
      if(weight<=0)continue
      count++
      const addr=(iy*1373+ix)*3
      for(let dy=0;dy<2;dy++)for(let dx=0;dx<2;dx++){
        const at=addr+3*(1373*dy+dx)
        if(!(rgb[at]||rgb[at+1]||rgb[at+2]))continue
        const w=weight*(dx?wx:1-wx)*(dy?wy:1-wy)
        for(let c=0;c<3;c++)result[c]+=w*rgb[at+c]
        total+=w
      }
    }
    if(total<=0)throw Error('Missing Sentinel pixel at '+east+', '+north)
    if(count>1)multiple++
    for(let c=0;c<3;c++)regional[(j*extent+i)*3+c]=Math.round(result[c]/total)
  }
}
assert.equal(multiple,349738)
assert.equal(createHash('sha256').update(regional).digest('hex'),'65fad207820e7e5056c9dad911f3c7016b548c77bec587c0a4139f435318a095')
console.log('120 km region, '+multiple+' overlap pixels, zero missing')
execFileSync('magick',['-size','1500x1500','-depth','8','rgb:-','-strip','-sampling-factor','4:4:4',
  '-quality','93',join(folder,'region.jpg')],{input:regional})
