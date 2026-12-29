import {i420} from './color'
import {handle} from './handle'
import {write,type Sink} from './zip'
import {units,webm,type Block} from './webm'
import type {Delivery,MovieRequest} from './movie'
import {sampleRate} from './cadence'
import {movieFilter} from './opus'

let cancelled=false
const progress=(progress:string,portion:number)=>self.postMessage({progress,portion})
const ns=(samples:number)=>Math.round(samples*1e9/sampleRate)
const framesPerPacket=960
const defer=()=>new Promise<void>(resolve=>setTimeout(resolve,0))

// Encode continuously, with exactly one flush. The entire compressed
// soundtrack stays in a temporary file, accessible one packet at a time.
async function sound({master,mix,audio}:MovieRequest,spool:Sink){
  let error:Error|undefined,header:Uint8Array|undefined,offset=0
  const locations:number[]=[0]
  const filter=await movieFilter(audio)
  const encoder=new AudioEncoder({
    error:e=>{error=e},
    output:(packet,metadata)=>{
      if(error)return
      try{
        const description=metadata?.decoderConfig?.description
        if(!header&&description){
          header=ArrayBuffer.isView(description)?
            new Uint8Array(description.buffer,description.byteOffset,description.byteLength).slice():new Uint8Array(description).slice()
        }
        // The API uses integral microseconds. Some implementations truncate
        // the rational time by 1 µs. Require exact 48 kHz sample boundaries.
        const start=Math.round(packet.timestamp*sampleRate/1e6)
        if(start!==(locations.length-1)*framesPerPacket||packet.duration!==20000)
          throw Error('Unexpected Opus cadence at sample '+start+'.')
        const bytes=new Uint8Array(packet.byteLength)
        packet.copyTo(bytes)
        offset=write(spool,bytes,offset)
        locations.push(offset)
      }catch(e){error=e as Error}
    }
  })
  const {samples,dataOffset}=master
  try{
    encoder.configure(audio)
    for(let i=0;i<samples;i+=framesPerPacket*10){
      if(cancelled)return
      const numberOfFrames=Math.min(samples-i,framesPerPacket*10)
      const from=dataOffset+4*i
      const bytes=await mix.slice(from,from+4*numberOfFrames).arrayBuffer()
      if(bytes.byteLength!==4*numberOfFrames)throw Error('Short mix file.')
      const data=new AudioData({format:filter?'f32':'s16',sampleRate,numberOfChannels:2,numberOfFrames,
        timestamp:Math.round(i*1e6/sampleRate),data:filter?filter(new Int16Array(bytes)):bytes})
      try{encoder.encode(data)}finally{data.close()}
      while(encoder.encodeQueueSize>2&&!error&&!cancelled)await defer()
      if(error)throw error
      progress('Encoding sound',.1*(i+numberOfFrames)/samples)
    }
    await encoder.flush()
    if(error)throw error
  }finally{if(encoder.state!=='closed')encoder.close()}
  if(!header||header.length<19||new TextDecoder().decode(header.subarray(0,8))!=='OpusHead'||header[9]!==2)
    throw Error('Missing stereo Opus timing header.')
  const preSkip=header[10]+header[11]*256
  const packets=locations.length-1
  const discard=packets*framesPerPacket-preSkip-samples
  if(discard<0||discard>=framesPerPacket*2)throw Error('The encoded audio does not cover the film.')
  let next=0
  function through(stop:number,blocks:Block[]){
    while(next<packets&&next*units/50<stop){
      const i=next++,start=locations[i]
      const data=new Uint8Array(locations[i+1]-start)
      if(spool.read(data,{at:start})!==data.length)throw Error('Missing Opus packet.')
      blocks.push({audio:true,key:true,time:i*units/50,data,discard:i+1===packets?ns(discard):0})
    }
  }
  return {header,delay:ns(preSkip),through}
}

// Pull one picture at a time. An archived render supplies a PNG slice.
// For a direct render the editor owns the canvas and transfers a single
// bitmap only after the preceding encode has accepted its input.
let waiting:((frame?:Delivery)=>void)|undefined
async function read(request:MovieRequest,index:number){
  if('frames' in request){
    const {pictures,frames}=request
    const at=pictures[index*3],end=at+pictures[index*3+1]
    const image=await createImageBitmap(frames.slice(at,end,'image/png'),{colorSpaceConversion:'none'})
    return {image,index,shot:pictures[index*3+2]}
  }
  return new Promise<Delivery|undefined>(resolve=>{
    waiting=resolve
    self.postMessage({need:index})
  })
}

async function movie(request:MovieRequest,spool:Sink,destination:Sink){
  const {video,n,d}=request
  const audio=await sound(request,spool)
  if(!audio||cancelled)return
  const count='count' in request?request.count:request.pictures.length/3
  let writer:ReturnType<typeof webm>|undefined
  const time=(i:number,base=units)=>Math.round(i*d*base/n)
  let error:Error|undefined,encoded=0
  const group:Block[]=[]
  const convert=video.codec==='vp8'?i420(video.width,video.height):undefined
  const encoder=new VideoEncoder({
    error:e=>{error=e},
    output:(chunk,metadata)=>{
      if(error)return
      try{
        writer??=webm(destination,video.codec,video.width,video.height,n/d,count*d/n,audio.header,
          audio.delay,metadata?.decoderConfig?.colorSpace)
        if(chunk.timestamp!==time(encoded,1e6))throw Error('The encoder skipped or reordered a picture.')
        const data=new Uint8Array(chunk.byteLength)
        chunk.copyTo(data)
        group.push({audio:false,key:chunk.type==='key',time:time(encoded),data})
        encoded++
      }catch(e){error=e as Error}
    }
  })
  try{
    encoder.configure(video)
    let start=0,lastShot:number|undefined
    const cluster=async(end:number)=>{
      await encoder.flush()
      if(error)throw error
      if(!writer||encoded!==end)throw Error('Incomplete video cluster.')
      audio.through(end===count?Infinity:time(end),group)
      writer.cluster(group)
      group.length=0
      start=end
    }
    for(let i=0;i<count;i++){
      if(cancelled)return
      const delivery=await read(request,i)
      if(!delivery)return
      const {image,shot}=delivery
      try{
        if(cancelled)return
        if(delivery.index!==i)throw Error('Received an out-of-order picture.')
        if(i>start&&(i-start>=Math.ceil(n/d)||shot!==lastShot))await cluster(i)
        if(cancelled)return
        lastShot=shot
        if(image.width!==video.width||image.height!==video.height)throw Error('Incorrect picture dimensions.')
        const timestamp=time(i,1e6)
        const duration=time(i+1,1e6)-timestamp
        const frame=convert?convert(image,timestamp,duration):new VideoFrame(image,{timestamp,duration})
        try{encoder.encode(frame,{keyFrame:i===start})}finally{frame.close()}
      }finally{image.close()}
      while(encoder.encodeQueueSize>2&&!error&&!cancelled)await defer()
      if(error)throw error
      const next=i+1
      if(next===count)await cluster(next)
      const phase='frames' in request?'Encoding picture ':'Rendering movie '
      progress(phase+next+' / '+count,.1+.9*next/count)
    }
    if(!writer)throw Error('No encoded pictures.')
    return writer.finish()
  }finally{if(encoder.state!=='closed')encoder.close()}
}

async function run(request:MovieRequest){
  const {folder}=request
  const spool=await handle(folder,'packets.tmp')
  try{
    const target=await handle(folder,'movie.webm')
    let bytes:number|undefined
    try{
      bytes=await movie(request,spool,target)
      return bytes
    }finally{
      target.close()
      // There is no resumable prefix for a streamed movie. Only touch
      // the private target after this worker acquired exclusive access.
      if(!bytes&&'count' in request)await folder.removeEntry('movie.webm')
    }
  }finally{
    spool.close()
    await folder.removeEntry('packets.tmp')
  }
}

self.onmessage=async({data}:MessageEvent<MovieRequest|Delivery|{stop:true}>)=>{
  if('stop' in data){cancelled=true;waiting?.();waiting=undefined;return}
  if('image' in data){
    if(waiting&&!cancelled)waiting(data)
    else data.image.close()
    waiting=undefined
    return
  }
  try{self.postMessage({bytes:await run(data)})}
  catch(e){self.postMessage({error:e instanceof Error?e.message:String(e)})}
}
