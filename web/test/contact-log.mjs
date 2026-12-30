// Independent great-circle distance. Compare the displayed result with
// the recorded first hit, not the boat or the latest capsule position.
import assert from 'node:assert/strict'

function range(s,lat,lon){
  const h=s.sea.strike,r=Math.PI/180
  const dx=r*(lon-h.longitude),dy=r*(lat-h.latitude)
  const q=Math.sin(dy*.5)**2+Math.cos(r*lat)*Math.cos(r*h.latitude)*Math.sin(dx*.5)**2
  return s.radius*2*Math.asin(Math.sqrt(q))
}

export function miss(s){
  const w=s.home.window
  return range(s,w.targetLat,w.targetLon)
}

export async function checkContact(page,s){
  const plan=s.home.plan,aim=plan.nominalLanding
  const delta=s.sea.strike.world-Number(plan.at)/20-aim.afterBurn
  const km=value=>(value/1000).toFixed(3)+' km'
  const entries=await page.locator('#body .readout div').evaluateAll(rows=>rows.map(row=>{
    for(const node of row.children){
      if(node.scrollWidth>node.clientWidth+1)throw Error('Clipped '+node.textContent)
    }
    return [row.querySelector('dt').innerText,row.querySelector('dd').innerText]
  }))
  const readings=Object.fromEntries(entries.map(([k,v])=>[k.toLowerCase(),v]))
  const time=Math.abs(delta).toFixed(2)
  assert.equal(readings['from zone centre'],km(miss(s)))
  assert.equal(readings['from burn forecast'],km(range(s,aim.latitude,aim.longitude)))
  assert.equal(readings['arrival vs forecast'],time==='0.00'?'On time':time+' s '+(delta<0?'early':'late'))
  const {normal,world,latitude,longitude}=s.sea.strike
  assert.equal(readings['contact speed'],normal.toFixed(2)+' m/s')
  assert.equal(readings['contact latitude'],Math.abs(latitude).toFixed(4)+'° '+(latitude<0?'S':'N'))
  assert.equal(readings['contact longitude'],Math.abs(longitude).toFixed(4)+'° '+(longitude<0?'W':'E'))
  const t=Math.floor(world-Number(s.releaseTick)/20)
  assert.equal(readings['contact met'],[Math.floor(t/3600),Math.floor(t/60)%60,t%60].map(v=>('0'+v).slice(-2)).join(':'))
  assert(!('perigee' in readings||'apogee' in readings),'No orbital apsides at sea')
}
