// Verify the pilot's attitude display from inertial snapshots. No
// synthetic rocket status, renderer data or mission commands are injected.
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'
import {checkLayout} from './pilot-layout.mjs'
const base=process.env.BASE??'http://127.0.0.1:4185'
const out=process.env.ART??'../artifacts/verify/nav'
const model=async n=>JSON.parse(await readFile('../missions/gaganyaan/'+n+'.json','utf8')).fields
const omega=2*Math.PI/(await model('environment')).sidereal_day.value
const zero=(await model('mission')).heading.value*Math.PI/180
const dot=(a,b)=>a.reduce((sum,n,i)=>sum+n*b[i],0)
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a]
const unit=v=>v.map(x=>x/Math.hypot(...v))
const deg=180/Math.PI
const number=s=>Number(s.replace('−','-'))
function reference(s,inertial){
  const [w,x,y,z]=s.q
  const axis=[2*(x*z+w*y),2*(y*z-w*x),1-2*(x*x+y*y)]
  const up=unit(s.r)
  const east=unit([-s.r[1],s.r[0],0]),north=cross(up,east)
  const elevation=deg*Math.asin(Math.max(-1,Math.min(1,dot(axis,up))))
  const az=(deg*Math.atan2(dot(axis,east),dot(axis,north))+360)%360
  const v=inertial?s.v:[s.v[0]+omega*s.r[1],s.v[1]-omega*s.r[0],s.v[2]]
  const speed=Math.hypot(...v)
  const dir=speed>=.5?unit(v):null
  const a=zero+s.railYaw
  const bx=[1-2*(y*y+z*z),2*(x*y+w*z),2*(x*z-w*y)],by=cross(axis,bx)
  const right=bx.map((v,i)=>v*Math.cos(a)-by[i]*Math.sin(a))
  const top=cross(right,axis)
  const radial=[dot(right,up),-dot(top,up),dot(axis,up)]
  const compass=[dot(right,north),-dot(top,north)]
  return {radial,compass,speed,elevation,bearing:Math.abs(elevation)>89.75?null:az,dir,
    path:dir?[dot(right,dir),-dot(top,dir),dot(axis,dir)]:null,
    offset:dir?deg*Math.acos(Math.max(-1,Math.min(1,dot(dir,axis)))):null}
}
const browser=await openBrowser()
await mkdir(out,{recursive:true})
try{
  for(const [tag,w,h] of [['gl',1280,720],['gpu',1440,900],['mid',820,580],['phone',393,852],['small',320,568],['side',667,375],['short',568,320]]){
    if(process.env.ONLY&&!process.env.ONLY.split(',').includes(tag))continue
    const touch=w<=800,errors=[],reports=[]
    const page=await browser.newPage({viewport:{width:w,height:h},hasTouch:touch,reducedMotion:'reduce'})
    page.setDefaultTimeout(12000)
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
    const frame=(ms=0)=>page.evaluate(async ms=>{
      await window.advanceTime(ms)
      return JSON.parse(window.render_game_to_text()).state
    },ms)
    const key=async name=>{await page.keyboard.press(name);return frame()}
    const tap=async id=>{await page.locator('#'+id)[touch?'tap':'click']();return frame()}
    const nav=async()=>{
      if(touch)for(let i=0;i<3;i++)await tap('readNext')
      else await key('8')
      assert.equal(await page.locator('#launchReadings').getAttribute('data-view'),'nav')
    }
    const shot=async(name,inertial=false)=>{
      const s=await frame(),r=reference(s,inertial)
      const values=await page.evaluate(radial=>{
        const el=id=>document.getElementById(id)
        const a=el('navMarker')
        const button=el('navFrame')
        // Inverse-project points on the actual rendered dial. A ground
        // sample must point into the local hemisphere below the tangent.
        const ground=el('navSoil')
        const inverse=ground.getCTM().inverse().multiply(el('navBall').getCTM())
        let samples=0,errors=0
        for(let i=-9;i<=9;i++)for(let j=-9;j<=9;j++){
          const x=i/10,y=j/10
          if(x*x+y*y>=.99)continue
          const z=Math.sqrt(1-x*x-y*y)
          const altitude=x*radial[0]+y*radial[1]+z*radial[2]
          if(Math.abs(altitude)<.01)continue
          const point=new DOMPoint(x*80,y*80).matrixTransform(inverse)
          samples++
          if(ground.isPointInFill(point)!==(altitude<0))errors++
        }
        return {samples,errors,speed:el('navSpeed').textContent,nose:el('navElevation').textContent,
          bearing:el('navBearing').textContent,offset:el('navOffset').textContent,
          path:a.getAttribute('transform'),shown:getComputedStyle(a).display!=='none',
          frame:el('navPath').textContent,level:el('navLevel').getAttribute('transform'),
          horizon:el('navHorizon').getAttribute('d'),
          north:el('navNorth').getAttribute('transform'),dash:a.getAttribute('stroke-dasharray'),
          inertial:button.getAttribute('aria-pressed')==='true',
          overflow:[button,...button.querySelectorAll('span')].some(n=>n.clientWidth&&n.scrollWidth>n.clientWidth+1)}
      },r.radial)
      console.log(tag,name,s.tick,values.speed,values.nose,values.bearing,values.offset)
      reports.push({name,tick:s.tick,values,reference:r})
      await writeFile(out+'/'+tag+'.json',JSON.stringify(reports))
      await page.screenshot({path:out+'/'+tag+'-'+name+'.png'})
      assert.equal(values.overflow,false)
      assert.ok(values.samples>278)
      assert.equal(values.errors,0,'incorrect orientation of local horizon')
      if(Math.hypot(...r.compass)>.04){
        const [,u,v]=values.north.match(/^translate\(([-.\d]+) ([-.\d]+)\)/)
        const k=89/Math.hypot(...r.compass)
        assert.ok(Math.hypot(Number(u)-r.compass[0]*k,Number(v)-r.compass[1]*k)<.02)
      }
      assert.equal(values.inertial,inertial)
      assert.ok(Math.abs(number(values.speed)-r.speed)<.052)
      assert.ok(Math.abs(number(values.nose)-r.elevation)<.052)
      if(r.bearing===null)assert.equal(values.bearing,'—')
      else assert.ok(Math.abs((number(values.bearing)-r.bearing+540)%360-180)<.052)
      if(r.offset===null)assert.equal(values.offset,'—')
      else assert.ok(Math.abs(number(values.offset)-r.offset)<.052)
      assert.equal(values.shown,r.path!==null)
      const aft=r.path&&r.path[2]<-1e-8
      assert.equal(values.frame,aft?'Aft':'Offset')
      if(r.path)assert.equal(values.dash,aft?'4 5':'none')
      if(r.path&&!aft){
        const [,u,v]=values.path.match(/^translate\(([-.\d]+) ([-.\d]+)\)/)
        assert.ok(Math.hypot(Number(u)-r.path[0]*80,Number(v)-r.path[1]*80)<.02)
      }
      await checkLayout(page,tag+' '+name)
      return s
    }
    try{
      const opened=performance.now()
      await page.goto(base+'/flight.html?manual&probe&mute&fly=1'+(tag==='gpu'?'':'&quality=low&backend=gl'))
      try{
        await page.waitForFunction(()=>window.render_game_to_text&&document.querySelector('#loading').hidden)
      }finally{
        console.log(tag,'load ms',Math.round(performance.now()-opened),await page.locator('#loading').innerText(),errors)
      }
      const start=await frame()
      await nav()
      assert.deepEqual(await shot('pad'),start)
      const selector=page.getByRole('button',{name:'Inertial velocity',exact:true})
      assert.equal(await selector.count(),1)
      if(!touch){
        await selector.focus()
        await key('Enter')
        assert.equal(await page.evaluate(()=>document.activeElement.id),'navFrame')
        assert.equal(await selector.getAttribute('aria-pressed'),'true')
        await key('Space')
        assert.equal(await selector.getAttribute('aria-pressed'),'false')
      }
      await tap('navFrame')
      assert.deepEqual(await shot('inertial',true),start)
      await (touch?tap('navFrame'):key('8'))
      await frame(45000)
      await page.keyboard.down('e')
      await frame(3000)
      await page.keyboard.up('e')
      await frame(800)
      const turn=await shot('bank')
      const mount=reports.at(-1).values
      assert.notEqual(mount.level,'rotate(0)')
      assert.ok(mount.horizon)
      await key('c')
      const nextCamera=await page.evaluate(()=>['navLevel','navNorth','navMarker'].map(id=>document.getElementById(id).getAttribute('transform')))
      assert.deepEqual(nextCamera,[mount.level,mount.north,mount.path])
      assert.deepEqual(await key('Shift+x'),turn)
      const camera=page.locator('#camera')
      assert.equal(await camera.inputValue(),'cabin')
      assert.equal(await page.locator('#launchReadings').isVisible(),false)
      await camera.selectOption('chase')
      assert.deepEqual(await frame(),turn)
      assert.equal(await page.locator('#navFrame').isVisible(),true)
      assert.equal(await page.locator('#navMarker').getAttribute('transform'),mount.path)
      await key('F2')
      assert.ok(!await page.locator('#launchReadings').isVisible())
      await key('Escape')
      assert.deepEqual(await frame(),turn)
      await key('v')
      await frame(92200)
      const gate=await shot('gate')
      assert.equal(gate.pilot.ready,'boosters')
      await (touch?tap('stageNow'):key('Enter'))
      await key('v')
      await frame(88000)
      await shot('horizon')
      await frame(680000)
      const coast=await shot('coast')
      assert.equal(coast.phase,'transfer')
      await tap('navFrame')
      assert.deepEqual(await shot('trajectory',true),coast)
      await (touch?tap('readNext'):key('5'))
      assert.equal(await page.locator('#launchReadings').getAttribute('data-view'),'flight')
      assert.deepEqual(await frame(),coast)
      assert.deepEqual(errors,[])
    }finally{await page.close()}
  }
}finally{await browser.close()}
