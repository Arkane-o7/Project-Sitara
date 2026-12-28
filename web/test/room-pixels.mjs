// Sample a composited screenshot, not the backing store. Late canvas resizes
// can discard a correct draw while leaving the controls and probe intact.
import assert from 'node:assert/strict'

export async function checkRoomPixels(page,path){
  const image=await page.screenshot({path,scale:'css'})
  const colors=await page.evaluate(async png=>{
    const img=new Image()
    img.src='data:image/png;base64,'+png
    await img.decode()
    const box=document.querySelector('#controlHall canvas').getBoundingClientRect()
    const canvas=document.createElement('canvas')
    canvas.width=64
    canvas.height=28
    const ctx=canvas.getContext('2d')
    ctx.drawImage(img,box.x+.15*box.width,box.y+.27*box.height,.7*box.width,.42*box.height,0,0,64,28)
    const p=ctx.getImageData(0,0,64,28).data
    const swatches=new Set()
    for(let i=0;i<p.length;i+=4)swatches.add((p[i]>>4)*256+(p[i+1]>>4)*16+(p[i+2]>>4))
    return swatches.size
  },image.toString('base64'))
  assert.ok(colors>=16,path+' blank room or missing display detail ('+colors+' colors)')
  return colors
}
