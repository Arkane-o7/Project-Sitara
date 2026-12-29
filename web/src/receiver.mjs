import {speaker} from './speaker.mjs'

// Runs in AudioWorkletGlobalScope. No simulation step, asset decoding or
// external I/O on this thread. Diagnostic metering is opt-in, never a mic.
class Receiver extends AudioWorkletProcessor {
  constructor({processorOptions:options}) {
    super()
    this.voice=speaker(options.module)
    this.meter=options.meter
    this.start=-1
    this.first=-1
    this.frames=0
    this.peak=this.energy=this.width=0
    this.port.onmessage=({data:{params,seek}})=>{
      if(!this.voice.set(params,seek))throw Error('Invalid sound controls')
      if(seek||params[2]<0){this.start=this.first=-1}
      if(params[2]>=0 && this.start<0){
        this.start=currentFrame
        this.firstPose=params[2]
        this.largestGap=this.startDrift=0
        this.lastPose=currentFrame
      }
      if(this.meter&&this.start>=0&&this.first<0){
        this.largestGap=Math.max(this.largestGap,(currentFrame-this.lastPose)/sampleRate)
        this.startDrift=params[2]-this.firstPose-(currentFrame-this.start)/sampleRate
        this.lastPose=currentFrame
      }
    }
    this.port.postMessage({ready:true,rate:sampleRate})
  }
  process(inputs,outputs) {
    const [l,r]=outputs[0]
    const total=l.length
    for(let index=0;index<total;){
      const n=Math.min(1024,total-index)
      const buffer=this.voice.read(n,sampleRate)
      for(let j=0;j<n;j++,index++){
        const a=buffer[2*j],b=buffer[2*j+1]
        l[index]=a;r[index]=b
        if(this.meter){
          const m=Math.max(Math.abs(a),Math.abs(b))
          if(m>1e-6 && this.start>=0 && this.first<0)this.first=currentFrame+index
          this.peak=Math.max(this.peak,m)
          this.energy+=a*a+b*b
          this.width=Math.max(this.width,Math.abs(a-b))
        }
      }
    }
    if(this.meter && (this.frames+=total)>=sampleRate/16) {
      this.port.postMessage({meter:{peak:this.peak,width:this.width,
        rms:Math.sqrt(this.energy*.5/this.frames),frame:currentFrame,start:this.start,first:this.first,
        firstPose:this.firstPose,largestGap:this.largestGap,drift:this.startDrift}})
      this.frames=0
      this.peak=this.energy=this.width=0
    }
    return true
  }
}
registerProcessor('sitara-receiver',Receiver)
