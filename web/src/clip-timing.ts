// Bounded state for a browser recording. All timestamps are in ms.
// Check the packets that actually arrived before offering another take.
class Track{
  first=Infinity
  end=0
  gap=0
  add(start:number,span:number){
    if(this.end)this.gap=Math.max(this.gap,start-this.end)
    this.first=Math.min(this.first,start)
    this.end=Math.max(this.end,start+span)
  }
}

const seconds=(ms:number)=>(ms/1000).toFixed(2)+' s'

export class ClipTiming{
  private picture=new Track()
  private audio=new Track()
  note(video:boolean,start:number,span:number){
    const track=video?this.picture:this.audio
    track.add(start,span)
  }
  warning(sound:boolean,wall?:number){
    const v=this.picture,a=this.audio
    if(!v.end)return 'No picture in this clip.'
    if(sound&&!a.end)return 'No audio packets in this clip.'
    if(v.first>150)return 'Picture starts '+seconds(v.first)+' into the clip.'
    if(sound&&a.first>150)return 'Audio starts '+seconds(a.first)+' into the clip.'
    if(v.gap>250)return 'Picture gap of '+seconds(v.gap)+'.'
    if(sound&&a.gap>150)return 'Audio gap of '+seconds(a.gap)+'.'
    if(sound&&a.end-v.end>150)return 'Picture ends '+seconds(a.end-v.end)+' early.'
    if(sound&&v.end-a.end>150)return 'Audio ends '+seconds(v.end-a.end)+' early.'
    if(wall!==undefined&&wall-Math.max(v.end,a.end)>250)return 'Clip is '+seconds(wall-Math.max(v.end,a.end))+' short.'
    return ''
  }
}
