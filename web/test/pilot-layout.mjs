// Keep mission feedback readable and all visible pilot actions within reach.
import assert from 'node:assert/strict'
export async function checkLayout(page,name){
  const issues=await page.evaluate(()=>{
    const find=s=>document.querySelector(s)
    const issues=[]
    const visible=['#menu','#showSystems','#showRadio','#captureOpen','#recordStop','#phase','#met','#rate','#pause',
      '#launchReadings','#instruments.flightLens','#caption','#cue','#procedure','#orbit #serviceBurn','#mapNumbers','#orbitPanel','#coastPane','#arcPlot','#passes','#mapNav','#acceptance','#camera','#log','#inspect','#missionControl','#rateNote']
      .map(find).filter(el=>el?.offsetHeight&&el.offsetWidth)
    for(const [i,el] of visible.entries()){
      const r=el.getBoundingClientRect()
      if(r.x<-.01||r.right>innerWidth+.01||r.y<-.01||r.bottom>innerHeight+.01)issues.push(el.id+' out of bounds')
      for(const other of visible.slice(i+1)){
        const b=other.getBoundingClientRect()
        const x=Math.min(r.right,b.right)-Math.max(r.x,b.x),y=Math.min(r.bottom,b.bottom)-Math.max(r.y,b.y)
        if(x>.5&&y>.5)issues.push(el.id+' overlaps '+other.id+' by '+Math.round(x)+'×'+Math.round(y))
      }
    }
    for(const node of document.querySelectorAll('#procedure button,#orbitPanel button,#coastPane button,#mapPlan,#mapCoast,#orbit #serviceBurn button,#launchReadings button,#showRadio')){
      const b=node.getBoundingClientRect()
      if(b.width<1||b.height<1)continue
      const id=node.id||node.dataset.axis
      if(b.width<43.99||b.height<43.99)issues.push(id+' target '+b.width+'×'+b.height)
      if(!node.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)))issues.push(id+' obstructed')
    }
    return issues
  })
  assert.deepEqual(issues,[],name+' '+issues.join(', '))
}
