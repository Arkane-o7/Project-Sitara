import {mix} from './mix'
import {encodeMovie,type Codec} from './movie'
import {picturePlan,type Stage} from './render'
import type {Job} from './cadence'

// Build only the stereo master, then deliver pictures to the encoder on
// demand. The movie uses the same clock and cut IDs as the editable bundle.
export async function directMovie(job:Job,stage:Stage,folder:FileSystemDirectoryHandle,encoding:Codec,
  signal:AbortSignal,progress:(text:string,portion:number)=>void){
  const stopped=()=>signal.aborted
  const {prepare,clock,dispose}=picturePlan(job,stage,stopped)
  const scratch='mix-'+crypto.randomUUID()
  const temp=await folder.getDirectoryHandle(scratch,{create:true})
  try{
    const audio=await mix(job,stage,temp,stopped,(done,_checked,phase)=>{
      progress(phase+' · '+done+' / '+clock.ticks+' ticks',.1*done/clock.ticks)
    })
    if(!audio||stopped())return
    const source={folder,count:clock.count,mix:audio.result,master:audio.tracks[0]}
    return await encodeMovie(job,source,encoding,signal,
      (text,portion)=>progress(text,.1+.9*portion),async index=>{
        const {picture,draw}=await prepare(index)
        if(stopped())return
        await draw()
        if(stopped())return
        const image=await createImageBitmap(stage.canvas,{colorSpaceConversion:'none'})
        try{stage.requireDevice()}
        catch(e){image.close();throw e}
        return {index,shot:picture.shot,image}
      })
  }finally{
    try{dispose()}finally{await folder.removeEntry(scratch,{recursive:true})}
  }
}
