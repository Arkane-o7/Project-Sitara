// Render the actual training pass without injecting any poses or countdowns.
import {openBrowser} from './browser.mjs'
import check from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
const base=process.env.BASE??'http://127.0.0.1:4173'
const out=process.env.ART??'../artifacts/descent/web'
const ticks=[239938,240038,240046,240052,240058,240078,240133,241401,241407,241421,241449,241497,241622,241702,242000,245960,245999,246017,246100,246600]
await mkdir(out,{recursive:true})
const browser=await openBrowser()
try{
  for(const [tag,query,width,height] of [
    ['gpu','',1280,720],['gl','&quality=low&backend=gl',1024,576],
    ['touch','&quality=low',393,852],['small','&quality=low&backend=gl',320,568]]){
    if(process.env.ONLY&&!process.env.ONLY.split(',').includes(tag))continue
    const touch=width<820
    const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch})
    page.setDefaultTimeout(60000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    const shot=async name=>page.screenshot({path:out+'/'+tag+'-'+name+'.png'})
    const key=k=>page.keyboard.press(k)
    const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()))
    const step=ms=>page.evaluate(t=>window.advanceTime(t),ms)
    try{
      await page.goto(base+'/flight.html?manual&probe&mute'+query)
      await page.waitForFunction(()=>window.render_game_to_text&&document.querySelector('#loading').hidden)
      await key('p')
      await page.locator('#phaseList button:first-child').waitFor({state:'visible'})
      await key('5')
      await key('Enter')
      await step(0)
      if(await page.locator('#returnPanel').isVisible())await key('n')
      let prev=ticks[0]
      const shots=[]
      for(const target of ticks){
        await step((target-prev)*50)
        const {state,fabric,sea,mode,eye,optics,memory,backend}=await read()
        check.equal(Number(state.tick),target)
        check.equal(mode,'chase')
        check.equal(backend,query.includes('backend=gl')?'WebGL 2':'WebGPU')
        if(target<240038){
          check.equal(fabric.objects,1)
          check.ok(fabric.triangles[0]>0 && !fabric.triangles[1])
        }
        if(target>=240046&&target<=245999)check.ok(fabric.objects>=2 && fabric.triangles.every(n=>n>0))
        check.equal(sea.visible,!!state.sea.water)
        check.equal(fabric.bags,state.sea.water?.floats?.filter(v=>v.radius>0).length??0)
        if(target>=246100)check.equal(fabric.bags,3)
        if(sea.visible)check.ok(Math.abs(sea.origin+state.sea.water.clearance)<.0003)
        if(touch&&(state.phase==='entry'||state.rig.start!==null)){
          check.equal(await page.locator('#procedure #caption').count(),1,
                      'Keep the active flight caption out of the descent frame')
        }
        if(state.rig.start!==null){
          if(target===241401){
            // Check actual angular clearance of the two full drogues along
            // the horizontal camera axis, independently of member order.
            const [[a,b,c],[x,y,z]]=state.rig.canopies.slice(2,4).map(n=>n.r)
            const [w,i,j,k]=state.site
            const dx=a-x,dy=b-y,dz=c-z
            const tx=-2*(j*dz-k*dy),ty=-2*(k*dx-i*dz),tz=-2*(i*dy-j*dx)
            const v=[dx+w*tx-j*tz+k*ty,dz+w*tz-i*ty+j*tx,-(dy+w*ty-k*tx+i*tz)]
            const [p,q,r]=optics.forward,[l,m,n]=optics.upward
            const gap=Math.abs(v[0]*(q*n-r*m)+v[1]*(r*l-p*n)+v[2]*(p*m-q*l))
            check.ok(gap>3.88,'Projected drogue spacing in metres '+gap)
          }
          const channels=await page.locator('#channels dd').allTextContents()
          const {r:[x,y],v:[vx,vy,vz],vertical}=state
          const spin=2*Math.PI/86164.09054
          const speed2=(vx+spin*y)**2+(vy-spin*x)**2+vz**2
          check.ok(Math.abs(parseFloat(channels[1])-vertical)<.0051)
          check.ok(Math.abs(parseFloat(channels[2])-Math.sqrt(Math.max(0,speed2-vertical**2)))<.0051)
        }
        check.deepEqual(errors,[])
        await shot(target)
        shots.push({target,state,fabric,sea,eye,optics,memory})
        prev=target
      }
      await writeFile(out+'/'+tag+'.json',JSON.stringify(shots))
      console.log(tag,ticks.length,'frames, main triangles',shots[14].fabric.triangles,'geometry counts',shots[0].memory.geometries,shots.at(-1).memory.geometries)
    }catch(e){await shot('failure');console.log('Failed',tag,errors);throw e}
    finally{await page.close()}
  }
}finally{await browser.close()}
