import {loadHeights} from './landing-heights'
import {location} from './landing-advice'
import {panel,tag} from './elements'
import type {Landing} from './vehicle'

const rad=Math.PI/180
const scale=1737400*rad
// The colour overlay uses the same 0.002 degree baseline as the pilot.
// The shaded relief has a fixed northwest light for map legibility.
export function survey(){
  const chart=tag('canvas')
  chart.id='siteSurvey'
  chart.setAttribute('role','img')
  const note=tag('span','','sr')
  panel.append(chart,note)
  const cell=tag('canvas')
  const size=317
  cell.width=cell.height=size
  const brush=cell.getContext('2d')!
  const map=brush.createImageData(size,size)
  const ink=chart.getContext('2d')!
  let active:Landing|undefined
  let width=0,height=0
  function redraw(){
    const r=panel.getBoundingClientRect()
    const stacked=r.width>innerWidth*.68
    const w=stacked?innerWidth:Math.max(1,r.left)
    const h=stacked?Math.max(1,r.top):innerHeight
    if(width===w&&height===h&&active)return
    width=w
    height=h
    const d=active
    const ratio=Math.min(devicePixelRatio,2)
    chart.style.width=w+'px'
    chart.style.height=h+'px'
    chart.width=Math.round(w*ratio)
    chart.height=Math.round(h*ratio)
    ink.scale(ratio,ratio)
    ink.fillStyle='#030a12'
    ink.fillRect(0,0,w,h)
    if(!d)return
    const expanded=Math.max(w,h)
    const tight=w<415||h<381,side=tight?13:32
    const x=w/2,y=h/2
    ink.drawImage(cell,x-expanded*.5,y-expanded*.5,expanded,expanded)
    const vignette=ink.createRadialGradient(x,y,0,x,y,expanded*.72)
    vignette.addColorStop(0,'#07122300')
    vignette.addColorStop(.62,'#030b1330')
    vignette.addColorStop(1,'#020812ee')
    ink.fillStyle=vignette
    ink.fillRect(0,0,w,h)
    const step=expanded*1000/(size*.001*scale)
    function line(ax:number,ay:number,bx:number,by:number){
      ink.beginPath()
      ink.moveTo(ax,ay)
      ink.lineTo(bx,by)
      ink.stroke()
    }
    ink.lineWidth=1
    ink.strokeStyle='#f0f5ff29'
    for(let k=-5;k<=5;k++){
      line(x+step*k,0,x+step*k,h)
      line(0,y+step*k,w,y+step*k)
    }
    ink.shadowColor='#020608'
    ink.shadowBlur=5
    ink.strokeStyle='#fdffffb0'
    ink.setLineDash([2,6])
    ink.beginPath()
    ink.arc(x,y,step,0,Math.PI*2)
    ink.stroke()
    ink.setLineDash([])
    ink.strokeStyle=d.mode==='crashed'?'#ffb366':'#a2ffe3'
    ink.lineWidth=2
    for(let k=0;k<4;k++){
      const a=Math.cos(k*Math.PI/2),b=Math.sin(k*Math.PI/2)
      line(x+a*4,y+b*4,x+a*20,y+b*20)
    }
    ink.beginPath()
    ink.arc(x,y,12,0,Math.PI*2)
    ink.stroke()
    const top=tight?21:43
    const band=ink.createLinearGradient(0,0,0,h)
    const fade=Math.min(.46,(tight?60:125)/h)
    band.addColorStop(0,'#040d18ee')
    band.addColorStop(fade,'#040d1800')
    band.addColorStop(1-fade,'#040d1800')
    band.addColorStop(1,'#040d18e8')
    ink.fillStyle=band
    ink.fillRect(0,0,w,h)
    ink.fillStyle='#f9fbff'
    ink.font='600 '+(tight?12:16)+'px system-ui'
    ink.fillText('Landing forecast',side,top)
    ink.textAlign='right'
    ink.font=(tight?11:14)+'px monospace'
    ink.fillText('N ↑',w-side,top)
    ink.strokeStyle='#f9fbff'
    line(w-side-step,h-top,w-side,h-top)
    line(w-side-step,h-top-5,w-side-step,h-top+3)
    line(w-side,h-top-5,w-side,h-top+3)
    ink.fillText('1 km',w-side,h-top-9)
    ink.textAlign='left'
    ink.fillStyle='#ffa75e'
    ink.fillRect(side,h-top-10,10,10)
    ink.fillStyle='#ffffff'
    ink.fillText('Slope over 12°',side+17,h-top)
    if(!tight){
      ink.fillText(location(d),side,top+26)
      ink.fillText('Estimated relief  ·  North up',side,h-top-26)
    }
  }
  const observer=new ResizeObserver(redraw)
  observer.observe(panel)
  window.addEventListener('resize',redraw)
  function clear(){active=undefined;note.textContent='';chart.hidden=true}
  clear()
  async function draw(d:Landing,valid:()=>boolean){
    const elevation=await loadHeights()
    if(!valid())return
    const x0=d.longitude,y0=d.latitude
    const half=Math.floor(size/2)
    const grid=new Float64Array((size+2)**2)
    const delta=.001/Math.max(.01,Math.cos(y0*rad))
    const stride=size+2
    for(let y=-1;y<=size;y++){
      const lat=y0+(half-y)*.001
      for(let x=-1;x<=size;x++)grid[(y+1)*stride+x+1]=elevation(x0+(x-half)*delta,lat)
    }
    for(let y=0,i=0;y<size;y++)for(let x=0;x<size;x++,i+=4){
      const j=(y+1)*stride+x+1
      const dx=(grid[j+1]-grid[j-1])/(scale*.002)
      const dy=(grid[j+stride]-grid[j-stride])/(scale*.002)
      const angle=Math.atan(Math.hypot(dx,dy))/rad
      const steep=angle>12
      const relief=Math.max(24,Math.min(215,102+(dx+dy)*227+(grid[j]-d.ground)*.052))
      map.data[i]=steep?relief*.95+68:relief*.9
      map.data[i+1]=steep?relief*.58+22:relief
      map.data[i+2]=steep?relief*.32+11:relief*1.08
      map.data[i+3]=255
    }
    brush.putImageData(map,0,0)
    note.textContent='Predicted landing at '+location(d)+' on a '+d.slope.toFixed(1)+'° slope. Orange marks slopes over 12°.'
    chart.setAttribute('aria-label',note.textContent)
    active=d
    chart.hidden=false
    width=0
    redraw()
  }
  return {draw,clear,dispose(){
    observer.disconnect()
    window.removeEventListener('resize',redraw)
    chart.remove()
    note.remove()
  }}
}
