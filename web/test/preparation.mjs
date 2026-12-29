import assert from 'node:assert/strict'
import {openBrowser} from './browser.mjs'
import {mkdir,writeFile} from 'node:fs/promises'

const dir=process.env.ART??'../artifacts/preparation'
const base=process.env.BASE??'http://127.0.0.1:4173'
await mkdir(dir,{recursive:true})
const browser=await openBrowser()
try {
  for(const [tag,width,height] of [['gpu',1440,900],['gl',1280,720],['touch',393,852],['small',320,568],['side',740,360]]){
    if(process.env.ONLY&&!process.env.ONLY.split(',').includes(tag))continue
    const touch=!['gpu','gl'].includes(tag)
    const page=await browser.newPage({viewport:{width,height},hasTouch:touch})
    const errors=[],seen=[]
    page.setDefaultTimeout(6000)
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
    async function tick(ms=0){
      return page.evaluate(async n=>{
        await window.advanceTime(n)
        return JSON.parse(window.render_game_to_text())
      },ms)
    }
    async function key(k,id){
      if(id&&touch)await page.tap('#'+id)
      else await page.keyboard.press(k)
      return tick()
    }
    async function snap(name){
      const f=await tick()
      await page.screenshot({path:dir+'/'+tag+'-'+name+'.png'})
      const check=await page.evaluate(()=>{
        const rect=id=>Object.assign(document.querySelector(id).getBoundingClientRect(),{id})
        const outer=['#hud header','#suitRoster','#crewPanel','#procedure','#hud footer','#cue','#caption'].map(rect).filter(b=>b.width*b.height)
        const clip=outer.some(b=>b.left<-.5||b.top<0||b.right>innerWidth+.5||b.bottom>innerHeight+.5)
        const overlap=outer.some((a,i)=>outer.slice(i+1).some(b=>!(a.id==='#hud footer'&&b.id==='#cue')&&!(b.id==='#caption'&&document.querySelector(a.id+' #caption'))&&a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top))
        const overflow=[...document.querySelectorAll('#crewPanel,#suitRoster,#crewPanel button,#suitRoster button')].some(n=>n.scrollWidth>n.clientWidth+1)
        return {clip,overlap,overflow,scroll:document.body.scrollWidth>innerWidth}
      })
      assert(!Object.values(check).some(Boolean),JSON.stringify({name,tag,check}))
      if(f.fitting){
        const poses=f.state.prep.rig
        assert.equal(f.fitting.parts.length,poses.length)
        for(const item of f.fitting.parts){
          const ref=poses.find(s=>s.id===item.id)
          const [x,y,z]=ref.r,[w,u,v,t]=ref.q
          assert.deepEqual(item.position,[x,z,-y||0])
          assert(Math.hypot(...item.rotation.map((a,i)=>a-[u,t,-v,w][i]))<1e-6,item.id)
          if(item.id.startsWith('REC.Suit'))assert.equal(item.visor,f.state.prep.crew[Number(item.id.slice(-1))-1].visor)
        }
      }
      if(['side','person','wide','dial'].includes(name)){
        const ids=name==='wide'?[1,2,3].map(i=>'REC.Head'+i):name==='dial'?['REC.Dial1']:['REC.Head1','REC.BootL1','REC.BootR1']
        for(const id of ids){
          const pixel=f.fitting.parts.find(p=>p.id===id).pixel
          const visible=await page.evaluate(([x,y])=>{
            const clear=['#hud header','#suitRoster','#crewPanel','#hud footer'].every(sel=>{
              const b=document.querySelector(sel).getBoundingClientRect()
              return x<b.left-2||x>b.right+2||y<b.top-2||y>b.bottom+2
            })
            return clear&&x>5&&x<innerWidth-5&&y>5&&y<innerHeight-5
          },pixel)
          assert(visible,JSON.stringify({tag,name,id,pixel}))
        }
      }
      seen.push({name,prep:f.state.prep,seat:f.state.crew,eye:f.eye})
      return f
    }
    await page.goto(base+'/flight.html?manual=1&probe=1'+(tag==='gpu'?'':'&backend=gl&quality=low'))
    await page.click('#begin',{timeout:18000})
    await page.waitForSelector('#walk')
    assert(await page.locator('#suitUp').isVisible(),'Missing suit exercise at the pad')
    await snap('intro')
    assert(await page.locator('#procedure').evaluate(e=>e.scrollWidth<=e.clientWidth+1),'Clipped choices')
    await key('a','suitUp')
    if(tag==='gl'||tag==='touch'){
      let exercise=await key('d','crewAuto')
      assert(exercise.state.prep.delegate)
      await tick(12600)
      await key('d','crewAuto')
      await key('k','missionControl')
      await page.locator('#job').selectOption('8')
      exercise=await tick(110000)
      assert.equal(exercise.state.role,8)
      assert(exercise.state.prep.ready)
      exercise=await key('k','toCrew')
      assert.equal(exercise.state.role,1)
      await key('F8')
      await page.waitForSelector('#timeline')
      await key('PageUp')
      await key('F8')
      await page.waitForSelector('#crewSkip')
      await page.click('#crewSkip')
      exercise=await tick()
      assert(!exercise.state.prep&&!exercise.state.access.suited&&!exercise.state.boarded)
      await key('a','suitUp')
    }
    let f=await snap('change')
    assert.equal(f.state.prep.crew[0].step,'change')
    const next=()=>key('Enter','crewAction')
    if(!touch){
      await key('o','suitFault')
      await next()
      f=await tick(12000)
      assert.equal(f.state.prep.crew[0].step,'donning')
      f=await key('q','suitSeat2')
      assert.equal(f.state.crew,2)
      await key('q','suitSeat3')
      await key('q','suitSeat1')
      await snap('changing')
      await tick(8100)
      await next()
      await tick(5100)
      await next()
      await tick(24950)
      f=await snap('leaking')
      const p=f.state.prep.crew[0].pressurePa
      assert(p>7000&&p<7700,p)
      await key('Space','pause')
      f=await tick(5000)
      assert.equal(p,f.state.prep.crew[0].pressurePa)
      await key('Space','pause')
      await tick(155000)
      f=await snap('refit')
      assert.equal(f.state.prep.crew[0].step,'refit')
      await next()
      await tick(5100)
      await next()
      await tick(5000)
      await key('h','crewHold')
      await tick(20000)
      f=await snap('stopped')
      assert.equal(f.state.prep.crew[0].outcome,'stopped')
    }else{
      await next()
      await tick(20200)
      await next()
      await tick(5100)
    }
    await next()
    await tick(37650)
    f=await snap('pressure')
    assert.equal(f.state.prep.crew[0].step,'charging')
    for(const [i,name] of ['dial','side','wide','person'].entries()){
      if(touch){
        await page.selectOption('#crewView',{index:(i+1)%4})
        await tick()
      }else await key('c')
      const lens=await snap(name)
      assert.equal(lens.fitting.lens,(i+1)%4)
      assert.deepEqual(lens.state,f.state)
    }
    assert(f.state.prep.crew[0].pressurePa>21000&&f.state.prep.crew[0].pressurePa<23000)
    if(!touch){
      const sample=r=>['Head','ForeL','ForeR','Suit'].map(id=>r.fitting.parts.find(p=>p.id==='REC.'+id+'1').motion)
      const before=sample(f)
      assert(before[0].focus>0&&before[1].fingers>0&&before[2].fingers>0&&before[3].chest>0,JSON.stringify(before))
      assert.deepEqual(sample(await tick()),before)
      const samples=[]
      for(let n=1;n<=116;n++){
        const r=await tick(50)
        const [head,left,right,suit]=sample(r)
        assert.equal(left.fingers,right.fingers)
        samples.push({time:r.state.world,...head,...left,...suit})
      }
      for(const key of ['blink','focus','fingers','chest']){
        const values=samples.map(s=>s[key])
        assert(Math.max(...values)-Math.min(...values)>(key==='blink'?.78:.035),key)
      }
      await writeFile(dir+'/'+tag+'-movement.json',JSON.stringify(samples))
      await tick(41200)
    }else await tick(47000)
    await next()
    await tick(3200)
    f=await snap('ready')
    assert(f.state.prep.ready)
    await next()
    await tick(5100)
    f=await snap('bend')
    assert.equal(f.state.prep.trip.speed,5)
    await key('h','crewHold')
    f=await tick(4200)
    assert(f.state.prep.trip.hold&&f.state.prep.trip.speed===0)
    await key('h','crewHold')
    await tick(9000)
    await snap('straight')
    await tick(18000)
    f=await snap('doors')
    assert.equal(f.state.prep.trip.stage,'parked')
    await next()
    await tick(15200)
    await snap('apron')
    await tick(12700)
    await snap('inside')
    await tick(18000)
    await snap('stair')
    await tick(22000)
    f=await snap('deck')
    assert.equal(f.state.prep.trip.stage,'deck')
    f=await next()
    assert(!f.state.prep&&f.state.access.suited&&!f.state.boarded)
    assert.equal(f.mode,'walk')
    await snap('lift')
    assert.deepEqual(errors,[])
    console.log(tag,seen.length,'states through entry to lift walk')
    await writeFile(dir+'/'+tag+'.json',JSON.stringify(seen))
    await page.close()
  }
} finally {await browser.close()}
