import * as T from 'three/webgpu'

// A design table, intentionally outside the physical launch scene. The
// rings are spaced at two metres. The tripod lights stay in this room.
export function draftingRoom(low:boolean){
  const group=new T.Group()
  const gradient=document.createElement('canvas')
  gradient.width=768
  gradient.height=768
  const ctx=gradient.getContext('2d')!
  const light=ctx.createRadialGradient(395,365,10,395,388,468)
  light.addColorStop(0,'#355068')
  light.addColorStop(.42,'#203347')
  light.addColorStop(.86,'#0b1421')
  light.addColorStop(1,'#070d15')
  ctx.fillStyle=light
  ctx.fillRect(0,0,768,768)
  let seed=19
  const pixels=ctx.getImageData(0,0,768,768)
  for(let i=0;i<pixels.data.length;i+=4){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    const grain=(seed/4294967296-.5)*3
    for(let k=0;k<3;k++)pixels.data[i+k]+=grain
  }
  ctx.putImageData(pixels,0,0)
  const wall=new T.CanvasTexture(gradient)
  wall.colorSpace=T.SRGBColorSpace
  const markings=document.createElement('canvas')
  markings.width=markings.height=low?512:1536
  const pen=markings.getContext('2d')!
  pen.scale(markings.width/32,markings.height/32)
  pen.translate(16,16)
  const shade=pen.createRadialGradient(0,0,0,0,0,15.95)
  shade.addColorStop(0,'#070f1aff')
  shade.addColorStop(.24,'#121f2ecc')
  shade.addColorStop(.55,'#30445b99')
  shade.addColorStop(1,'#26384f00')
  pen.fillStyle=shade
  pen.fillRect(-16,-16,32,32)
  function ring(r:number,w:number,color:string){
    pen.lineWidth=w
    pen.strokeStyle=color
    pen.beginPath()
    pen.arc(0,0,r,0,Math.PI*2)
    pen.stroke()
  }
  ring(8,.057,'#a3b8c794')
  ring(8.32,.033,'#a9bbcc80')
  ring(10,.025,'#96bbd34c')
  ring(12,.032,'#96bbd331')
  ring(14,.03,'#96bbd31a')
  for(let i=0;i<120;i++){
    const major=i%10===0
    pen.fillStyle=major?'#f4ad65':'#8ca4b3aa'
    pen.fillRect(-.028,8.33,.056,major?.6:.19)
    pen.rotate(Math.PI/60)
  }
  const paint=new T.CanvasTexture(markings)
  paint.colorSpace=T.SRGBColorSpace
  paint.anisotropy=low?2:8
  const base=new T.Mesh(new T.PlaneGeometry(32,32),new T.MeshBasicMaterial({transparent:true,map:paint,depthWrite:false}))
  base.rotation.x=-Math.PI/2
  group.add(base)
  if(!low){
    const shadow=new T.Mesh(new T.PlaneGeometry(34,34),new T.ShadowMaterial({opacity:.46}))
    shadow.rotation.x=-Math.PI/2
    shadow.position.y=.012
    shadow.receiveShadow=true
    group.add(shadow)
  }
  const cool=new T.DirectionalLight(0x96d4ff,3.15)
  cool.position.set(-.4,1,-.8)
  const warm=new T.DirectionalLight(0xffc492,1.65)
  warm.position.set(1,.1,-.5)
  group.add(cool,warm)
  return {group,wall}
}
