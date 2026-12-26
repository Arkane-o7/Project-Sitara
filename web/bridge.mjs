// Opt-in, loopback-only development transport for the native solver.
// No input selects a program, file, URL or operating-system command.
import { preview } from 'vite'
import { spawn } from 'node:child_process'
import { access } from 'node:fs/promises'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'

const pilot=fileURLToPath(new URL('../build/native/pilot'+(process.platform==='win32'?'.exe':''),import.meta.url))
await access(pilot)
const port=4174
const authority='127.0.0.1:'+port
const clients=new Map()
function end(id){
  const entry=clients.get(id)
  if (!entry) return
  clients.delete(id)
  entry.process.stdin.end()
  for (const reply of entry.waiters) reply.writeHead(503).end()
}
function start(id) {
  const process=spawn(pilot,[],{stdio:['pipe','pipe','inherit']})
  const entry={process,waiters:[],last:Date.now()}
  clients.set(id,entry)
  const close=()=>{if(clients.get(id)===entry)end(id)}
  process.on('exit',close)
  process.on('error',close)
  process.stdin.on('error',close)
  createInterface({input:process.stdout}).on('line',line=>{
    const reply=entry.waiters.shift()
    if(reply && !reply.destroyed) reply.writeHead(200,{'Content-Type':'application/json'}).end(line)
  })
  return entry
}
const cleanup=setInterval(()=>{
  for (const [id,c] of clients) if(Date.now()-c.last>1800000 && !c.waiters.length)end(id)
},60000)
cleanup.unref()
function install(server){
  server.middlewares.use('/__pilot',(req,res)=>{
    const id=req.headers['x-sitara-tab']
    res.setHeader('Cache-Control','no-store')
    if(req.method!=='POST' || req.headers.host!==authority ||
       req.headers.origin!=='http://'+authority || !/^[0-9a-f-]{36}$/.test(id??'')) {
      res.writeHead(403).end()
      return
    }
    let line=''
    req.setEncoding('utf8')
    req.on('data',chunk=>{
      if(line.length<16777300) line+=chunk
    })
    req.on('end',()=>{
      if(line.length>=16777300 || !/^[ -~]+$/.test(line) || /[\r\n]/.test(line)){
        res.writeHead(400).end()
        return
      }
      if(line==='close') { end(id); res.writeHead(204).end(); return }
      if(!clients.has(id) && (clients.size>=8 || !['read','reset'].includes(line))){
        res.writeHead(409).end()
        return
      }
      const c=clients.get(id)??start(id)
      if(c.waiters.length>=16) {res.writeHead(429).end();return}
      c.last=Date.now()
      c.waiters.push(res)
      c.process.stdin.write(line+'\n')
    })
  })
  server.httpServer.on('close',()=>{for(const id of clients.keys())end(id)})
}
const server=await preview({
  plugins:[{name:'sitara-local',configurePreviewServer:install}],
  preview:{host:'127.0.0.1',strictPort:true,port,cors:false},
})
server.printUrls()
