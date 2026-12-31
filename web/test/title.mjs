// Opening, navigation, paused camera and input at small, wide and 4:3 sizes.
import {openBrowser} from './browser.mjs'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'

const out=process.env.ART??'../artifacts/title/browser'
const base=process.env.BASE??'http://127.0.0.1:4173'
const browser=await openBrowser()
await mkdir(out,{recursive:true})
try {
  const wanted=process.env.ONLY?.split(',')
  const tested=[]
  for (const [tag,quality,w,h] of [
    ['gpu','',1280,720],['gl','&quality=low&backend=gl',1024,768],
    ['desk','&quality=low&backend=gl',950,570],['wide','',1680,720],['tablet','&quality=low',768,1024],
    ['phone','&quality=low',393,852],['small','&quality=low&backend=gl',320,568],
    ['side','&quality=low&backend=gl',667,375]]){
    if(wanted&&!wanted.includes(tag))continue
    tested.push(tag)
    const compact=w<820,reduced=tag==='gl'||tag==='phone'
    const page=await browser.newPage({viewport:{width:w,height:h},hasTouch:compact,isMobile:compact,
      reducedMotion:reduced?'reduce':'no-preference'})
    const errors=[]
    page.on('pageerror',err=>errors.push(err.message))
    page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
    const drive=async(ms=0)=>page.evaluate(async dt=>{
      await window.advanceTime(dt)
      return JSON.parse(window.render_game_to_text())
    },ms)
    const click=async selector=>{await page.locator(selector)[compact?'tap':'click']();return drive()}
    const shot=async name=>{
      const path=out+'/'+tag+'-'+name+'.png'
      await page.screenshot({path,animations:'disabled'})
      return path
    }
    // The local save can be discovered before renderer and simulation setup finish.
    const ready=()=>page.waitForFunction(()=>window.advanceTime && window.render_game_to_text &&
      document.querySelector('#loading').hidden,undefined,{timeout:20000})
    const route=base+'/flight.html?manual=1&probe=1'+quality
    if(h>=568){
      // Preserve the independent landmark fixture at its specified lens.
      // Also exercise the new default framing below, including the save layout.
      await page.goto(route+'&landmarks')
      await ready()
      const still=await drive()
      assert.equal(still.opening.art,undefined)
      await page.locator('#home').evaluate(home=>home.style.visibility='hidden')
      const dawn=await shot('dawn')
      execFileSync('python3',['../tests/dawn.py',dawn],{stdio:'inherit'})
    }
    await page.goto(route)
    await ready()
    const start=await drive()
    await shot('title')
    assert.equal(start.mode,'title')
    assert.equal(await page.locator('#home .actions > *').first().getAttribute('id'),'hangarOpen')
    assert.equal(await page.locator('#home .actions .bright').getAttribute('id'),'hangarOpen')
    assert.equal(start.state.tick,'0')
    assert.equal(start.opening.art.crew.length,3)
    assert.equal(start.opening.art.name,'The handoff')
    assert.equal(await page.locator('#nextCard').count(),0)
    const layout=async()=>{
      const desk=w>=950&&h>=570&&w>=h
      assert.equal(await page.isVisible('#homeTools'),desk)
      if(desk){
        assert.equal(await page.isVisible('#destinations'),false)
        assert.equal(await page.isVisible('#careerOpen'),false)
        await page.locator('#homeTools').focus()
        await page.keyboard.press('Enter')
        assert.equal(await page.locator('#homeTools').getAttribute('aria-expanded'),'true')
        await page.keyboard.press('Tab')
        assert.equal(await page.evaluate(()=>document.activeElement.id),'careerOpen')
        await shot(await page.isVisible('#resume')?'more-return':'more')
      }
      const items=await page.evaluate(desk=>{
        const list=['.stamp','#home section','#home footer','#firstFlight','#fly','#hangarOpen','#careerOpen','#begin','#historyOpen','#directFilm','#checkpoints','#explore','#resume','#about','#motion','#chooseStart','#prepareLaunch']
        if(desk)list.push('#homeTools','#destinations','#challengeOpen')
        return Object.fromEntries(list.map(q=>[q,document.querySelector(q).getBoundingClientRect().toJSON()]))
      },desk)
      for(const [key,r] of Object.entries(items)){
        if(!r.width){
          if(desk)assert.equal(key,'#resume',tag+' missing '+key)
          continue
        }
        assert.ok(r.x>=-.1&&r.y>=-.1&&r.right<=w+.1&&r.bottom<=h+.1,key+' '+JSON.stringify(r))
        if(!['.stamp','#home section','#home footer'].includes(key))assert.ok(r.height>=44,key+' short')
      }
      const history=items['#historyOpen'],top=items[desk?'#checkpoints':'#directFilm'],library=items[desk?'#homeTools':'#checkpoints']
      assert.ok(history.right<=top.left+.1,tag+' history overlap')
      assert.ok(top.right<=library.left+.1&&library.bottom<=items['#home section'].top+.1,tag+' recordings overlap')
      assert.ok(items['.stamp'].right<=history.left+.1||items['.stamp'].bottom<=top.top+.1||
        await page.locator('.stamp span').evaluate(el=>el.getBoundingClientRect().right)<=history.left+.1,tag+' stamp overlap')
      const actions=['#firstFlight','#hangarOpen','#resume','#begin','#fly',...(desk?[]:['#careerOpen','#explore'])].map(q=>items[q]).filter(r=>r.width)
      for(const [i,r] of actions.entries())for(const s of actions.slice(i+1))
        assert.ok(r.left>=s.right-.1||r.right<=s.left+.1||r.top>=s.bottom-.1||r.bottom<=s.top+.1,tag+' launch choices overlap')
      if(w<h)assert.ok(items['#home section'].y>=h*.48+16,tag+' title too close to limb '+items['#home section'].y)
      assert.ok(items['.stamp'].bottom<=items['#home section'].y,tag+' identity overlaps')
      assert.ok(items['#home section'].bottom<=items['#home footer'].y,tag+' footer overlaps')
      const footer=desk?['#motion','#chooseStart','#about']:['#motion','#chooseStart','#prepareLaunch','#about']
      for(let i=1;i<footer.length;i++)assert.ok(items[footer[i-1]].right<=items[footer[i]].x,tag+' controls overlap')
      if(desk){
        const choices=['#homeTools','#careerOpen','#directFilm','#prepareLaunch','#explore']
        for(let i=1;i<choices.length;i++)assert.ok(items[choices[i-1]].bottom<=items[choices[i]].y,tag+' more choices overlap')
        await page.keyboard.press('Escape')
        assert.equal(await page.evaluate(()=>document.activeElement.id),'homeTools')
        assert.equal(await page.isVisible('#destinations'),false)
        assert.equal((await drive()).opening.art.name,'The handoff')
        assert.equal((await drive()).state.tick,'0')
      }
    }
    await layout()
    const moved=await drive(21000)
    assert.deepEqual(moved.state,start.state)
    assert.equal(moved.opening.moving,!reduced)
    assert.equal(moved.opening.elapsed,reduced?0:21)
    await click('#motion')
    const toggled=await drive(11000)
    assert.equal(toggled.opening.elapsed,reduced?11:21)
    await click('#about')
    assert.equal(await page.locator('#headline').innerText(),'About this flight')
    if(compact)await click('#close')
    else {await page.keyboard.press('Escape');await page.locator('#close').waitFor({state:'hidden'})}
    const hangar=new URL(await page.locator('#hangarOpen').getAttribute('href'),base)
    assert.equal(hangar.pathname,'/hangar.html')
    assert.ok(hangar.searchParams.has('parts'))
    if(quality.includes('backend=gl'))assert.equal(hangar.searchParams.get('backend'),'gl')
    assert.equal(new URL(await page.locator('#explore').getAttribute('href'),base).pathname,process.env.PUBLIC?'/explore.html':'/')
    assert.equal((await drive()).state.sequence,0)
    if(compact)await click('#begin')
    else {await page.locator('body > canvas').focus();await page.keyboard.press('Enter')}
    assert.equal((await drive()).state.tick,'0')
    await click('#primary')
    await click('#menu')
    await page.getByRole('button',{name:'Save on this device'}).click()
    await drive()
    await page.reload()
    await ready()
    await page.locator('#resume').waitFor({timeout:15000})
    await drive()
    await shot('return')
    await layout()
    const loaded=await click('#resume')
    assert.ok(loaded.state.boarded)
    if(tag==='gpu'){
      await page.reload()
      await ready()
      await page.locator('#resume').waitFor({timeout:15000})
      await page.locator('body > canvas').focus()
      await page.keyboard.press('Space')
      assert.equal((await drive(1100)).opening.elapsed,0)
      await page.keyboard.press('v')
      const walk=await drive()
      assert.equal(walk.mode,'walk')
      assert.equal(walk.state.tick,'0')
      assert.ok(!walk.state.boarded)
    }
    assert.deepEqual(errors,[])
    console.log(tag,start.backend,'opening, motion, about and resume passed')
    await page.close()
  }
  assert.ok(tested.length>0,'No requested title viewport ran')
  if(wanted)assert.deepEqual(tested.sort(),wanted.sort())
}finally{await browser.close()}
