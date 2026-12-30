import type {Capsule} from './vehicle'
import type {V3} from '../pilot'
import {coordinates} from './capsule-advice'
import {panel,tag} from './elements'

// Equidistant cylindrical projection. Centre the region covered by the
// computed ground track, unwrapping a Pacific crossing before fitting.
export function returnMap(earth:HTMLImageElement){
  const canvas=tag('canvas')
  canvas.id='splashMap'
  canvas.setAttribute('role','img')
  const label=tag('div','','splashLabel')
  const host=tag('div','','splashForecast')
  host.append(canvas,label)
  panel.append(host)
  let route:V3[]=[],site:Capsule|undefined
  function update(){
    const ctx=canvas.getContext('2d')
    if(!ctx)return
    const box=host.getBoundingClientRect()
    const w=Math.round(box.width),h=Math.round(box.height)
    if(!w||!h)return
    const dpr=Math.min(1.5,devicePixelRatio)
    canvas.width=w*dpr
    canvas.height=h*dpr
    ctx.scale(dpr,dpr)
    ctx.fillStyle='#081623'
    ctx.fillRect(0,0,w,h)
    label.textContent=''
    if(!site||!route.length)return
    let prev=route[0][0]
    const track=route.map(([x,y,alt])=>{
      x+=360*Math.round((prev-x)/360)
      prev=x
      return [x,y,alt]
    })
    const lng=track.map(p=>p[0]),lat=track.map(p=>p[1])
    const west=Math.min(...lng),east=Math.max(...lng),south=Math.min(...lat),north=Math.max(...lat)
    const scale=Math.min(.78*w/Math.max(18,east-west),.6*h/Math.max(16,north-south))
    const mx=(east+west)*.5,my=(north+south)*.5
    const X=(lon:number)=>w*.5+(lon-mx)*scale
    const Y=(lat:number)=>h*.53-(lat-my)*scale
    // Use the exact texture already loaded with the game. No new map
    // requests, no dependence on a tile server or a network connection.
    const start=Math.floor((mx-w/(2*scale)+180)/360)
    ctx.globalAlpha=.83
    for(let i=start;X(i*360-180)<w;i++)
      ctx.drawImage(earth,X(i*360-180),Y(90),360*scale,180*scale)
    ctx.globalAlpha=1
    const edge=ctx.createLinearGradient(0,0,0,h)
    edge.addColorStop(0,'#040c18df')
    edge.addColorStop(.28,'#05132638')
    edge.addColorStop(.73,'#05132633')
    edge.addColorStop(1,'#040c18c0')
    ctx.fillStyle=edge
    ctx.fillRect(0,0,w,h)
    ctx.beginPath()
    for(let i=-90;i<=90;i+=15){ctx.moveTo(0,Y(i));ctx.lineTo(w,Y(i))}
    for(let i=Math.ceil((mx-w/(2*scale))/15)*15;X(i)<w;i+=15){ctx.moveTo(X(i),0);ctx.lineTo(X(i),h)}
    ctx.lineWidth=.7
    ctx.strokeStyle='#d4e6ed40'
    ctx.stroke()
    const ink=site.mode==='splash'?'#93ffdb':'#ffb177'
    const stroke=(color:string,width:number)=>{ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke()}
    ctx.beginPath()
    for(const [x,y] of track)ctx.lineTo(X(x),Y(y))
    stroke('#000c18a8',5)
    stroke(ink,2.1)
    const mark=(p:number[],r:number,name:string)=>{
      const x=X(p[0]),y=Y(p[1])
      ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2)
      ctx.fillStyle='#041930';ctx.fill();stroke(ink,1.6)
      ctx.beginPath();ctx.arc(x,y,2,0,Math.PI*2);ctx.fillStyle=ink;ctx.fill()
      ctx.font='600 12px system-ui'
      const left=Math.min(w-ctx.measureText(name).width-7,Math.max(6,x-18))
      ctx.strokeStyle='#061125';ctx.lineWidth=3
      ctx.strokeText(name,left,y-r-8)
      ctx.fillStyle='#ffffff';ctx.fillText(name,left,y-r-8)
    }
    mark(track[0],5,'Release')
    const at=track.find(p=>p[2]<120000)
    if(at&&w>450&&X(east)-X(west)>240)mark(at,4,'Entry')
    mark(track.at(-1)!,9,site.mode==='splash'?'Splashdown':site.mode==='landfall'?'Landfall':'Loss')
    label.textContent=coordinates(site)
    canvas.setAttribute('aria-label','Ground track from release to '+coordinates(site)+
      (site.mode==='splash'?' at sea':site.mode==='landfall'?' on land':' at loss of vehicle'))
  }
  const observer=new ResizeObserver(update)
  observer.observe(host)
  return {
    draw(c?:Capsule,path?:V3[]){site=c;route=path??[];update()},
    dispose(){observer.disconnect();host.remove()}
  }
}
