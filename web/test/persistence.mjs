// Local, throwaway Chrome profile. Do not mutate a player's actual saves.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir,readFile} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'

// Model revisions invalidate old command tapes. Always use this build for
// the valid case and exercise incompatible data as its own negative case.
const folder=process.env.ART||'../artifacts/wasm'
const fixture=process.argv[2]||folder+'/long.save'
if(!process.argv[2]){
  await mkdir(folder,{recursive:true})
  execFileSync('python3',['../tests/long_save.py',fixture],{stdio:'inherit'})
}
const save=await readFile(fixture,'utf8')
const old=save.replace(/^SITARA-1 [0-9a-f]{64}/,'SITARA-1 '+'0'.repeat(64))
assert.notEqual(old,save)
const browser=await chromium.launch({channel:'chrome',headless:true})
const base=process.env.BASE||'http://127.0.0.1:4173'
try{
  for(const [label,record] of [['valid',save],['truncated',save.slice(0,-1)],['incompatible',old]]){
    const bad=label!=='valid'
    const page=await browser.newPage()
    const requests=[],issues=[]
    page.on('request',r=>requests.push(r.url()))
    page.on('pageerror',e=>issues.push(e.message))
    await page.addInitScript(record=>localStorage.setItem('sitara.rehearsal.1',record),record)
    await page.goto(base+'/flight.html?manual=1&quality=low')
    await page.click('#resume',{timeout:10000})
    const state=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
    if(bad) {
      await page.locator('#notice').waitFor({state:'visible',timeout:5000})
      assert.equal((await state()).state.sequence,0)
      if(label==='incompatible')assert.match(await page.locator('#notice').innerText(),/needs model 000000000000/)
      await page.click('#begin')
    }
    await page.locator('#primary').waitFor({timeout:10000})
    const f=await state()
    assert.equal(f.driver,'WebAssembly')
    assert.equal(f.state.sequence,bad?0:4096)
    assert.equal(f.state.rate,bad?1:.25)
    if(!bad){
      await page.keyboard.press('Escape')
      await page.getByRole('button',{name:'Save on this device'}).click()
      await page.locator('#drawer').waitFor({state:'hidden'})
    }
    assert.equal(await page.evaluate(()=>localStorage.getItem('sitara.rehearsal.1')),record)
    assert(requests.every(url=>!url.startsWith('http') || (url.startsWith(base+'/')&&!url.includes('__pilot'))))
    assert.deepEqual(issues,[])
    console.log(bad?label+' recording rejected, preserved and fresh start available':'Long save in Chrome round-tripped',f.state.sequence)
    await page.close()
  }
}finally{await browser.close()}
