import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {openBrowser} from './browser.mjs'

const out=process.env.ART??'../artifacts/assembly-light'
const base=process.env.BASE??'http://127.0.0.1:4173'
await mkdir(out,{recursive:true})
const references=[9,10,11].map(i=>JSON.parse(execFileSync(process.env.PILOT??'../build/native/pilot',[],
  {input:'prepare '+i+'\nwork 1000000\nadopt\n',encoding:'utf8',maxBuffer:2000000}).trim().split('\n').at(-1)))
const browser=await openBrowser()
try{
  for(const tag of ['gpu','gl']){
    const errors=[],log=[]
    const p=await browser.newPage({viewport:{width:1280,height:720}})
    p.on('pageerror',e=>errors.push(e.message))
    p.on('console',m=>{if(m.type()==='error'||/validation error|shader error/i.test(m.text()))errors.push(m.text())})
    for(let id=1;id<=3;id++){
      await p.goto(base+'/flight.html?manual&probe&mute&quality='+(tag==='gpu'?'high':'low&backend=gl'))
      await p.waitForFunction(()=>window.render_game_to_text&&document.querySelector('#loading').hidden)
      const key=async k=>{await p.keyboard.press(k);return tick()}
      const tick=()=>p.evaluate(async()=>{await window.advanceTime(0);return JSON.parse(window.render_game_to_text())})
      await key('a')
      await p.locator('#phasePicker').waitFor({state:'visible'})
      await key(String(id))
      await key('Enter')
      await tick()
      await key('u')
      for(let lens=0;lens<3;lens++){
        if(lens)await key('c')
        const f=await tick()
        assert.equal(f.workLens,lens)
        assert.deepEqual(f.state,references[id-1].state)
        assert.equal(f.backend,tag==='gpu'?'WebGPU':'WebGL 2')
        assert.equal(f.hall.length,id===3?0:tag==='gpu'?9:4)
        if(id<3&&!process.env.BEFORE){
          const bay=f.lighting.bay
          assert.ok(bay?.power>0&&bay.cells>0&&bay.patches>0&&bay.bytes>0,'unlit assembly volume')
          assert.ok(bay.occupied>2500&&bay.bytes<(tag==='gpu'?1100000:200000),'missing or oversized hall shadows')
        }
        assert.deepEqual((await tick()).optics,f.optics)
        await p.screenshot({path:out+'/'+tag+'-'+id+'-'+lens+'.jpg',quality:95})
        assert.deepEqual(errors,[])
        log.push({id,lens,eye:f.eye,optics:f.optics,hall:f.hall,bay:f.lighting.bay})
      }
    }
    await writeFile(out+'/'+tag+'.json',JSON.stringify(log))
    console.log(tag,log.length,'assembly and rollout shots, poses and hold passed')
    await p.close()
  }
}finally{await browser.close()}
