// Compare the player's photos at exactly the same simulated time, on
// both sides of the manual switch. The exposure and camera do not move.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {writeFile} from 'node:fs/promises'

export async function cutoffLight({out,tag,key,photo,step,width,height}) {
  const shots=[['earth',0,0],['space',-176,55],['throat',248,48]]
  const take=async phase=>{
    for(const [name,x,y] of shots)await photo(phase+'-'+name,x,y)
  }
  const powered=await step()
  assert.equal(powered.state.firing,8)
  assert.ok(powered.state.parts[3].flow>49)
  assert.equal(powered.state.tick,'17509')
  assert.ok(powered.plume.counts[4]>0)
  assert.equal(powered.plume.counts.reduce((a,b)=>a+b),powered.plume.counts[4])
  await take('on')
  await key('Enter')
  const cut=await step()
  assert.equal(cut.state.tick,'17509')
  assert.equal(cut.state.thrust,0)
  assert.equal(cut.state.firing,0)
  assert.equal(cut.state.parts[3].flow,0)
  for(const k of ['r','v','q','mass'])assert.deepEqual(cut.state[k],powered.state[k])
  assert.equal(cut.plume.counts.reduce((a,b)=>a+b),0)
  await take('off')
  const rgb=name=>execFileSync('magick',[out+'/'+tag+'-'+name+'.png','-depth','8','rgb:-'],
    {maxBuffer:4*width*height})
  const results={}
  for(const [name] of shots){
    const on=rgb('on-'+name),off=rgb('off-'+name)
    assert.equal(on.length,3*width*height)
    assert.equal(on.length,off.length)
    let dark=0,lit=0,hot=0,peak=0,dim=0,total=0
    for(let i=0;i<on.length;i+=3){
      const r=on[i]-off[i],g=on[i+1]-off[i+1],b=on[i+2]-off[i+2]
      const v=Math.max(r,g,b),low=Math.min(r,g,b)
      peak=Math.max(peak,v)
      dim=Math.min(dim,low)
      if(low< -3)dark++
      if(v>6)lit++
      if(v>165)hot++
      total+=Math.max(0,v)
    }
    results[name]={lit,dark,hot,peak,dim,total}
    console.log(tag,name,results[name])
  }
  const cards=powered.plume.counts[4]
  await writeFile(out+'/'+tag+'-light.json',JSON.stringify({results,cards,state:powered.state}))
  console.log(tag,'cards',cards)
  assert.ok(cards<=(tag==='gl'?22:36))
  for(const [name,m] of Object.entries(results)){
    assert.ok(m.lit>width*height*.000075,name+' light missing at the lip')
    assert.ok(m.hot<width*height*.00001,name+' overexposed')
    assert.ok(m.dark<width*height*.00001,name+' plume obscured the background')
  }
}
