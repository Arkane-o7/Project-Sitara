import {clock,tag} from './elements'
import type {Reading,Simulator} from './vehicle'

type Quantity={title:string,unit:string,precision:number,sample:(s:Reading)=>number}
function plot(root:HTMLElement,points:Reading[],radius:number){
  const attributes:Record<string,Quantity>={
    altitude:{title:'Altitude',unit:'km',precision:2,sample:s=>(Math.hypot(s[1],s[2],s[3])-radius)*.001},
    pitch:{title:'Pitch and aim',unit:'°',precision:1,sample:s=>s[5]},
    speed:{title:'Surface speed',unit:'m/s',precision:0,sample:s=>s[4]},
    pressure:{title:'Dynamic pressure',unit:'kPa',precision:2,sample:s=>s[8]*.001},
    load:{title:'Load',unit:'g',precision:2,sample:s=>s[7]},
    mass:{title:'Wet mass',unit:'t',precision:2,sample:s=>s[9]*.001}
  }
  const top=tag('div','','plotTitle')
  const choice=tag('select')
  choice.id='traceSeries'
  choice.setAttribute('aria-label','Ascent measurement')
  for(const [key,item] of Object.entries(attributes))choice.add(new Option(item.title,key))
  const stage=tag('span')
  top.append(choice,stage)
  const plot=tag('canvas')
  plot.setAttribute('aria-hidden','true')
  plot.width=864
  plot.height=272
  const c=plot.getContext('2d')
  const cursor=tag('input')
  cursor.type='range'
  cursor.id='traceTime'
  cursor.min='0'
  cursor.max=String(points.length-1)
  cursor.value=cursor.max
  cursor.setAttribute('aria-label','Flight sample')
  const result=tag('output')
  result.id='traceReadout'
  const end=points[points.length-1][0]
  const split=tag('button','Next separation')
  split.id='traceSplit'
  const events=points.flatMap((s,i)=>i&&(s[10]!==points[i-1][10]||s[11]!==points[i-1][11])?[i]:[])
  split.hidden=!events.length
  const bottom=tag('div','','plotTitle')
  bottom.append(tag('small','Ignition – '+clock(end*.05)),split)
  const key=tag('small','','traceKey')
  root.append(top,plot,cursor,result,bottom,key)
  const x=(s:Reading)=>8+416*s[0]/Math.max(end,1)
  function update(){
    const at=points[cursor.valueAsNumber]
    const pitch=choice.value==='pitch'
    key.textContent=pitch?'Blue nose · Dashed orange aim':''
    if(events.length)key.textContent+=(pitch?' · ':'')+'Vertical lines mark separation'
    const {unit,precision,sample}=attributes[choice.value]
    const pretty=(n:number)=>n.toFixed(precision)+(unit==='°'?'':' ')+unit
    const label='T+'+clock(at[0]*.05)+(at[0]%20?'.'+String((at[0]%20)*5).padStart(2,'0'):'')
    stage.textContent='Stage '+(at[10]+1)+(at[11]?' + '+at[11]+' solids':'')
    result.textContent=label+'  ·  '+(pitch?'Nose ':'')+pretty(sample(at))+(pitch?'  ·  Aim '+pretty(at[6]):'')
    cursor.setAttribute('aria-valuetext',result.textContent+', '+stage.textContent)
    if(!c)return
    const values=points.map(sample)
    const low=pitch?-90:Math.min(0,...values)
    const high=pitch?90:Math.max(.01,...values)
    const y=(n:number)=>119-100*(n-low)/(high-low)
    c.setTransform(2,0,0,2,0,0)
    c.clearRect(0,0,432,136)
    function line(a:number,b:number,d:number,e:number,col:string){
      if(!c)return
      c.beginPath()
      c.moveTo(a,b);c.lineTo(d,e)
      c.lineWidth=1
      c.strokeStyle=col
      c.stroke()
    }
    for(const h of [19,44,69,94,119])line(8,h,424,h,'#b3cfe133')
    c.font='12px system-ui'
    c.fillStyle='#c1d0df'
    c.fillText(pretty(high),8,13)
    c.fillText(pretty(low),8,133)
    c.setLineDash([3,3])
    for(const i of events)line(x(points[i]),17,x(points[i]),121,'#c5e4ff90')
    c.setLineDash([])
    function trace(v:(s:Reading)=>number,col:string){
      if(!c)return
      c.beginPath()
      for(const sample of points)c.lineTo(x(sample),y(v(sample)))
      c.strokeStyle=col
      c.lineWidth=2
      c.stroke()
    }
    trace(sample,'#83ddff')
    if(pitch){
      c.setLineDash([6,5])
      trace(p=>p[6],'#ffb05f')
      c.setLineDash([])
    }
    line(x(at),16,x(at),121,'#ffffffcf')
    c.beginPath()
    c.arc(x(at),y(sample(at)),4,0,Math.PI*2)
    c.fillStyle='#fff'
    c.fill()
  }
  cursor.oninput=choice.onchange=update
  split.onclick=()=>{
    cursor.valueAsNumber=events.find(i=>i>cursor.valueAsNumber)??events[0]
    update()
  }
  update()
}

// Read-only. A late result can never replace a subsequent launch or panel.
export function ascentLog(sim:Simulator){
  const details=tag('details')
  details.id='ascentLog'
  const box=tag('div')
  details.append(tag('summary','Review ascent'),box)
  let pending=false
  details.ontoggle=()=>{
    if(!details.open||pending)return
    pending=true
    box.textContent='Reading flight samples…'
    void sim.request('trace').then(reply=>{
      if(!details.isConnected)return
      if(!reply.trace?.length)throw Error('Flight samples unavailable')
      box.replaceChildren()
      plot(box,reply.trace,reply.state.radius)
      details.scrollIntoView({block:'nearest'})
    }).catch(()=>{box.textContent='Could not read ascent samples. Your flight is unchanged.';pending=false})
  }
  return details
}
