import type {FlightEvent} from '../../pilot'
import {program} from '../reel'
import {shutterAngles,type Project} from '../project'
import type {Exposure} from './shutter'

export const sizes=['960x540','1280x720','1920x1080','2560x1440','3840x2160']
export const cadences=['20/1','24000/1001','24/1','25/1','30000/1001','30/1','50/1','60/1']
export type Range={start:number;end:number}
export type Picture={index:number;pts:[number,number];tick:number;camera:number;shot:number;clip?:number;source:[number,number];blend:number;exposure?:Exposure}
export type Print=Picture & {crc:number;bytes:number}
export type Job=Range & {project:Project;reel?:boolean;backend:string;quality:string;format:'frames'|'audio'|'movie'|'video'}
export const fileName=(i:number)=>'frames/'+String(i).padStart(6,'0')+'.png'
export const sampleRate=48000
export const stemNames=['mix','engines','vent','structure','breathing','radio','ambience'] as const

export function cadence({project,start,end,reel}:Job){
  const {frame}=project
  const [n,d]=frame.fps
  if(!Number.isInteger(start)||start<0||!Number.isInteger(end)||end>project.source.end||end<=start)
    throw Error('Set the out tick after the in tick, within the recording.')
  if(!sizes.includes(frame.width+'x'+frame.height)||!cadences.includes(n+'/'+d))
    throw Error('Choose a supported resolution and frame rate.')
  if(frame.shutter!==undefined&&!shutterAngles.includes(frame.shutter))
    throw Error('Choose a supported shutter angle.')
  const clock=program(project,reel?project.reel??[]:[{name:'Range',start,end}])
  const {duration,spans,time}=clock
  if(reel&&spans.some(s=>(s.stop-s.offset)*n/d<1-1e-7))
    throw Error('Each clip needs at least one frame at this rate. Extend a short clip or increase the frame rate.')
  const count=Math.ceil(duration*n/d-1e-7)
  if(count<1||count>100000)throw Error('Render 1 to 100,000 frames at a time. Split a longer film at a cut.')
  const sample=(i:number)=>Math.round(i*d*sampleRate/n)
  const pts=(index:number):[number,number]=>[index*d,n]
  const samples=sample(count)
  const ledger=(events:FlightEvent[])=>spans.flatMap(s=>events.filter(e=>+e.tick>=s.start&&+e.tick<s.end)
    .map(e=>{
      const seconds=time(+e.tick,s)
      return {...e,...(reel?{clip:s.index}:{}),seconds,sample:Math.round(seconds*sampleRate)}
    }))
  return {...clock,count,seconds:count*d/n,n,d,sample,samples,pts,ledger}
}

export const videoRate=(width:number,height:number,fps:number)=>
  Math.max(2000000,Math.min(80000000,Math.round(width*height*fps*.23)))

// Raw RGBA, PNG row filters and generous DEFLATE overhead. Include the
// temporary archive, a downloaded copy, index, project and a working margin.
export function forecast(job:Job){
  const {count,seconds,samples,ticks,n,d}=cadence(job)
  const {width,height}=job.project.frame
  const images=count*(Math.ceil((width*4+1)*height*1.02)+65536)
  const documents=JSON.stringify(job.project).length*3+count*(job.project.frame.shutter?2048:1024)+2**20
  const reserve=64*2**20
  const stems=stemNames.length*(4*samples+44)
  if(job.format!=='frames'&&samples*4+44>=0xffffffff)throw Error('Render a shorter WAV range.')
  // Also reserve compressed sound scratch and a high motion budget for
  // WebM. This is a forecast. Keep handling capacity changes at write time.
  const clip=Math.ceil(seconds*(2*80000000/8+3*192000/8))+2**20
  if(job.format==='video'){
    // Only the mix, Opus spool and final file are written. Budget four
    // times the selected target (at least 16 Mb/s) for busy shots, plus
    // two copies of the container. No transient or persistent PNGs.
    const peakRate=Math.min(160000000,Math.max(16000000,4*videoRate(width,height,n/d)))
    const encoded=Math.ceil(seconds*(peakRate+3*192000)/8)+2**20
    const bytes=reserve+4*samples+44+documents+2*encoded
    return {count,seconds,ticks,bytes,reserve}
  }
  const content=job.format==='frames'?images:job.format==='audio'?stems:images+stems+clip+documents
  return {count,seconds,ticks,bytes:2*(content+documents)+reserve,reserve}
}
export const size=(bytes:number)=>bytes<1e9?Math.ceil(bytes/1e6)+' MB':(bytes/1e9).toFixed(2)+' GB'
