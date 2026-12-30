import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'

const base=process.env.BASE??'http://127.0.0.1:4185'
const dir=process.env.ART??'../artifacts/workshop-pilot'
const sizes={gl:[1280,720],gpu:[1440,900],phone:[393,852],small:[320,568],tablet:[768,1024],
  short:[568,320],mid:[820,580],wide:[844,390],wideHD:[1920,1080],desk:[1024,640]}
export async function play(exercise){
  await mkdir(dir,{recursive:true})
  const browser=await openBrowser()
  try{
    for(const tag of process.env.ONLY?.split(',')??['gl','gpu']){
      const [width,height]=sizes[tag],touch=width<900,low=tag!=='gpu'&&tag!=='wideHD'
      const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,reducedMotion:'reduce'})
      const errors=[]
      page.setDefaultTimeout(18000)
      page.on('pageerror',e=>{errors.push(String(e.stack));console.error(e.stack)})
      page.on('console',m=>{
        if(m.type()==='error'||/shader error|validation error/i.test(m.text())){
          errors.push(m.text());console.error(m.text().slice(0,420))
        }
      })
      const frame=async(ms=0)=>page.evaluate(async ms=>{
        await window.advanceTime(ms)
        return JSON.parse(window.render_game_to_text())
      },ms)
      const press=async key=>{await page.keyboard.press(key);return frame()}
      const shot=async name=>{
        const snap=await frame()
        await page.screenshot({path:dir+'/'+tag+'-'+name+'.png'})
        return snap
      }
      const ready=async()=>page.waitForFunction(()=>typeof window.render_game_to_text==='function',null,{timeout:60000})
      const tap=async sel=>page.locator(sel)[touch?'tap':'click']()
      const wait=fn=>page.waitForFunction(fn)
      const start=async()=>{
        await tap('#launch')
        await wait(()=>JSON.parse(window.render_game_to_text()).playing)
      }
      const resume=async(index=0)=>{
        await page.reload()
        await ready()
        await tap('#blueprints')
        await page.getByRole('button',{name:'Resume',exact:true}).nth(index).click()
        await wait(()=>JSON.parse(window.render_game_to_text()).playing&&!document.querySelector('#panel').open)
        return await frame()
      }
      try{
        await page.goto(base+'/hangar.html?manual&meter&mute&probe&backend='+(low?'gl&quality=low':'gpu&quality=high'))
        await ready()
        assert.equal((await frame()).scene.backend,low?'WebGL 2':'WebGPU')
        await exercise({dir,tag,page,touch,width,height,frame,press,shot,ready,tap,wait,start,resume})
        assert.deepEqual(errors,[])
      }catch(e){
        await page.screenshot({path:dir+'/'+tag+'-failed.png'}).catch(()=>{})
        throw e
      }finally{await page.close()}
    }
  }finally{await browser.close()}
}
