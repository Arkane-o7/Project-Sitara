// Disposable browser profile. Only operate the actual public controls.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const base=process.env.BASE||'http://127.0.0.1:4173'
const out=process.env.ART||'../artifacts/auto/web'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']})
try{
  for(const [tag,width,height] of [['wide',1280,720],['touch',390,844],['small',320,568]]){
    if(process.env.ONLY&&!process.env.ONLY.split(',').includes(tag))continue
    const touch=width<700
    const context=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch})
    const errors=[]
    const open=async()=>{
      const page=await context.newPage()
      page.setDefaultTimeout(16000)
      page.on('pageerror',e=>errors.push(e.message))
      await page.goto(base+'/flight.html?manual&probe&mute'+(touch?'&backend=gl&quality=low':''))
      await page.waitForFunction(()=>window.render_game_to_text&&document.querySelector('#loading').hidden)
      return page
    }
    let page=await open()
    const click=async css=>touch?page.locator(css).tap():page.locator(css).click()
    const key=async k=>page.keyboard.press(k)
    const frame=(ms=0)=>page.evaluate(async t=>{
      await window.advanceTime(t)
      return JSON.parse(window.render_game_to_text())
    },ms)
    const manual=()=>page.evaluate(()=>localStorage.getItem('sitara.rehearsal.1'))
    const shot=async where=>page.screenshot({path:out+'/'+tag+'-'+where+'.png'})
    const menu=async()=>{
      await key('Escape')
      await page.getByRole('button',{name:'Automatic checkpoints'}).click()
      await page.locator('#body button[data-tick]').first().waitFor()
    }
    const catalogue=()=>page.evaluate(()=>Array.from(document.querySelectorAll('#body button[data-tick]'),
      el=>[el.dataset.tick,el.dataset.before]))
    try{
      await click('#begin')
      await frame()
      for(let i=0;i<2;i++){await click('#primary');await frame()}
      const ready=await frame()
      await key('Escape')
      await page.getByRole('button',{name:'Save on this device'}).click()
      await frame()
      const protectedSave=await manual()
      assert.ok(protectedSave?.startsWith('SITARA-1 '))
      await click('#primary')
      const count=await frame()
      assert.equal(count.state.phase,'countdown')
      await frame(59950)
      const edge=await frame()
      assert.equal(edge.state.tick,'1199')
      const ascent=await frame(550)
      assert.equal(ascent.state.phase,'ascent')
      await menu()
      assert.deepEqual(await catalogue(),[['1210',''],['1199','ascent'],['0','countdown']])
      assert.deepEqual((await frame(60000)).state,ascent.state)
      await shot('list')
      await page.close()
      page=await open()
      await page.locator('#checkpoints').waitFor()
      await shot('home')
      if(touch)await click('#checkpoints')
      else await key('j')
      await page.locator('#body button[data-before=ascent]').waitFor()
      await click('#body button[data-before=ascent]')
      const restored=await frame()
      assert.deepEqual(restored.state,edge.state)
      assert.deepEqual(restored.events,edge.events)
      assert.deepEqual((await frame(550)).state,ascent.state)
      await menu()
      await click('#body button[data-before=countdown]')
      assert.deepEqual((await frame()).state,ascent.state)
      await page.getByRole('button',{name:'Load checkpoint'}).click()
      assert.deepEqual((await frame()).state,ready.state)
      await shot('recovered')
      assert.equal(await manual(),protectedSave)
      if(!touch) {
        // Interrupt the actual IDB transaction, including both additions
        // and eviction. The next command must still publish normally.
        await page.evaluate(()=>{
          const add=IDBObjectStore.prototype.add
          IDBObjectStore.prototype.add=function(...args){
            const request=add.apply(this,args)
            if(this.name==='flights'){
              IDBObjectStore.prototype.add=add
              request.onsuccess=()=>this.transaction.abort()
            }
            return request
          }
        })
        await click('#primary')
        await frame()
        await page.locator('#notice').filter({hasText:'Checkpoint unavailable'}).waitFor()
        await menu()
        assert.deepEqual(await catalogue(),[['1210',''],['1199','ascent'],['0','countdown']])
        await click('#close')
        await frame(62000)
        await frame(1190000)
        await frame(7800000)
        await frame(46000)
        const latest=(await frame()).state
        await menu()
        const list=await catalogue()
        assert.equal(list.length,6,JSON.stringify(list))
        assert.equal(list.filter(row=>row[1]).length,4)
        assert.equal(list[0][0],latest.tick)
        await shot('rotation')
        await click('#close')
        // Faults are confined to this context. Protect an older revision
        // and leave a truncated newest entry for the load failure path.
        await page.evaluate(()=>new Promise((ok,fail)=>{
          const job=indexedDB.open('sitara.checkpoints')
          job.onerror=()=>fail(job.error)
          job.onsuccess=()=>{
            const db=job.result
            const tx=db.transaction('flights','readwrite')
            const repo=tx.objectStore('flights')
            const all=repo.getAll()
            all.onsuccess=()=>{
              const record=all.result.at(-1)
              repo.put({...record,record:record.record.slice(0,-2)})
              const {id,...copy}=record
              repo.add({...copy,lane:'0'.repeat(64)+'.live',record:'earlier revision'})
            }
            tx.oncomplete=()=>{db.close();ok()}
            tx.onabort=()=>fail(tx.error)
          }
        }))
        await menu()
        assert.deepEqual(await catalogue(),list)
        await page.locator('#body button[data-tick]').first().click()
        await page.getByRole('button',{name:'Load checkpoint'}).click()
        await page.locator('#notice').filter({hasText:'damaged'}).waitFor()
        assert.deepEqual((await frame()).state,latest)
        assert.equal(await manual(),protectedSave)
        await menu()
        const second=list[1]
        await page.locator('#body button[data-tick]').nth(1).click()
        await page.getByRole('button',{name:'Load checkpoint'}).click()
        assert.equal((await frame()).state.tick,second[0])
        assert.equal(await manual(),protectedSave)
        console.log('Aborted transaction, two live and four boundary limit, older revision and damaged restart passed')
      }
      assert.deepEqual(errors,[])
      console.log(tag,'two boundaries and restart preserved the manual save and exact flight')
    }catch(error){await shot('failure');console.error(errors);throw error}
    finally{await context.close()}
  }
}finally{await browser.close()}
