// Optional local Chromium CPU sampling on this isolated test tab. Attribute
// a visible rAF gap to the active mission tick and its heaviest synchronous
// JavaScript stacks. Times include browser blocking and are not GPU queries.
import {writeFile} from 'node:fs/promises'

export async function sampleCosts(page){
  const client=await page.context().newCDPSession(page)
  await client.send('Profiler.enable')
  await client.send('Profiler.setSamplingInterval',{interval:4000})
  const start=await page.evaluate(()=>performance.now())
  await client.send('Profiler.start')
  await page.evaluate(()=>{
    const log=window.paintCosts=[]
    let then=performance.now(),prior='initial'
    function frame(){
      const now=performance.now()
      if(!window.paintCosts)return
      const r=JSON.parse(window.render_game_to_text())
      const next=r.presented+' '+r.film.mount
      if(now-then>=65||next!==prior)log.push([then,now,prior,next])
      prior=next
      then=now
      requestAnimationFrame(frame)
    }
    requestAnimationFrame(frame)
  })
  return async file=>{
    const {profile:p}=await client.send('Profiler.stop')
    await client.detach()
    const gaps=await page.evaluate(()=>{const log=window.paintCosts;delete window.paintCosts;return log})
    const nodes=new Map(p.nodes.map(n=>[n.id,n]))
    for(const n of nodes.values())for(const id of n.children??[])nodes.get(id).parent=n
    let stamp=start
    const samples=p.samples.map((id,i)=>{
      const dt=p.timeDeltas[i]/1000
      stamp+=dt
      return {id,stamp,dt}
    })
    function capture([a,b,from,to]){
      const cpu=new Map()
      for(const s of samples){
        const time=Math.min(b,s.stamp)-Math.max(a,s.stamp-s.dt)
        if(time<=0)continue
        let n=nodes.get(s.id)
        const path=[]
        while(n&&path.length<7){
          const f=n.callFrame
          const filename=f.url.split('/').at(-1).split('?')[0]
          path.push((f.functionName||filename)+':'+(f.lineNumber+1))
          n=n.parent
        }
        const k=path.join(' ← ')
        cpu.set(k,time+(cpu.get(k)??0))
      }
      const hot=[...cpu].sort((a,b)=>b[1]-a[1]).slice(0,8).map(([k,t])=>[Math.round(t),k])
      return {start:Math.round(a),ms:Math.round(b-a),from,to,hot}
    }
    const worst=gaps.sort((a,b)=>(b[1]-b[0])-(a[1]-a[0])).slice(0,32).map(capture)
    await writeFile(file,JSON.stringify(worst,null,2))
    for(const r of worst.slice(0,4))console.log(r.ms,r.from,'→',r.to,r.hot[0])
  }
}
