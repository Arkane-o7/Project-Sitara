import assert from 'node:assert/strict'

// Observe draw calls to the one three-seat atlas on both texture tiers.
export async function observeStation(page){
  await page.addInitScript(()=>{
    const api=CanvasRenderingContext2D.prototype
    const text=api.fillText,fill=api.fillRect,move=api.translate
    const watch=c=>c.width===1536&&c.height===304||c.width===1152&&c.height===228
    api.fillRect=function(x,y,w,h){
      if(watch(this.canvas)&&w===1536&&h===304)window.bank={text:[],points:[]}
      return fill.call(this,x,y,w,h)
    }
    api.fillText=function(t,...a){
      if(watch(this.canvas))window.bank.text.push(String(t))
      return text.call(this,t,...a)
    }
    api.translate=function(x,y){
      if(watch(this.canvas))window.bank.points.push([x,y])
      return move.call(this,x,y)
    }
  })
}

export async function checkCaps(page,name){
  const missed=await page.locator('#bezel button:visible').evaluateAll(bs=>bs.flatMap(b=>{
    const {x,y,width:w,height:h}=b.getBoundingClientRect()
    return [4,h/2,h-4].every(v=>[5,w/2,w-5].every(u=>b.contains(document.elementFromPoint(x+u,y+v))))?[]:[b.dataset.order]
  }))
  assert.deepEqual(missed,[],name+' blocked '+missed.join('/'))
}
