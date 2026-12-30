// Drive the native rehearsal, then measure the actual deformed GLBs using
// the same suit routine and vertex evaluation that the browser uses.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {spawnSync} from 'node:child_process'
import {readFile} from 'node:fs/promises'
import {createServer} from 'vite'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {Quaternion,Vector3} from 'three'

function crossing(n){
  const start=176596,advance=t=>'advance '+(start+t)+' 0'
  const cmd=(t,k,v,id=67)=>'cmd '+(start+t)+' '+k+' 1 1 '+id+' '+v
  const dir=n===3?3:4
  const lines=[...[1,2,3].map(i=>`cmd 0 ${i} 1 1 ${i} 0`),'cmd 0 4 1 4 9 100',advance(0),
    cmd(0,5,n,13),cmd(0,6,0),cmd(0,7,1)]
  const range=(a,b)=>{for(let t=a;t<=b;t++)lines.push(advance(t))}
  range(49,120)
  lines.push(cmd(120,8,dir))
  range(121,166)
  lines.push(cmd(166,9,5))
  range(167,180)
  lines.push(cmd(180,10,dir))
  range(181,455)
  const reply=spawnSync(process.env.PILOT??'../build/native/pilot',[],{
    input:lines.join('\n')+'\n',encoding:'utf8',maxBuffer:32*1024*1024})
  assert.equal(reply.status,0,reply.stderr)
  const rows=reply.stdout.trim().split('\n').map(s=>JSON.parse(s))
  assert.equal(rows.length,lines.length)
  rows.forEach((r,i)=>assert.equal(r.result,0,lines[i]+' '+r.message))
  return rows.slice(7).map(r=>r.state)
}
const v=(x,y,z)=>new Vector3(x,y,z)
const vector=([x,y,z])=>v(x,z,-y)
const quaternion=([w,x,y,z])=>new Quaternion(x,z,-y,w)
const rails=[-.68,0,.68]
const geometry=process.argv.includes('--geometry')
const report=geometry?console.error:console.log
function faces(meshes){
  let length=0
  return meshes.flatMap(o=>{
    const index=Array.from(o.geometry.index.array,i=>i+length)
    length+=o.geometry.getAttribute('position').count
    return index
  })
}
function glove(part){
  const meshes=[]
  part.traverse(o=>{
    if(!o.isMesh||(o.userData.surface??o.parent?.userData.surface)!=='glove')return
    if(/(pressure|wrist|gusset)$/.test(o.material.name))meshes.push(o)
  })
  assert.ok(meshes.length)
  return meshes
}
// Include both deformed coordinates and lighting normals. A reverse seek
// must restore exactly the same buffers, including the folded lap pose.
function fingerprint(meshes){
  const h=createHash('sha256')
  for(const m of meshes){
    for(const a of ['position','normal'])h.update(m.geometry.getAttribute(a).array)
    h.update(JSON.stringify(m.morphTargetInfluences))
  }
  return h.digest('hex')
}
function measure(meshes,actor){
  const base=vector(actor.r),q=quaternion(actor.q),p=v()
  let best=1,far=-1,through=-1,where
  const quadrants=new Set(),positions=geometry?[]:null
  for(const mesh of meshes){
    const count=mesh.geometry.getAttribute('position').count
    for(let i=0;i<count;i++){
      mesh.getVertexPosition(i,p)
      p.applyQuaternion(q).add(base)
      const dx=Math.min(...rails.map(x=>Math.abs(p.x-x)))
      const y=-p.z-.301,z=p.y-38.687
      if(positions)positions.push(p.x,-p.z,p.y)
      const radius=Math.hypot(y,z)
      const gap=Math.hypot(Math.max(dx-.264,0),Math.max(radius-.016,0))
      best=Math.min(best,gap)
      if(dx<.264){
        if(.016-radius>through){
          through=.016-radius
          where=[mesh.material.name,i,dx,y,z].map(x=>Number.isFinite(x)?+x.toFixed(5):x)
        }
        if(radius<.026)quadrants.add((y<0?2:0)+(z<0?1:0))
        far=Math.max(far,z)
      }
    }
  }
  if(positions)return {best,through,where,far,sectors:quadrants.size,points:Buffer.from(new Float32Array(positions).buffer).toString('base64')}
  return {best,through,where,far,sectors:quadrants.size}
}
const vite=await createServer({configFile:false,cacheDir:'node_modules/.vite-film-tests',
  optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,watch:null,hmr:false},appType:'custom'})
try{
  const {animateSuit}=await vite.ssrLoadModule('/src/crew-life.ts')
  const runs=[1,2,3].map(crossing)
  for(const suffix of ['-low','']){
    const bytes=await readFile('../build/web-data/recovery'+suffix+'.glb')
    const scene=(await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')).scene
    const hands=new Map(scene.children.filter(o=>/^REC\.Fore/.test(o.userData.part))
      .map(o=>[o.userData.part,{o,meshes:glove(o)}]))
    assert.equal(hands.size,6)
    if(geometry)console.log(JSON.stringify({suffix,indices:Object.fromEntries([...hands].map(([id,h])=>[id,faces(h.meshes)]))}))
    let catches=0,inside=0
    for(const row of runs){
      const readings=[],signatures=new Map()
      for(const state of row){
        const m=state.mobility
        const data=m.poses.filter(p=>hands.has(p.id)).map(p=>{
          const {o,meshes}=hands.get(p.id)
          animateSuit(p.id,o,state)
          if([0,120,146,170,180].includes(Number(state.tick)-176596)){
            if(!signatures.has(state))signatures.set(state,{})
            signatures.get(state)[p.id]=fingerprint(meshes)
          }
          return {side:p.id,...measure(meshes,p)}
        })
        const t=Number(state.tick)-176596
        assert.equal(data.length,2)
        if(geometry){
          if(m.lift>.26&&(!readings.length||m.speed||!readings.at(-1).held)){
            const vertices=Object.fromEntries(data.map(h=>[h.side,h.points]))
            if(!process.stdout.write(JSON.stringify({vertices,t,seat:m.seat,eye:m.eye})+'\n'))
              await new Promise(resolve=>process.stdout.once('drain',resolve))
          }
          for(const h of data)delete h.points
        }
        if([120,180,455].includes(t)&&m.activity==='grip'){
          assert.ok(m.overhead)
          report(suffix||'high',m.seat,t,data.map(x=>[x.side,+(x.best*1000).toFixed(2),+(x.far*1000).toFixed(1),x.sectors]))
          const held=data.filter(x=>x.best<.006&&x.far>.012&&x.sectors>=3)
          assert.ok(held.length,'fingers must hook around a real grip')
          if(t!==180)assert.equal(held.length,2,'use both hands above the seats')
          catches++
        }
        readings.push({t,data,held:m.speed===0})
      }
      assert.equal(signatures.size,7)
      for(const [state,hashes] of [...signatures].reverse()){
        for(const [id,hash] of Object.entries(hashes)){
          const {o,meshes}=hands.get(id)
          animateSuit(id,o,state)
          assert.equal(fingerprint(meshes),hash,'reverse seek '+id+' '+state.tick)
        }
      }
      const drift=readings.find(r=>r.t===146)
      assert.ok(drift.data.every(d=>d.best>.012),'gloves must release during drift')
      const list=readings.flatMap(r=>r.data.map(d=>({t:r.t,...d}))).sort((a,b)=>b.through-a.through)
      const worst=list[0]
      report('minimum radial clearance mm',worst.t,worst.side,+(-worst.through*1000).toFixed(3),worst.where)
      if(process.env.DETAIL){
        for(let i=0;i<2;i++){
          const hand=readings.map(r=>({t:r.t,...r.data[i]}))
          const pole=hand.reduce((a,b)=>b.through>a.through?b:a)
          const hold=hand.find(r=>r.t===180)
          report('peak',pole.t,pole.side,+(pole.through*1000).toFixed(2),pole.where,'held',+(hold.through*1000).toFixed(2),hold.where)
        }
      }
      inside=Math.max(inside,worst.through)
    }
    assert.equal(catches,9)
    assert.ok(inside<=1e-6,'no vertex through the rail')
  }
}finally{await vite.close()}
