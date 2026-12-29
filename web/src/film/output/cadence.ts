import type {FlightEvent} from '../../pilot'
import {timeMap} from '../time-map'
import {shutterAngles,type Project} from '../project'
import type {Exposure} from './shutter'

export const sizes=['960x540','1280x720','1920x1080','2560x1440','3840x2160']
export const cadences=['20/1','24000/1001','24/1','25/1','30000/1001','30/1','50/1','60/1']
export type Range={start:number;end:number}
export type Picture={index:number;pts:[number,number];tick:number;camera:number;shot:number;source:[number,number];blend:number;exposure?:Exposure}
export type Print=Picture & {crc:number;bytes:number}
export type Job=Range & {project:Project;backend:string;quality:string;format:'frames'|'audio'|'movie'}
export const fileName=(i:number)=>'frames/'+String(i).padStart(6,'0')+'.png'
export const sampleRate=48000
export const stemNames=['mix','engines','vent','structure','breathing','radio','ambience'] as const

export function cadence({project,start,end}:Job){
  const {frame}=project
  const [n,d]=frame.fps
  if(!Number.isInteger(start)||start<0||!Number.isInteger(end)||end>project.source.end||end<=start)
    throw Error('Set the out tick after the in tick, within the recording.')
  if(!sizes.includes(frame.width+'x'+frame.height)||!cadences.includes(n+'/'+d))
    throw Error('Choose a supported resolution and frame rate.')
  if(frame.shutter!==undefined&&!shutterAngles.includes(frame.shutter))
    throw Error('Choose a supported shutter angle.')
  const clock=timeMap(project),origin=clock.seconds(start)
  const duration=clock.seconds(end)-origin
  const count=Math.ceil(duration*n/d-1e-7)
  if(count<1||count>100000)throw Error('Render 1 to 100,000 frames at a time. Split a longer film at a cut.')
  const tick=(seconds:number)=>clock.source(origin+seconds)
  const time=(t:number)=>clock.seconds(t)-origin
  const sample=(i:number)=>Math.round(i*d*sampleRate/n)
  const pts=(index:number):[number,number]=>[index*d,n]
  const samples=sample(count)
  const ledger=(events:FlightEvent[])=>events.filter(e=>+e.tick>=start&&+e.tick<end)
    .map(e=>({...e,seconds:time(+e.tick),sample:Math.round(time(+e.tick)*sampleRate)}))
  return {count,duration,seconds:count*d/n,n,d,tick,time,sample,samples,pts,ledger}
}

// Raw RGBA, PNG row filters and generous DEFLATE overhead. Include the
// temporary archive, a downloaded copy, index, project and a working margin.
export function forecast(job:Job){
  const {count,seconds,samples}=cadence(job)
  const {width,height}=job.project.frame
  const images=count*(Math.ceil((width*4+1)*height*1.02)+65536)
  const documents=JSON.stringify(job.project).length*3+count*(job.project.frame.shutter?2048:1024)+2**20
  const reserve=64*2**20
  const stems=stemNames.length*(4*samples+44)
  if(job.format!=='frames'&&samples*4+44>=0xffffffff)throw Error('Render a shorter WAV range.')
  // Also reserve compressed sound scratch and a high motion budget for
  // WebM. This is a forecast. Keep handling capacity changes at write time.
  const clip=Math.ceil(seconds*(2*80000000/8+3*192000/8))+2**20
  const content=job.format==='frames'?images:job.format==='audio'?stems:images+stems+clip+documents
  return {count,seconds,bytes:2*(content+documents)+reserve,reserve}
}
export const size=(bytes:number)=>bytes<1e9?Math.ceil(bytes/1e6)+' MB':(bytes/1e9).toFixed(2)+' GB'
