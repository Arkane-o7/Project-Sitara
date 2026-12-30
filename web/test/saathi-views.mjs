import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {openBrowser} from './browser.mjs'

const base=process.env.BASE??'http://127.0.0.1:4185'
const dir=process.env.ART??'../artifacts/saathi-views'
await mkdir(dir,{recursive:true})
// Independent observations on the original engineering views from X01.
// Top left pixel is the origin. The cameras use one fit per view.
const A=[[10,434],[120,477],[770,274],[880,316],[164,403],[273,445],[620,305],[731,348],
  [332,136],[447,168],[554,143],[336,361],[450,391],[559,366],
  [521,295],[521,236],[521,353],[464,192],[499,189]]
const B=[[0,404],[148,445],[625,193],[774,235],[127,362],[275,403],[501,234],[651,277],
  [271,70],[418,110],[511,78],[272,306],[422,341],[510,312],
  [493,234],[493,173],[493,293],[439,134],[468,128]]
const browser=await openBrowser()
try{
  for(const variant of ['A','B']){
    const ref=variant==='A'?A:B,span=variant==='A'?870:774
    for(const low of [true,false]){
      const name=(low?'gl':'gpu')+'-'+variant
      const page=await browser.newPage({viewport:{width:900,height:510}})
      const errors=[]
      page.on('pageerror',e=>errors.push(String(e)))
      page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
      await page.route('**/measure?*',route=>route.fulfill({contentType:'text/html',body:'<body></body>'}))
      await page.goto(base+'/measure?mute&'+(low?'backend=gl&quality=low':'backend=gpu&quality=high'))
      const report=await page.evaluate(async target=>(await import('/test/saathi-room.ts')).inspect(target),variant==='B')
      await page.locator('canvas').screenshot({path:dir+'/'+name+'.png'})
      await page.close()
      assert.deepEqual(errors,[])
      assert.equal(report.backend,low?'WebGL 2':'WebGPU')
      const errorsPx=report.projected.map(([x,y],i)=>Math.hypot(x-ref[i][0],y-ref[i][1]))
      const sorted=errorsPx.slice().sort((a,b)=>a-b)
      const median=sorted[9]/span*100,max=sorted[18]/span*100
      console.log(name,report.tris,'triangles',report.ring.toFixed(4),'m',report.span.toFixed(3),'span',
        median.toFixed(3),'% median',max.toFixed(3),'% max')
      await writeFile(dir+'/'+name+'.json',JSON.stringify({...report,errorsPx,median,max},null,2))
      assert.ok(Math.abs(report.ring-.45)<.00225)
      assert.ok(median<=1&&max<=2,name+' landmark mismatch')
      assert.ok(report.tris<=(low?10000:35000),name+' geometry cost')
    }
  }
}finally{await browser.close()}
