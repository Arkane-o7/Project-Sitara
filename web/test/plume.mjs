import {openBrowser} from './browser.mjs'
import {mkdir,writeFile,readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

const times=[200,600,930,1190,1200,1203,1212,1223,1231,1243,1262,1283,1312,1360,1480,2000,3660,4080,8240,70000]
const modes=['cryo','cryo','cryo','remote','remote','table','table','table','table','remote','director','remote','tower','chase','chase','chase','chase','chase','chase','chase']
const base=process.env.BASE??'http://127.0.0.1:4173'
const out=process.env.ART??'../artifacts/clouds/web'
await mkdir(out,{recursive:true})
const browser=await openBrowser()
try {
  for(const [tag,q] of [['gpu',''],['gl','&quality=low&backend=gl']]){
    const page=await browser.newPage({viewport:{width:1280,height:720}})
    const errors=[]
    page.on('pageerror',e=>{console.error(e);errors.push(e.message)})
    page.on('console',m=>{if(m.type()==='error'){console.error(m.text().slice(0,180));errors.push(m.text())}})
    const sample=ms=>page.evaluate(ms=>window.advanceTime(ms),ms)
    const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
    await page.goto(base+'/flight.html?manual=1&probe=1'+q)
    await page.locator('#begin').click({timeout:12000})
    await page.locator('#primary').waitFor({timeout:10000})
    for(let i=0;i<3;i++) {
      await page.keyboard.press('Enter')
      await sample(0)
    }
    let from=0
    const rows={}
    for(let i=0;i<times.length;i++){
      const tick=times[i]
      if(i===5)await page.keyboard.press('j')
      else await page.selectOption('#camera',modes[i],{timeout:3500})
      await page.keyboard.press('u')
      await sample((tick-from)*50)
      const f=await read()
      assert.equal(f.mode,modes[i])
      assert.equal(f.state.tick,String(tick))
      rows[tick]=f.plume
      assert.equal(f.plume.attitude,0,'Unexpected steering jets before orbital control')
      if(tick<1200)assert(rows[tick].counts[0]>0&&!rows[tick].lamp)
      if(tick>=1200&&tick<1300)assert(rows[tick].lamp>0&&rows[tick].counts[4]>0)
      if(tick>=1223&&tick<1360)assert(rows[tick].counts[1]>0)
      if(tick===70000)assert.equal(rows[tick].counts.reduce((a,b)=>a+b),0)
      await sample(0)
      assert.deepEqual((await read()).plume,f.plume)
      await page.screenshot({path:out+'/'+tag+'-'+String(i).padStart(2,'0')+'.png'})
      await page.keyboard.press('u')
      from=tick
    }
    assert.deepEqual(errors,[])
    await writeFile(out+'/'+tag+'.json',JSON.stringify(rows,null,1))
    if(process.env.UE){
      const file=process.env.UE+'/launch'+(tag==='gl'?'-low':'')+'/channels.json'
      const ue=JSON.parse(await readFile(file,'utf8'))
      for(const t of times){
        assert.deepEqual(rows[t].counts,ue[t].counts,'Channel mismatch at '+t)
        assert(Math.abs(rows[t].lamp-ue[t].lamp)<.0001)
      }
    }
    console.log((await read()).backend, Object.keys(rows).length, 'frames to coast',process.env.UE?'matched UE':'')
    await page.close()
  }
}finally{await browser.close()}
