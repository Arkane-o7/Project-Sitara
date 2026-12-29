// VP8 decoders can assume BT.601 studio range irrespective of the WebM
// colour fields. Produce the actual 8-bit planes using BT.601-7, retaining
// the display primaries and sRGB transfer of the source canvas.
export function i420(w:number,h:number){
  const area=w*h
  const pixels=new Uint8Array(area*3/2)
  const surface=new OffscreenCanvas(w,h)
  const context=surface.getContext('2d',{willReadFrequently:true,alpha:false})
  if(!context)throw Error('No image reader for movie encoding.')
  return (picture:ImageBitmap,timestamp:number,duration:number)=>{
    context.drawImage(picture,0,0)
    const rgb=context.getImageData(0,0,w,h).data
    let uv=area
    for(let y=0;y<h;y+=2)for(let x=0;x<w;x+=2){
      let cr=0,cb=0
      for(let j=0;j<4;j++){
        const index=(y+(j>>1))*w+x+(j&1),i=index*4
        const r=rgb[i],g=rgb[i+1],b=rgb[i+2]
        const l=.299*r+.587*g+.114*b
        pixels[index]=Math.round(16+(219/255)*l)
        cb+=b-l
        cr+=r-l
      }
      pixels[uv]=Math.round(128+cb*(224/(4*255*1.772)))
      pixels[uv+area/4]=Math.round(128+cr*(224/(4*255*1.402)))
      uv++
    }
    return new VideoFrame(pixels,{timestamp,duration,format:'I420',codedWidth:w,codedHeight:h,
      colorSpace:{matrix:'smpte170m',primaries:'bt709',transfer:'iec61966-2-1',fullRange:false}})
  }
}
