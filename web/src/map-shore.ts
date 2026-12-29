import {file} from './platform'
import {coastLines} from './return-coast'
import {fixedPoint} from './return-geometry'
import type {V3} from './pilot'

const deg=180/Math.PI
type Project=(r:V3)=>[number,number]|null
type Line=V3[]
// The chart uses the simulation shoreline, not the clouded day
// photograph. Only load it on demand. Keep one neighbourhood in memory.
export function mapShore(){
  let state:'idle'|'loading'|'ready'|'failed'='idle'
  let decode:ReturnType<typeof coastLines>|undefined
  let key='',coast:Line[]=[],grid:Line[]=[],count=0
  async function load(){
    if(state==='loading'||state==='ready')return
    state='loading'
    try{
      const source=await file('/shore.bin')
      decode=coastLines(new Uint8Array(await source.arrayBuffer()))
      state='ready'
    }catch{state='failed'}
  }
  function lines(lat:number,lon:number,r:number,angle:number){
    const y=Math.round(deg*lat)
    const x=((Math.round(deg*lon)+180)%360+360)%360-180
    const extent=Math.ceil(angle*deg/3)*3+2
    const id=[x,y,extent,r].join('/')
    if(id===key||!decode)return
    const chains=decode(y,x,extent)
    coast=chains.map(line=>{
      const points=[]
      for(let i=0;i<line.length;i+=2)points.push(fixedPoint(line[i+1],line[i],r))
      return points
    })
    grid=[]
    const space=extent<=11?1:extent<=20?2:5
    const width=Math.abs(y)+extent>=90?180:
      Math.ceil(deg*Math.asin(Math.sin(extent/deg)/Math.cos(y/deg)))
    const top=Math.min(90,y+extent),bottom=Math.max(-90,y-extent)
    for(let i=bottom;i<=top;i++)if(i%space===0&&Math.abs(i)<90){
      const points=[]
      for(let j=x-width;j<=x+width;j+=.5)points.push(fixedPoint(i,j,r))
      grid.push(points)
    }
    for(let i=x-width;i<x+width;i++)if(i%space===0){
      const points=[]
      for(let j=bottom;j<=top;j+=.5)points.push(fixedPoint(j,i,r))
      grid.push(points)
    }
    key=id
  }
  function draw(ctx:CanvasRenderingContext2D,project:Project,r:number,lat:number,lon:number,angle:number){
    count=0
    // Pull the local overlay away as the view opens to the whole disc.
    const alpha=Math.min(1,(27-angle*deg)/7)
    if(alpha<=0||!decode)return
    try{lines(lat,lon,r,angle)}
    catch{state='failed';decode=undefined;return}
    ctx.save()
    ctx.globalAlpha=alpha
    const trace=(list:Line[],step:number)=>{
      ctx.beginPath()
      for(const line of list){
        let last:[number,number]|null=null
        for(let i=0;i<line.length;i++){
          const v=project(line[i])
          if(!v){last=null;continue}
          if(!last)ctx.moveTo(...v)
          else if(i===line.length-1||Math.abs(v[0]-last[0])+Math.abs(v[1]-last[1])>step){
            ctx.lineTo(...v)
            if(v[0]>=0&&v[1]>=0&&v[0]<=innerWidth&&v[1]<=innerHeight)count++
          }else continue
          last=v
        }
      }
    }
    const stroke=(colour:string,w:number)=>{
      ctx.lineWidth=w;ctx.strokeStyle=colour;ctx.stroke()
    }
    trace(grid,0)
    stroke('#05192a52',1.8)
    stroke('#b8dff741',.85)
    count=0
    trace(coast,.8)
    stroke('#06172aca',2.8)
    stroke('#aedaf1e6',1.12)
    ctx.restore()
  }
  return {draw,load,invalidate:()=>{count=0},state:()=>state,report:()=>({state,segments:count})}
}
