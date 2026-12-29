// Run once on a baseline and again with REFERENCE pointing to that directory.
// Use the player controls and the same fixed survey lenses on both runs.
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {openBrowser} from './browser.mjs'

const base=process.env.BASE??'http://127.0.0.1:4324'
const out=process.env.ART??'../artifacts/ground-wake'
const reference=process.env.REFERENCE
await mkdir(out,{recursive:true})
const browser=await openBrowser()
let firstPoses
try{
  for(const [tag,quality] of [['gpu','high'],['gl','low&backend=gl']]){
    if(process.env.ONLY&&process.env.ONLY!==tag)continue
    const page=await browser.newPage({viewport:{width:1280,height:720}})
    const errors=[],poses=[],wake=[]
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
    page.on('console',e=>{if(e.type()==='error'||/shader error|validation error/i.test(e.text())){
      errors.push(e.text());console.error(e.text().slice(0,380))
    }})
    await page.goto(base+'/flight.html?manual&probe&mute&quality='+quality)
    const step=(ticks=0)=>page.evaluate(async dt=>{
      await window.advanceTime(dt*50)
      return JSON.parse(window.render_game_to_text())
    },ticks)
    const survey=i=>page.evaluate(i=>window.sitaraSurvey(i),i)
    const seek=async t=>step(t-Number((await step()).state.tick))
    const capture=async(name,t)=>{
      const r=await step()
      assert.equal(Number(r.state.tick),t)
      assert.equal(r.backend,tag==='gpu'?'WebGPU':'WebGL 2')
      assert.deepEqual(r.resolution,[1280,720])
      const file=out+'/'+tag+'-'+name+'.png'
      await page.screenshot({path:file})
      const held=await step()
      assert.deepEqual(held.plume,r.plume)
      assert.deepEqual(held.state,r.state)
      assert.deepEqual(errors,[])
      // The unchanged Dawn build can still provide reference shots.
      // A revised build must carry the wake even on a direct seek.
      if(reference||r.plume.wake){
        const {cards,extent}=r.plume.wake
        const green=box=>execFileSync('magick',[file,'-crop',box,'+repage','-depth','8','rgb:-'])
          .filter((_,i)=>i%3===1)
        if(name==='approach'){
          // A wide map with the vehicle bias left stripes across the lawn.
          // Compare adjacent scanlines inside the verge away from the kerb.
          const g=green('112x65+482+557')
          assert.equal(g.length,112*65)
          const lines=g.filter((v,i)=>i>=112&&Math.abs(v-g[i-112])>25).length
          assert.ok(lines<.01*g.length,'Check wide shadow map bias on the grass')
        }
        if(name==='down-1830'){
          // Inspect the distant exhaust below the old near-plume limit.
          // This catches an unbound draw even if the history is populated.
          const g=green('150x85+480+505')
          assert.equal(g.length,150*85)
          const mean=g.reduce((s,v)=>s+v,0)/g.length
          console.log(tag,'wake green mean',mean)
          assert.ok(mean>39&&mean<75,'Missing or overexposed exhaust trail')
        }
        assert.ok(cards<=(tag==='gpu'?400:200))
        if(t<1200||t>=4100)assert.deepEqual({cards,extent},{cards:0,extent:0})
        if(t>=1510&&t<=2640){
          assert.ok(cards>60)
          assert.ok(extent>r.state.altitude*.48 && extent<r.state.altitude*1.1)
          const same=wake.find(row=>row.t===t)
          if(same)assert.equal(same.plume.wake.extent,extent)
        }
      }
      const state=createHash('sha256').update(JSON.stringify(r.state)).digest('hex')
      poses.push({name,t,eye:r.eye,optics:r.optics,mode:r.mode,state})
      wake.push({name,t,height:r.state.altitude,pressure:r.state.pressure,wind:r.state.wind,
        path:r.state.soundPath.length/6,plume:r.plume})
    }
    for(const id of ['begin','primary','primary','primary']){
      await page.click('#'+id)
      await step()
    }
    await page.keyboard.press('u')
    await page.locator('canvas').evaluate(el=>el.focus())
    for(const [i,name] of [[0,'grove'],[16,'field'],[17,'plaza']]){
      await survey(i);await capture(name,0)
    }
    await survey(-1)
    await page.keyboard.press('p')
    await seek(1189);await capture('countdown',1189)
    await seek(1360);await capture('climb',1360)
    await page.keyboard.press('p')
    for(let i=0;i<7;i++)await page.keyboard.press('-')
    for(const t of [1370,1510,1830,2190,2640,4100]){
      await seek(t);await capture('wake-'+t,t)
      if(t===1510||t===1830||t===2190){
        for(let j=0;j<15;j++)await page.keyboard.press('ArrowUp')
        await capture('down-'+t,t)
        for(let j=0;j<15;j++)await page.keyboard.press('ArrowDown')
      }
    }
    await page.keyboard.press('Home')
    await seek(177000)
    for(const [i,name] of [[0,'trees'],[16,'overview'],[17,'approach'],[21,'corridor'],[6,'coast']]){
      await survey(i);await capture(name,177000)
    }
    await writeFile(out+'/'+tag+'-poses.json',JSON.stringify(poses,null,1))
    await writeFile(out+'/'+tag+'-wake.json',JSON.stringify(wake,null,1))
    if(firstPoses)assert.deepEqual(poses,firstPoses)
    firstPoses=poses
    if(reference)assert.deepEqual(poses,JSON.parse(await readFile(reference+'/'+tag+'-poses.json','utf8')))
    console.log(tag,poses.length,'views',reference?'matched baseline poses and full states':'captured')
    await page.close()
  }
}finally{await browser.close()}
