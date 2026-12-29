// The mixer already removes subsonic pressure. Some Opus encoders apply
// another DC blocker, which rotates bass phase without moving packet times.
// Identify it on this device before doing any compensation. A separate
// encoder and decoder are never connected to playback or the movie stream.
const rate=48000
const coeff=6.3/rate
const zero=3, pole=.5

export function compensate(){
  // A bounded, leaky integrator. In cascade with a 3 Hz first-order
  // high-pass, this leaves a 0.5 Hz corner. Carry state across chunks.
  const memory=[0,0]
  return (input:Int16Array)=>{
    const out=new Float32Array(input.length)
    for(let i=0;i<input.length;i++){
      const c=i&1,x=input[i]/32768
      const add=Math.min(.05,1-x,Math.max(-.05,-1-x,memory[c]))
      out[i]=x+add
      memory[c]=(1-coeff*pole)*add+coeff*(zero-pole)*x
    }
    return out
  }
}

export async function measureCorner(config:AudioEncoderConfig,corrected=false){
  if(config.numberOfChannels!==2||config.sampleRate!==rate||!globalThis.AudioDecoder)return []
  const hz=[34,58],length=38400,window=24000,settle=9600
  const wave=new Int16Array(2*length)
  for(let c=0;c<2;c++)for(let i=0;i<length;i++)
    wave[2*i+c]=Math.round(4800*Math.sin(2*Math.PI*hz[c]*i/rate))
  const received=hz.map(()=>new Float32Array(length+3840))
  let written=0,encoded=0,skip=-1,failed=false
  const error=()=>{failed=true}
  const decoder=new AudioDecoder({error,output:frame=>{
    try{
      for(let c=0;c<2;c++)
        frame.copyTo(received[c].subarray(written),{planeIndex:c,format:'f32-planar'})
      written+=frame.numberOfFrames
    }catch{failed=true}finally{frame.close()}
  }})
  const encoder=new AudioEncoder({error,output:(packet,metadata)=>{
    try{
      if(failed)return
      if(skip<0){
        const decoderConfig=metadata?.decoderConfig,bytes=decoderConfig?.description
        if(!decoderConfig||!bytes){failed=true;return}
        const header=ArrayBuffer.isView(bytes)?new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength):new DataView(bytes)
        skip=header.getUint16(10,true)
        decoder.configure(decoderConfig)
      }
      encoded+=Math.round((packet.duration??0)*rate/1e6)
      decoder.decode(packet)
    }catch{failed=true}
  }})
  try{
    encoder.configure(config)
    const data=new AudioData({timestamp:0,sampleRate:rate,numberOfFrames:length,numberOfChannels:2,
      format:corrected?'f32':'s16',data:corrected?compensate()(wave):wave})
    try{encoder.encode(data)}finally{data.close()}
    await encoder.flush()
    if(failed||skip<0)return []
    await decoder.flush()
    // A browser decoder may have applied the leading discard itself.
    const lead=written===encoded?skip:written===encoded-skip?0:-1
    if(failed||lead<0||written<lead+settle+window)return []
    return hz.map((f,c)=>{
      let re=0,im=0
      for(let i=settle;i<settle+window;i++){
        const angle=2*Math.PI*f*i/rate,v=received[c][lead+i]
        re+=v*Math.sin(angle)
        im+=v*Math.cos(angle)
      }
      return re>500?f*im/re:NaN
    })
  }catch{return []}
  finally{
    if(encoder.state!=='closed')encoder.close()
    if(decoder.state!=='closed')decoder.close()
  }
}

export async function movieFilter(config:AudioEncoderConfig){
  const corner=await measureCorner(config).catch(()=>[])
  return corner.length===2&&corner.every(f=>Math.abs(f-zero)<.6)?compensate():undefined
}
