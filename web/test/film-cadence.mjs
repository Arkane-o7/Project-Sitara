import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {mkdir,writeFile} from 'node:fs/promises'

const out=process.env.ART??'../artifacts/film-cadence'
await mkdir(out,{recursive:true})
const vite=await createServer({configFile:false,cacheDir:'node_modules/.vite-cadence-tests',optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,watch:null,hmr:false},appType:'custom'})
try{
  const load=file=>vite.ssrLoadModule('/src/film/'+file+'.ts')
  const {cadence,forecast,cadences}=await load('output/cadence')
  const {Archive,crc32,entry,footer}=await load('output/zip')
  const {createProject}=await load('project')
  const {Edit}=await load('edit')
  const project=createProject({end:14500},1200)
  const job={start:1193,end:3925,project}
  for(const fps of cadences){
    project.frame.fps=fps.split('/').map(Number)
    const c=cadence(job)
    assert.equal(c.count,Math.ceil((3925-1193)*c.n/(20*c.d)))
    assert.equal(c.samples,Math.round(c.count*c.d*48000/c.n))
    for(let i=0;i<c.count;i++){
      const [a,b]=c.pts(i)
      assert.deepEqual([a,b],[i*c.d,c.n])
      assert.ok(Math.abs(c.tick(a/b)-(1193+20*a/b))<1e-7)
      assert.ok(c.tick(a/b)<3925)
    }
    assert.equal(c.tick(7/20),1200)
    assert.ok(forecast(job).bytes>c.count*8*1920*1080)
  }
  // A video-only export has no per-frame raster files. It must still
  // cover PCM scratch, two encoded copies, metadata and a working margin.
  const brief={...job,start:1168,end:1628,format:'video',project:{
    ...project,frame:{...project.frame,width:960,height:540,fps:[20,1]}}}
  const direct=forecast(brief),bundle=forecast({...brief,format:'movie'})
  assert.equal(direct.count,460)
  assert.equal(direct.seconds,23)
  assert.ok(direct.bytes<300e6,'23 s direct movie must fit in 300 MB at 540p20, including the safety margin')
  assert.ok(direct.bytes>direct.reserve+23*(192000+2*2000000/8))
  assert.ok(bundle.bytes>direct.bytes+2*460*960*540*4)
  assert.ok(forecast({...brief,project:{...brief.project,frame:{...brief.project.frame,width:3840,height:2160}}}).bytes>direct.bytes)
  assert.throws(()=>cadence({...job,end:1193}))
  assert.throws(()=>cadence({...job,start:-1}))
  project.speeds=[{tick:0,rate:1},{tick:1200,rate:.25},{tick:1300,rate:20}]
  const ledger=cadence(job).ledger([1190,1193,1200,1300,1301,1301,3924,3925].map((x,i)=>({index:i,tick:String(x)})))
  assert.deepEqual(ledger.map(e=>e.index),[1,2,3,4,5,6])
  assert.deepEqual(ledger.slice(0,5).map(e=>e.sample),[0,16800,976800,976920,976920])
  const text=new TextEncoder().encode('123456789')
  assert.equal(crc32(text),0xcbf43926)
  assert.equal(crc32(text.subarray(3),crc32(text.subarray(0,3))),0xcbf43926)
  const large=2**32+101
  const h=entry({name:'a',offset:large,bytes:1,crc:1},true)
  assert.equal(new DataView(h.buffer).getBigUint64(51,true),BigInt(large))
  assert.equal(footer(3,large,512).length,98)
  const data=new Uint8Array(8*1024*1024)
  const archive=new Archive({
    write(buffer,{at}){data.set(buffer,at);return buffer.length},
    truncate(){},flush(){}
  })
  for(let i=0;i<65536;i++)archive.put(String(i),text)
  const n=archive.finish()
  await writeFile(out+'/many.zip',data.subarray(0,n))
  const e=new Edit(project)
  e.remember()
  project.output={start:1220,end:1500}
  e.undo()
  assert.equal(project.output,undefined)
  e.undo(true)
  assert.deepEqual(project.output,{start:1220,end:1500})
  console.log(cadences.length,'cadences, event boundaries, large offsets, ZIP64 directory, range undo and redo')
}finally{await vite.close()}
