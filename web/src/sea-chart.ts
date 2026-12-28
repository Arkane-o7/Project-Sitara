import {positionSource} from './recovery-watch'
import type {SearchPlot,SearchFix,SeaOffset} from './pilot'

const white='#e3eeff',blue='#62d6ff',amber='#ffbe63',ok='#72e8aa'
type Ink=(t:string,x:number,y:number,size:number,color?:string,right?:boolean,max?:number)=>void
type Rect=(x:number,y:number,w:number,h:number,color:string)=>void

export function seaChart(ctx:CanvasRenderingContext2D,rect:Rect,ink:Ink,chart:SearchPlot,best?:SearchFix|null){
  const {step,fix,target,boat,boatToFix}=chart,k=25/step
  const x=(v:SeaOffset)=>120+v.east*k,y=(v:SeaOffset)=>165-v.north*k
  const ring=(u:number,v:number,r:number,color:string,width=3)=>{
    ctx.beginPath();ctx.arc(u,v,r,0,Math.PI*2)
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()
  }
  const diamond=(u:number,v:number,r:number)=>{
    ctx.beginPath();ctx.moveTo(u-r,v)
    ctx.lineTo(u,v-r);ctx.lineTo(u+r,v);ctx.lineTo(u,v+r)
    ctx.closePath();ctx.lineWidth=3;ctx.strokeStyle=amber;ctx.stroke()
  }
  const ship=(u:number,v:number,r:number)=>{
    ctx.lineWidth=3;ctx.strokeStyle=white;ctx.strokeRect(u-r,v-r,2*r,2*r)
  }
  const cross=(u:number,v:number)=>{rect(u-6,v-2,12,4,tone);rect(u-2,v-6,4,12,tone)}
  const tone=chart.held||best?.source==='prediction'?amber:ok
  rect(0,0,384,45,'#14365d')
  ink('SEARCH  /  N UP',16,31,22)
  ink(positionSource(best,chart.held).toUpperCase(),369,30,18,tone,true,135)
  rect(8,53,224,224,'#0a2034')
  for(let i=-4;i<=4;i++){
    const c=i===0?'#5688a7':'#21415c'
    rect(119+i*25,55,2,220,c);rect(10,164+i*25,220,2,c)
  }
  // Only the uncertainty perimeter is to scale. The outline and cross
  // symbols nest when fixes coincide without moving any position.
  if(fix&&best)ring(x(fix),y(fix),best.uncertainty*k,tone,2)
  ship(120,165,15)
  if(target)diamond(x(target),y(target),18)
  if(boat)ring(x(boat),y(boat),10,blue,4)
  if(fix)cross(x(fix),y(fix))
  ink('GRID',248,73,17,blue)
  ink(step>=1000?step/1000+' km':step+' m',248,99,22,white,false,125)
  ship(256,123,7);ink('SHIP',276,130,19)
  cross(256,154);ink('FIX',276,161,19,tone)
  if(boat){ring(256,185,8,blue);ink('BOAT',276,192,19,blue)}
  if(target){diamond(256,215,9);ink('FIXED',276,222,19,amber)}
  if(boatToFix!=null){
    ink('BOAT TO FIX',246,247,17,blue,false,130)
    ink(boatToFix.toFixed(1)+' m',246,272,21,white,false,130)
  }
}
