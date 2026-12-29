import * as T from 'three/webgpu'

// Contact under the four retainers, seal lip and grab bar of the illustrated
// access covers in blender/cabin.py. Keep the texture on the moving panel.
// Dimensions describe the game model, not a measured flight article.
export function cover(m:T.MeshStandardMaterial,g:T.BufferGeometry,outer:boolean,low:boolean){
  g.computeBoundingBox()
  const bounds=g.boundingBox!
  const width=bounds.max.x-bounds.min.x,height=bounds.max.y-bounds.min.y
  const centre=.5*(bounds.max.y+bounds.min.y)
  const scale=outer?1.31:1
  const period=g.userData.tilePeriod
  if(!period||Math.abs(width-(.82*scale+.074))>.002)return m
  const canvas=document.createElement('canvas')
  const size=low?256:512,span=1.28
  canvas.width=canvas.height=size
  const ctx=canvas.getContext('2d')!
  ctx.fillStyle='#fafbf9';ctx.fillRect(0,0,size,size)
  ctx.translate(size/2,size/2)
  ctx.scale(size/span,-size/span)
  function socket(x:number,y:number,r:number){
    const fill=ctx.createRadialGradient(x,y,r*.26,x,y,r)
    fill.addColorStop(0,'#939697')
    fill.addColorStop(.24,'#c3c6c7')
    fill.addColorStop(.52,'#e6e7e8')
    fill.addColorStop(1,'rgba(250,251,249,0)')
    ctx.fillStyle=fill
    ctx.fillRect(x-r,y-r,r*2,r*2)
  }
  for(const side of [-1,1]){
    for(const dy of [-.153,.153])socket(side*.346*scale,(dy-.014)*.70*scale,.064)
    if(outer)socket(side*.115,0,.052)
  }
  const a=width*.5,b=(.744*scale+.074)*.5,h=height*.5,r=.113*scale
  ctx.beginPath()
  ctx.moveTo(a-r,-h)
  ctx.arc(a-r,-h+r,r,-Math.PI/2,0)
  ctx.arc(b-r,h-r,r,0,Math.PI/2)
  ctx.arc(-b+r,h-r,r,Math.PI/2,Math.PI)
  ctx.arc(-a+r,-h+r,r,Math.PI,Math.PI*1.5)
  ctx.closePath()
  for(const [spread,alpha] of [[.048,.055],[.025,.12],[.009,.27]]){
    ctx.lineWidth=spread;ctx.strokeStyle='rgba(26,29,32,'+alpha+')';ctx.stroke()
  }
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.repeat.setScalar(period/span)
  map.offset.set(.5,.5-centre/span)
  map.anisotropy=low?1:4
  const panel=m.clone()
  panel.map=map
  return panel
}
