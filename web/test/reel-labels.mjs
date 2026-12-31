// Original editorial overlays for the recorded film. Tower timing comes from the recorded simulator event.
import {openBrowser} from './browser.mjs'
import {mkdir,readFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const dir=resolve(process.env.ART)
const publicURL=new URL(process.env.PLAY)
assert.ok(publicURL.protocol==='https:'&&/^[a-z0-9-]+\.vercel\.app$/.test(publicURL.hostname))
const brand='data:image/svg+xml;base64,'+(await readFile('src/wordmark.svg')).toString('base64')
const mark='data:image/svg+xml;base64,'+(await readFile('src/mark.svg')).toString('base64')
await mkdir(dir)
const browser=await openBrowser()
try{
  const p=await browser.newPage({viewport:{width:1920,height:1080}})
  const photo=async(name,markup,width,height)=>{
    await p.setContent(`<style>
      *{box-sizing:border-box}
      body{margin:0;color:#fafbff;font:22px/1.4 system-ui;background:transparent}
      article{display:flex;justify-content:center;align-items:flex-start;flex-direction:column;position:absolute;inset:0;width:${width}px;height:${height}px;padding:0 100px;
        background:radial-gradient(ellipse 63% 65% at 32% 53%,#030912c9,#0409167a 54%,transparent)}
      h1{margin:8px 0;color:#fbfdff;font-size:73px;font-weight:620;line-height:1.06;letter-spacing:-.045em;text-shadow:0 2px 16px #0007}
      b{color:#ffba72;font-size:23px;font-weight:630;letter-spacing:.17em;text-transform:uppercase;display:flex;align-items:center;gap:21px}
      b:before{content:'';height:3px;background:currentColor;width:62px}
      .small{font-size:25px;font-weight:510;letter-spacing:.007em;color:#eff5ff;text-shadow:0 2px 7px #000}
      .build{padding-left:66px;background:radial-gradient(ellipse 57% 60% at 43% 52%,#040c19ee,#051323aa 58%,transparent)}
      .build b{font-size:19px;gap:13px}
      .build b:before{width:43px}
      .build h1{font-size:42px;font-weight:640;margin-top:5px}
      .tower{padding:0 82px;background:none}
      .tower h1{font-size:52px;margin:7px 0 9px}
      .tower .small{font-size:30px;font-variant-numeric:tabular-nums}
      .credit{padding:0;align-items:center;background:radial-gradient(ellipse at 50% 42%,#113256,#071526 52%,#010611)}
      .logo{display:flex;align-items:center;gap:30px;margin-top:-187px}
      .credit p{margin:32px 0 13px;font-size:31px;color:#fff;letter-spacing:-.01em;font-weight:520}
      .credit p a{color:#ffbc7a;text-decoration:none;font-variant-numeric:tabular-nums}
      .credit .note{color:#ccdaeb;margin:0;line-height:1.55;font-size:24px}
      .fine{color:#adbbcf;position:absolute;bottom:83px;width:100%;text-align:center;line-height:1.58;font-size:22px}
      .fine:before{content:'';display:block;margin:0 auto 30px;height:1px;width:1060px;background:#adbbcf38}
    </style>${markup}`)
    await p.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode()))})
    await p.screenshot({path:dir+'/'+name+'.png',omitBackground:true,clip:{x:0,y:0,width,height}})
  }
  await photo('build','<article class="build"><b>Sandbox</b><h1>Build a crew launcher</h1></article>',690,246)
  await photo('crew','<article><b>Sriharikota</b><h1>Gaganyaan</h1><div class="small">A fictional crew rehearsal</div></article>',1024,432)
  if(process.env.MISSION){
    const {tick,samples}=JSON.parse(await readFile(resolve(process.env.MISSION,'tower.json'),'utf8'))
    const event=samples.find(s=>s.tick===tick)
    assert.ok(event&&!event.tower&&event.capsule&&event.service)
    const seconds=(event.met%60).toFixed(1).padStart(4,'0')
    const time=Math.floor(event.met/60)+':'+seconds
    const km=Math.round(event.altitude/1000)
    await photo('tower',`<article class="tower"><b>Simulated ascent</b>
      <h1>Escape tower separates</h1>
      <div class="small">T+${time} &nbsp; · &nbsp; ${km} km above the Bay of Bengal</div></article>`,880,292)
  }
  await photo('pair','<article><b>Second flight</b><h1>Saathi</h1><div class="small">Twin satellites in low Earth orbit</div></article>',1024,432)
  await photo('end',`<article class="credit">
    <div class="logo"><img width="128" src="${mark}"><img width="622" src="${brand}"></div>
    <p>Play First Signal &nbsp; · &nbsp; <a>${publicURL.hostname}</a></p>
    <div class="note">Recorded in the simulator &nbsp; · &nbsp; Time compressed &nbsp; · &nbsp; Original score made with OpenAI Sound</div>
    <div class="fine">Independent simulation inspired by Indian spaceflight &nbsp; · &nbsp; No agency endorsement<br>
    Earth imagery adapted from NASA Earth Observatory, NASA GSFC and Suomi NPP &nbsp; · &nbsp; Contains modified Copernicus Sentinel data 2026<br>
    Terrain and land cover adapted from ESA WorldCover 2021 and ETH Global Canopy Height 2020 under CC BY 4.0 &nbsp; · &nbsp; USGS &nbsp; · &nbsp; NOAA<br>
    Full credits and licences &nbsp; · &nbsp; ${publicURL.hostname}/versions.html</div>
  </article>`,1920,1080)
}finally{await browser.close()}
