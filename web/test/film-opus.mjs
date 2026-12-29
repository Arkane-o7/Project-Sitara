// Isolated WebCodecs probe. No audio context, speakers or recording.
import assert from 'node:assert/strict'
import {openBrowser} from './browser.mjs'
const base=process.env.BASE??'http://127.0.0.1:4185'
const browser=await openBrowser()
try{
 const page=await browser.newPage()
 await page.route('**/codec-probe.html',r=>r.fulfill({contentType:'text/html',body:'<title>Measurement</title>'}))
 await page.goto(base+'/codec-probe.html')
 const report=await page.evaluate(async()=>{
   const {measureCorner,compensate,movieFilter}=await import('/src/film/output/opus.ts')
   const cfg={codec:'opus',numberOfChannels:2,sampleRate:48000,bitrate:192000}
   const before=await measureCorner(cfg),after=await measureCorner(cfg,true)
   const enabled=!!(await movieFilter(cfg))
   const mono=!!(await movieFilter({...cfg,numberOfChannels:1}))
   const x=new Int16Array(96000)
   for(let i=0;i<x.length;i+=2)x[i]=(i%24000<12000?32767:-32768)
   const a=compensate()(x),b=compensate()
   const y=Float32Array.from([...b(x.subarray(0,2132)),...b(x.subarray(2132))])
   const valid=a.every((v,i)=>v===y[i]&&Math.abs(v)<=1&&Math.abs(v-x[i]/32768)<=.050001&&(!(i&1)||v===0))
   return {before,after,enabled,mono,valid}
 })
 console.log(browser.version(),report)
 assert.equal(report.mono,false)
 assert.equal(report.valid,true)
 assert.equal(report.before.length,2)
 const expected=report.before.every(f=>Math.abs(f-3)<.6)
 assert.equal(report.enabled,expected)
 if(expected){
   assert.equal(report.after.length,2)
   assert.ok(report.after.every(f=>Math.abs(f-.5)<.55))
 }
}finally{await browser.close()}
