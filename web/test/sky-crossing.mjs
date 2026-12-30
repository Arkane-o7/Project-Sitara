// Fixed camera through the wind-driven layer, transfer into daylight and eclipse.
import {openBrowser} from './browser.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'

const base=process.env.BASE??'http://127.0.0.1:4173'
const out=process.env.ART??'../artifacts/sky-crossing'
await mkdir(out,{recursive:true})
const br=await openBrowser()
const controls=[]
try{
  for(const [tag,quality] of [['gpu','high'],['gl','low&backend=gl']]){
    if(process.env.ONLY&&process.env.ONLY!==tag)continue
    const p=await br.newPage({viewport:{width:1280,height:720}})
    const errors=[]
    p.on('pageerror',e=>errors.push(e.message))
    p.on('console',m=>{if(m.type()==='error'||/shader error|validation error/i.test(m.text()))errors.push(m.text())})
    await p.goto(base+'/flight.html?manual&mute&probe&quality='+quality)
    const frame=(t=0)=>p.evaluate(async t=>{
      const read=()=>JSON.parse(window.render_game_to_text())
      await window.advanceTime((t-Number(read().state.tick))*50)
      return read()
    },t)
    for(const id of ['begin','primary','primary','primary']){await p.click('#'+id);await frame()}
    await p.keyboard.press('c')
    await p.keyboard.press('u')
    const states=[],metrics=[]
    for(const t of [1800,2000,2044,2046,2048,2100,2200,2464,2466,2500,2502,2550,3050,11000,30000,75000]){
      const r=await frame(t)
      assert.equal(r.backend,tag==='gpu'?'WebGPU':'WebGL 2')
      assert.equal(r.mode,'chase')
      assert.equal(r.lighting.exposure,1)
      assert.equal(r.lighting.passage,0)
      assert.ok(r.lighting.lamps.every(lamp=>lamp[3]===0))
      assert.deepEqual(r.plume.ducts,[0,0])
      assert.equal(r.state.tick,String(t))
      assert.deepEqual(errors,[])
      const {altitude,cloudDeck,cirrusDeck,r:position,sunlit}=r.state
      assert.equal(cirrusDeck[2],14500)
      states.push({t,altitude,cloudDeck,cirrusDeck,position,sunlit})
      const path=out+'/'+tag+'-'+t+'.png'
      await p.screenshot({path})
      if(t===30000){
        // Keep structure in the sunlit cloud tops without clipping the coast.
        const a=execFileSync('magick',[path,'-crop','1180x230+50+460','+repage','-depth','8','rgb:-'])
        assert.equal(a.length,1180*230*3)
        let energy=0,white=0
        for(const value of a){energy+=value;if(value>=245)white++}
        const average=energy/a.length,highlights=white/a.length
        // Average three-pixel green contrast in the same off-vehicle crop.
        // Smooth banks and unresolved noise fail at opposite ends.
        let edges=0
        for(let i=10;i<a.length;i+=3)if(i%(1180*3)>=9)edges+=Math.abs(a[i]-a[i-9])
        const contrast=edges/((1180-3)*230)
        metrics.push({average,highlights,contrast})
        assert.ok(contrast>5&&contrast<12,'Sunlit cloud texture at flight distance')
        assert.ok(average>125&&average<205&&highlights<.08,'Cloud exposure or highlight loss')
      }
      if(t===2200){
        // West of the booster, excluding exhaust and terrain edge. A single
        // smooth red wash with no resolved light clusters used to fill this patch.
        const a=execFileSync('magick',[path,'-crop','470x104+50+260','+repage','-depth','8','rgb:-'])
        assert.equal(a.length,470*104*3)
        let hot=0,edges=0
        for(let k=0;k<a.length;k+=3){
          if(a[k]>a[k+2]+22&&a[k]>85)hot++
          if(k%1410>=6&&Math.abs(a[k]-a[k-6])>26)edges++
        }
        metrics.push({hot,edges})
        assert.ok(hot>100&&hot<6500,'Resolve the regional lights without a broad wash or blacking out the coast')
        assert.ok(edges>150,'Need distinct groups of regional lights')
      }
    }
    assert.ok(states[0].altitude<states[0].cloudDeck[2]&&states[6].altitude>states[6].cloudDeck[2])
    const height=t=>states.find(s=>s.t===t).altitude
    for(const [t,h] of [[2464,13700],[2500,14500]]){
      assert.ok(height(t)<h&&height(t+2)>h,'Bracket the upper layer fade and centre at '+h+' m')
    }
    if(controls.length)assert.deepEqual(states,controls)
    else controls.push(...states)
    await writeFile(out+'/'+tag+'.json',JSON.stringify({states,metrics},null,2))
    console.log(tag,states.length+' frames',metrics)
    await p.close()
  }
}finally{await br.close()}
