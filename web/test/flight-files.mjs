// Exercise native to browser, downloaded browser to native, and no-storage use.
// Run from web/ against an unpacked build with its own local server.
import {chromium} from 'playwright'
import {execFileSync} from 'node:child_process'
import {readFile,mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'

const base=process.env.BASE??'http://127.0.0.1:4179'
const out=process.env.ART??'../artifacts/verify/files'
const pilot=process.env.PILOT??'../build/native/pilot'
const native=(...lines)=>execFileSync(pilot,[],{encoding:'utf8',input:lines.join('\n')+'\n'}).trim().split('\n').map(line=>JSON.parse(line))
const slot='sitara.rehearsal.1'
const [ground,hoist,at,held,save]=native('cmd 0 1 1 3 49 0','cmd 0 2 3 3 49 4','advance 8625 0','cmd 8625 3 3 3 49 3','save')
assert.ok(held.state.yard.stopped)
const reference=[ground,hoist,at,held].flatMap(r=>r.events)
const copy=save.save
// An earlier real pilot recording can be supplied. Otherwise exercise rejection
// with an intentionally changed header, never a substitute for that pilot.
const earlier=process.env.EARLIER?await readFile(process.env.EARLIER,'utf8'):copy.replace(save.state.model,'0'.repeat(64))
const oldModel=earlier.split(' ')[1]
assert.notEqual(oldModel,save.state.model)
const stored=native('cmd 0 1 1 1 1 0','save')[1].save
const damaged=copy.slice(0,-2)
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']})
try{
  for(const [tag,width,height,privateMode] of [
    ['wide',1280,720,false],['low',1024,576,false],['touch',320,568,false],['private',667,375,true]]){
    if(process.env.ONLY&&!process.env.ONLY.split(',').includes(tag))continue
    const touch=width<800
    const page=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch,acceptDownloads:true})
    page.setDefaultTimeout(30000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('request',r=>{if(r.url().startsWith('http')&&new URL(r.url()).origin!==base)errors.push(r.url())})
    const button=(name,exact=true)=>page.getByRole('button',{name,exact})
    const use=locator=>touch?locator.tap():locator.click()
    const shot=name=>page.screenshot({path:out+'/'+tag+'-'+name+'.png'})
    const read=(ms=0)=>page.evaluate(async dt=>{
      await window.advanceTime(dt)
      return JSON.parse(window.render_game_to_text())
    },ms)
    const disk=()=>page.evaluate(key=>localStorage.getItem(key),slot)
    const open=async()=>{
      await page.keyboard.press('Escape')
      await use(button('Flight files…'))
      await button('Download current flight').waitFor()
    }
    const choose=async record=>{
      const picker=page.waitForEvent('filechooser')
      await use(button('Open a .sitara file…'))
      await (await picker).setFiles({name:'rehearsal on another computer.sitara',mimeType:'application/octet-stream',buffer:Buffer.from(record)})
    }
    const receive=async(label,name)=>{
      const task=page.waitForEvent('download')
      await use(button(label))
      const file=await task
      const path=out+'/'+tag+'-'+name+'.sitara'
      await file.saveAs(path)
      return readFile(path,'utf8')
    }
    const bounds=async()=>{
      const bad=await page.locator('#drawer').evaluate(d=>{
        const results=[]
        if(d.scrollWidth>d.clientWidth+1)results.push('dialog')
        for(const n of d.querySelectorAll('button,small,p,h2,h3,code')){
          const b=n.getBoundingClientRect()
          if(b.width && (n.scrollWidth>n.clientWidth+1||n.matches('button')&&(b.width<44||b.height<44)))
            results.push(n.textContent)
        }
        return results
      })
      assert.deepEqual(bad,[])
    }
    try{
      await page.addInitScript(([off,key,manual,model,prior])=>{
        if(off){
          for(const name of ['localStorage','indexedDB'])Object.defineProperty(window,name,{
            get(){throw new DOMException('No browser storage','SecurityError')}
          })
        }else{
          localStorage.setItem(key,manual)
          localStorage.setItem(key+'.retained.'+model,prior)
        }
      },[privateMode,slot,stored,oldModel,earlier])
      await page.goto(base+'/flight.html?manual&probe&mute'+(tag==='wide'?'':'&quality=low&backend=gl'))
      await page.locator('#checkpoints').waitFor()
      if(!privateMode){
        // Emulate the same local database layout used by an earlier package.
        await page.evaluate(([model,record])=>new Promise((resolve,reject)=>{
          const db=indexedDB.open('sitara.checkpoints',1)
          db.onupgradeneeded=()=>db.result.createObjectStore('flights',{keyPath:'id',autoIncrement:true}).createIndex('lane','lane')
          db.onerror=()=>reject(db.error)
          db.onsuccess=()=>{
            const tx=db.result.transaction('flights','readwrite')
            const [, , ,run,branch,tick]=record.split(' ')
            tx.objectStore('flights').add({lane:model+'.live',record,phase:'orbit',tick,
              run:Number(run),branch:Number(branch),before:null,when:Date.now()})
            tx.oncomplete=()=>{db.result.close();resolve()}
            tx.onabort=()=>reject(tx.error)
          }
        }),[oldModel,earlier])
      }
      if(touch)await use(page.locator('#checkpoints'))
      else await page.keyboard.press('j')
      await use(button('Open or download a file…'))
      await button('Open a .sitara file…').waitFor()
      await bounds()
      await shot('files')
      if(!privateMode){
        await use(button('Model '+oldModel.slice(0,12)))
        await use(button('Orbit',false))
        assert.equal(await button('Load recording').count(),0)
        assert.equal(await receive('Download .sitara','automatic'),earlier)
        await use(button('Back to flight files'))
        await use(button('Earlier manual save',false))
        await page.getByText('This recording needs model', {exact:false}).waitFor()
        assert.equal(await button('Load recording').count(),0)
        assert.equal(await receive('Download .sitara','legacy'),earlier)
        await use(button('Back to flight files'))
      }
      await choose(copy+'\n')
      await page.locator('#body [role=alert]').filter({hasText:'Cannot read'}).waitFor()
      await choose(copy)
      await button('Load recording').waitFor()
      await bounds()
      await shot('inspect')
      await use(button('Load recording'))
      const loaded=await read()
      assert.deepEqual(loaded.state,held.state)
      assert.deepEqual(loaded.events,reference)
      assert.equal(loaded.opening,null)
      await open()
      assert.deepEqual((await read(40000)).state,held.state)
      const downloaded=await receive('Download current flight','current')
      assert.equal(downloaded,copy)
      assert.deepEqual(native('restore '+downloaded)[0].state,held.state)
      await choose(damaged)
      await use(button('Load recording'))
      await page.locator('#body [role=alert]').filter({hasText:'damaged'}).waitFor()
      assert.deepEqual((await read(5000)).state,held.state)
      await bounds()
      await shot('damaged')
      await use(button('Back to flight files'))
      await choose(earlier)
      await page.getByText('This recording needs model',{exact:false}).waitFor()
      assert.equal(await button('Load recording').count(),0)
      await use(page.locator('#close'))
      const later=await read(5000)
      assert.equal(later.state.tick,'8725')
      assert.equal(later.state.yard.fraction,held.state.yard.fraction)
      // An ordinary post-import action must feed the portable export.
      await use(page.locator('#workPrimary'))
      const resumed=await read(2000)
      assert.ok(resumed.state.yard.fraction>held.state.yard.fraction)
      await open()
      const next=await receive('Download current flight','resumed')
      assert.deepEqual(native('restore '+next)[0].state,resumed.state)
      if(!privateMode){
        assert.equal(await disk(),stored)
        await page.locator('.shelfRow').filter({hasText:'Liquid core'}).first().waitFor()
        await use(button('Manual save',false).first())
        await use(button('Load recording'))
        const regular=await read()
        assert.deepEqual(regular.state,native('restore '+stored)[0].state)
        assert.equal(await disk(),stored)
      }else{
        await use(page.locator('#close'))
        await page.keyboard.press('F5')
        await page.locator('#notice').filter({hasText:'Use Flight files'}).waitFor()
        await page.keyboard.press('F6')
        await page.locator('#body li').first().waitFor()
      }
      assert.deepEqual(errors,[])
      console.log(tag,loaded.backend,'portable recordings, model boundary, rejected checksum, resumed motion and storage passed')
    }catch(error){await shot('failure');console.error(errors);throw error}
    finally{await page.close()}
  }
}finally{await browser.close()}
