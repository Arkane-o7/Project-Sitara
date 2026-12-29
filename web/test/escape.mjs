// Ordinary keyboard or touch commands, compared with the native abort tape.
import {openBrowser} from './browser.mjs'
import check from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'

const base=process.env.BASE??'http://127.0.0.1:4173'
const art=process.env.ART??'../artifacts/escape/web'
const ref=JSON.parse(await readFile(process.env.REF??'../artifacts/rail/escape/native/flight.json','utf8'))
await mkdir(art,{recursive:true})
const browser=await openBrowser()
try {
  for(const [tag,width,height,query] of [
    ['gpu',1280,720,''],['gl',1024,576,'&quality=low&backend=gl'],
    ['touch',393,852,'&quality=low'],['small',320,568,'&quality=low&backend=gl']]){
    if(process.env.ONLY&&!process.env.ONLY.split(',').includes(tag))continue
    const touch=width<700
    const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch})
    page.setDefaultTimeout(20000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    const shot=name=>page.screenshot({path:art+'/'+tag+'-'+name+'.png'})
    const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
    const advance=async(ms=0)=>{await page.evaluate(t=>window.advanceTime(t),ms);return read()}
    const to=async tick=>{
      const delta=Number(tick)-Number((await read()).state.tick)
      check.ok(delta>=0)
      const view=await advance(50*delta)
      check.equal(+view.state.tick,+tick)
      return view
    }
    const act=async(key,selector)=>{
      if(touch&&selector)await page.locator(selector).tap()
      else await page.keyboard.press(key)
      return advance()
    }
    const select=async i=>{
      if(!touch){
        const active=()=>page.locator('#returnChoices button').evaluateAll(a=>a.findIndex(b=>b.classList.contains('chosen')))
        for(let n=0;n<10&&await active()!==i;++n)await act('ArrowDown')
        check.equal(await active(),i)
      }
      return act('Enter','#returnChoices button:nth-child('+(i+1)+')')
    }
    const desk=async name=>{
      const problems=await page.evaluate(()=>{
        const d=document.querySelector('#returnPanel'),bad=[]
        if(!d.open||!d.contains(document.activeElement))bad.push('focus lost')
        if(d.scrollWidth>d.clientWidth+1||document.documentElement.scrollWidth>innerWidth+1||scrollX)bad.push('overflow')
        for(const n of d.querySelectorAll('button,select,dt,dd,h2')){
          const r=n.getBoundingClientRect()
          if(!r.width)continue
          if(r.left<-.5||r.right>innerWidth+.5||n.scrollWidth>n.clientWidth+1)bad.push([n.textContent,'clip'])
          if(n.matches('button,select')&&(r.width<43.9||r.height<43.9))bad.push([n.textContent,'size'])
        }
        return bad
      })
      check.deepEqual(problems,[],name+' '+JSON.stringify(problems))
      await shot(name)
    }
    const same=async name=>{
      const v=await read()
      const frames=ref.frames[name]
      check.equal(v.state.tick,frames.tick)
      check.equal(v.grids.length,12)
      for(const [i,g] of v.grids.entries()){
        const pose=frames.escape.panels[i]
        const expected=pose?[...pose.offset,...pose.rotation]:[0,0,0,1,0,0,0]
        check.equal(g.id,'grid'+Math.floor(i/3)+'abc'[i%3])
        check.ok(g.pose.every((n,j)=>Math.abs(n-expected[j])<1e-6),name+' '+g.id+' pose')
        if(['fins','pitch','split','clear'].includes(name)){
          check.ok(g.visible,name+' '+g.id+' hidden')
          for(let a=0;a<2;a++)check.ok(g.min[a]<1&&g.max[a]>-1,name+' '+g.id+' offscreen')
        }
      }
      check.deepEqual(v.events,ref.events.slice(0,frames.events))
      for(const key of Object.keys(frames))check.deepEqual(v.state[key],frames[key],name+' '+key)
      console.log(tag,name,v.state.tick,v.state.phase,v.mode)
    }
    try{
      await page.goto(base+'/flight.html?manual&probe&mute'+query)
      await page.waitForFunction(()=>window.render_game_to_text&&document.querySelector('#loading').hidden)
      await act('p','#chooseStart')
      await page.locator('#phaseList button:nth-child(8)').waitFor()
      await act('8','#phaseList button:nth-child(8)')
      check.match(await page.locator('#phaseTime').innerText(),/^T−00:00:07\.00$/)
      await shot('card')
      const held=await act('Enter','#phaseFly')
      check.equal(held.backend,query.includes('backend=gl')?'WebGL 2':'WebGPU')
      check.equal(held.state.hold,true)
      check.equal(held.state.tick,'1060')
      await shot('hold')
      await act('n','#returnOpen')
      await desk('choice')
      const first=await select(0)
      check.equal(first.state.hold,true)
      check.equal(first.state.sequence,5)
      check.match(await page.locator('#returnChoices button').first().innerText(),/Confirm/)
      await desk('confirm')
      const programs=(await read()).memory.programs
      const start=performance.now()
      const fired=await select(0)
      const elapsed=performance.now()-start
      check.equal(fired.state.phase,'escape')
      check.equal(fired.state.escape.fired,'1060')
      if(touch){
        await page.selectOption('#returnSpeed','1000')
        await advance()
      }else await act('3')
      const powered=await to(1065)
      await same('fins')
      await desk('power')
      console.log(tag,'escape confirm and through first capture, ms',Math.round(elapsed),
        Math.round(performance.now()-start),'programs',programs,fired.memory.programs,powered.memory.programs)
      check.equal(fired.memory.programs,programs,'Recompiled lighting on confirmation')
      check.equal(powered.memory.programs,programs,'Recompiled lighting at escape ignition')
      for(let i=0;i<4;i++)await advance()
      await same('fins')
      await shot('settled')
      await act('n','#returnBack')
      for(const [tick,name] of [[1066,'hinge'],[1071,'open'],[1081,'pitch'],[1104,'leave'],
        [1143,'climb'],[1300,'coast'],[1460,'split'],[1469,'clear'],[1502,'shroud'],[1570,'turn']]){
        const {plume}=await to(tick)
        const expected=({hinge:8,open:8,pitch:9,leave:8,climb:4,clear:4,shroud:4})[name]??0
        const [,water,steam,wake,flame,halo,boosters]=plume.counts
        check.deepEqual(plume.wake,{cards:0,extent:0},name+' no stack trail')
        check.equal(plume.active,expected,name+' jet count')
        check.equal(plume.lit,expected?4:0,name+' spill')
        check.equal(flame>0,expected>0,name+' flame')
        check.equal(halo>0,expected>0,name+' halo')
        check.equal(water+steam+boosters+plume.lamp,0,name+' restrained')
        if(name==='coast')check.ok(wake>0,'smoke remains after low motor cutoff')
        console.log(tag,name,'flame',flame,'wake',wake,'outlets',expected)
        if(ref.frames[name])await same(name)
        await shot(name)
      }
      await act('n','#returnOpen')
      await desk('angle')
      await to(1675)
      await same('cover')
      await to(2060)
      await desk('mains')
      await to(+ref.frames.afloat.tick)
      await same('afloat')
      await desk('water')
      for(const command of ref.commands.slice(7)){
        const before=await to(command.tick)
        const options=before.state.returnDesk.options
        const i=options.findIndex(o=>o.action===command.action&&o.value===command.value)
        check.ok(i>=0&&options[i].enabled,JSON.stringify(command))
        if(options[i].confirm)await select(i)
        const after=await select(i)
        check.equal(after.state.sequence,command.seq,JSON.stringify(command))
        if(command.seq===12)await desk('winches')
      }
      await to(ref.frames.recovered.tick)
      await same('recovered')
      await desk('received')
      await act('F6','#returnLog')
      check.match(await page.locator('#headline').innerText(),/Flight log/i)
      await shot('report')
      check.deepEqual(errors,[])
    }catch(e){
      await shot('failure')
      const state=await read().catch(()=>({}))
      await writeFile(art+'/'+tag+'-failure.json',JSON.stringify(state,null,2))
      console.log('Failure',tag,state?.state?.tick,errors)
      throw e
    }finally{await page.close()}
  }
} finally {await browser.close()}
